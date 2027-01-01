import Foundation

// Keep feed selections, city searches and coordinates with the chosen HTTPS provider.
final class FeedRedirects: NSObject, URLSessionTaskDelegate {
    static func permits(_ source: URL?, _ destination: URL?) -> Bool {
        guard let host = source?.host, let destination else { return false }
        return source?.scheme == "https" && destination.scheme == "https" && host == destination.host &&
            destination.user == nil && destination.password == nil &&
            (source?.port ?? 443) == (destination.port ?? 443)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(Self.permits(task.originalRequest?.url, request.url) ? request : nil)
    }
}

enum PublicData {
    static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 12
        c.timeoutIntervalForResource = 20
        c.httpShouldSetCookies = false
        c.urlCache = nil
        c.httpAdditionalHeaders = ["User-Agent":"Themisto/\(appVersion) (macOS; private feed reader)"]
        return URLSession(configuration:c)
    }()
    static func get(_ url:URL) async throws -> Data {
        try Task.checkCancellation()
        let (data,response) = try await session.data(from:url, delegate:FeedRedirects())
        guard let http = response as? HTTPURLResponse, http.statusCode == 200,
              http.url?.scheme == "https", data.count < 5_000_000 else { throw Problem("No response from this provider.") }
        return data
    }
    static func json(_ url:String, _ params:[String:String]) async throws -> Object {
        var parts = URLComponents(string:url)!
        parts.queryItems = params.map { URLQueryItem(name:$0.key,value:$0.value) }
        guard let address = parts.url,
              let result = try JSONSerialization.jsonObject(with:try await get(address)) as? Object else { throw Problem("Invalid response.") }
        return result
    }
}

struct Publisher {
    let name:String, region:String, address:String
    func matchesSource(_ label:String) -> Bool {
        let aliases = ["Associated Press":["AP News","AP"], "South China Morning Post":["SCMP"],
                       "The Straits Times":["Straits Times"], "The Japan Times":["Japan Times"]]
        return label.localizedCaseInsensitiveContains(name) ||
            (aliases[name]?.contains { $0.caseInsensitiveCompare(label) == .orderedSame } ?? false)
    }
    var viaSearch:Bool { address.contains("news.google.com") }
    init(_ name:String,_ region:String,_ url:String) { self.name=name; self.region=region; self.address=url }
    static func search(_ name:String,_ region:String,_ host:String) -> Publisher {
        Publisher(name,region,"https://news.google.com/rss/search?q=site%3A\(host)%20when%3A1d&hl=en-GB&gl=GB&ceid=GB%3Aen")
    }
    static let feeds = [
        Publisher("BBC News","UK","https://feeds.bbci.co.uk/news/rss.xml"),
        Publisher("BBC Manchester","UK","https://feeds.bbci.co.uk/news/england/manchester/rss.xml"),
        Publisher("Manchester Evening News","UK","https://www.manchestereveningnews.co.uk/news/?service=rss"),
        Publisher("Daily Mail","UK","https://www.dailymail.co.uk/news/index.rss"),
        Publisher("The Guardian","UK","https://www.theguardian.com/uk-news/rss"),
        Publisher.search("The Sun","UK","thesun.co.uk"),
        Publisher("NBC News","US","https://feeds.nbcnews.com/nbcnews/public/news"),
        Publisher.search("CNN","US","cnn.com"),
        Publisher.search("Associated Press","US","apnews.com"),
        Publisher.search("NPR","US","npr.org"),
        Publisher("CNA Asia","Asia","https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6511"),
        Publisher.search("The Japan Times","Asia","japantimes.co.jp"),
        Publisher.search("The Straits Times","Asia","straitstimes.com"),
        Publisher.search("South China Morning Post","Asia","scmp.com"),
        Publisher.search("Reuters","World","reuters.com"),
        Publisher.search("Al Jazeera","World","aljazeera.com"),
        Publisher.search("France 24","World","france24.com"),
        Publisher("Financial Times","Finance","https://www.ft.com/world?format=rss"),
        Publisher.search("Bloomberg","Finance","bloomberg.com"),
        Publisher.search("CNBC","Finance","cnbc.com"),
        Publisher.search("MarketWatch","Finance","marketwatch.com"),
        Publisher.search("ESPN","Sports","espn.com"),
        Publisher.search("Sky Sports","Sports","skysports.com"),
        Publisher.search("Motorsport.com","Sports","motorsport.com"),
        Publisher.search("The Verge","Technology","theverge.com"),
        Publisher.search("Ars Technica","Technology","arstechnica.com"),
        Publisher.search("TechCrunch","Technology","techcrunch.com")
    ]
}

struct NewsItem {
    let title:String, url:String, source:String, region:String, date:Date, position:Int
    var words:Set<String> {
        let stop:Set<String> = ["and","that","with","says","new","over","this","from","what","more","his","her","for","after","into","are","how","will","now","why","their","the","live","news","has","who","was","out","its","about","first","day","could","have","can","all"]
        return Set(title.lowercased().split(whereSeparator:{!$0.isLetter && !$0.isNumber}).map(String.init).filter{($0.count>2 || ["us","uk","eu"].contains($0)) && !stop.contains($0)})
    }
}

final class FeedReader:NSObject,XMLParserDelegate {
    private var field = "", record = [String:String](), inItem = false
    private var items = [NewsItem]()
    private let source:Publisher
    private let dates:DateFormatter = {
        let f=DateFormatter()
        f.locale=Locale(identifier:"en_US_POSIX")
        f.dateFormat="EEE, d MMM yyyy HH:mm:ss Z"
        return f
    }()
    init(_ source:Publisher) { self.source=source }
    func read(_ data:Data) -> [NewsItem] {
        let parser=XMLParser(data:data)
        parser.shouldResolveExternalEntities=false
        parser.delegate=self
        _=parser.parse()
        return items
    }
    func parser(_ parser:XMLParser,didStartElement name:String,namespaceURI:String?,qualifiedName:String?,attributes:[String:String]) {
        if name == "item" { record.removeAll(); inItem=true }
        if inItem && ["title","link","pubDate","source"].contains(name) { field=name }
    }
    func parser(_ parser:XMLParser,foundCharacters string:String) {
        if !field.isEmpty { record[field,default:""]+=string }
    }
    func parser(_ parser:XMLParser,foundCDATA data:Data) {
        self.parser(parser,foundCharacters:String(decoding:data,as:UTF8.self))
    }
    func parser(_ parser:XMLParser,didEndElement name:String,namespaceURI:String?,qualifiedName:String?) {
        if name==field { field="" }
        guard name=="item" else { return }
        inItem=false
        let trim: (String)->String = { (self.record[$0] ?? "").trimmingCharacters(in:.whitespacesAndNewlines) }
        var title=trim("title").replacingOccurrences(of:"&amp;",with:"&").replacingOccurrences(of:"&#39;",with:"'")
        if source.viaSearch {
            let label=trim("source")
            guard source.matchesSource(label) else { return }
            let suffix=" - "+label
            if title.hasSuffix(suffix) { title.removeLast(suffix.count) }
        }
        guard !title.isEmpty, title.count < 520, let link=URL(string:trim("link")),
              link.host != nil, ["https","http"].contains(link.scheme),
              let date=dates.date(from:trim("pubDate")) ?? ISO8601DateFormatter().date(from:trim("pubDate")) else { return }
        items.append(NewsItem(title:title,url:link.absoluteString,source:source.name,region:source.region,date:date,position:items.count))
        if items.count >= 60 { parser.abortParsing() }
    }
}

enum Ranking {
    struct Group {
        let first:NewsItem, words:Set<String>
        var members:[NewsItem]
        var publishers:Set<String> { Set(members.map{$0.source.hasPrefix("BBC") ? "BBC" : $0.source}) }
        var id:String { fingerprint(first.title.lowercased()) }
        var output:Object {
            let links = members.prefix(8).map { ["source":$0.source,"url":$0.url] }
            return ["id":id,"title":first.title,"url":first.url,"source":first.source,"region":first.region,"time":first.date.ms,"count":publishers.count,"links":links]
        }
    }
    static func top(_ items:[NewsItem],now:Date) -> [Group] {
        let recent=items.filter { $0.date <= now.addingTimeInterval(120) && now.timeIntervalSince($0.date) < 86400 }
        let sorted=recent.sorted { a,b in a.date==b.date ? a.source<b.source : a.date>b.date }
        var groups=[Group](), links=Set<String>()
        for item in sorted where links.insert(item.url).inserted {
            let words=item.words
            let match=groups.firstIndex { g in
                if item.title.caseInsensitiveCompare(g.first.title) == .orderedSame { return true }
                let size=min(words.count,g.words.count)
                guard size>=3 else { return false }
                let common=words.intersection(g.words).count
                return common>=3 && (Double(common)/Double(size)>=0.69 || 2*common>=words.count+g.words.count-2)
            }
            if let i=match {
                // Ignore identical wire headlines when counting independent coverage.
                if !groups[i].members.contains(where:{$0.words==words || $0.source==item.source}) { groups[i].members.append(item) }
            } else {
                groups.append(Group(first:item,words:words,members:[item]))
            }
        }
        var output=[Group](), seen=[String:Int]()
        let today=Calendar.current.startOfDay(for:now)
        while output.count<30 && !groups.isEmpty {
            var best = -Double.infinity, index=0
            for (i,g) in groups.enumerated() {
                let first=g.first
                let hours=max(0,now.timeIntervalSince(first.date)/3600)
                let lead=Double(g.members.map(\.position).min() ?? 0)
                let placement = 2.6/(1+lead*0.28)
                let corroboration = Double(min(g.publishers.count-1,4))*2.4
                let freshness = 3.1*exp(-hours/7)
                let variety = Double(seen[first.source,default:0])*1.9
                let value = placement + corroboration + freshness - variety + (first.date>=today ? 1000 : 0)
                if value>best { best=value; index=i }
            }
            let pick=groups.remove(at:index)
            output.append(pick)
            seen[pick.first.source,default:0]+=1
        }
        return output
    }
}

@MainActor final class NewsDesk {
    private var cache = [String:[NewsItem]]()
    private var stamps = [String:Date]()
    private var latest:Date?
    private var request:Task<Void,Never>?
    typealias Loader = @Sendable (Publisher) async -> [NewsItem]
    private let load: Loader
    private(set) var selected: Set<String>
    var enabled: Bool { !selected.isEmpty }
    var feeds: [Publisher] { Publisher.feeds.filter { selected.contains($0.name) } }
    var catalogue: [Object] {
        Publisher.feeds.map { ["name":$0.name, "category":$0.region, "search":$0.viaSearch, "selected":selected.contains($0.name)] }
    }
    private(set) var generation = 0

    init(selected: Set<String> = [], load: @escaping Loader = { feed in
        guard let data = try? await PublicData.get(URL(string:feed.address)!), !Task.isCancelled else { return [] }
        return FeedReader(feed).read(data)
    }) {
        self.selected = selected.intersection(Publisher.feeds.map(\.name))
        self.load = load
    }

    func select(_ names: Set<String>) {
        let value = names.intersection(Publisher.feeds.map(\.name))
        guard selected != value else { return }
        generation += 1
        selected = value
        request?.cancel()
        request = nil
        cache.removeAll()
        stamps.removeAll()
        ranked.removeAll()
        latest = nil
    }
    func shouldCheck(alerts:[String], paused:Bool) -> Bool {
        enabled && !paused && alerts.contains("news")
    }

    private var ranked=[Ranking.Group]()
    var major:Ranking.Group? {
        ranked.first { $0.publishers.count>=3 && Date().timeIntervalSince($0.first.date)<3600 && Calendar.current.isDateInToday($0.first.date) }
    }
    func sync(force:Bool=false) async -> Object {
        guard enabled else { return [:] }
        let ticket = generation
        let age=Date().timeIntervalSince(latest ?? .distantPast)
        if let request { await request.value }
        else if age >= (force ? 60 : 900) {
            let requested = feeds
            let job=Task { @MainActor in
                guard enabled, ticket == generation, !Task.isCancelled else { return }
                await withTaskGroup(of:(String,[NewsItem]).self) { group in
                    // Limit simultaneous downloads, even if every source was selected.
                    var pending = requested.makeIterator()
                    let fetch: @Sendable (Publisher) async -> (String,[NewsItem]) = { [load] feed in
                        guard !Task.isCancelled else { return (feed.name, []) }
                        return (feed.name, await load(feed))
                    }
                    for _ in 0..<4 {
                        guard let feed = pending.next() else { break }
                        group.addTask { await fetch(feed) }
                    }
                    for await (name,items) in group {
                        guard enabled, ticket == generation, !Task.isCancelled else { return }
                        if !items.isEmpty { cache[name]=items; stamps[name]=Date() }
                        if let feed = pending.next() { group.addTask { await fetch(feed) } }
                    }
                }
                guard enabled, ticket == generation else { return }
                let pool=cache.values.flatMap{$0}
                let result=await Task.detached(priority:.utility) { Ranking.top(pool,now:Date()) }.value
                guard enabled, ticket == generation else { return }
                ranked=result
                latest=Date()
            }
            request=job
            await job.value
            if ticket == generation { request=nil }
        }
        guard enabled, ticket == generation else { return [:] }
        let sources:[Object] = feeds.map { ["name":$0.name,"search":$0.viaSearch,"updated":stamps[$0.name]?.ms ?? 0,"fresh":cache[$0.name]?.contains(where:{Calendar.current.isDateInToday($0.date)}) ?? false] }
        return ["stories":ranked.filter{Date().timeIntervalSince($0.first.date)<86400}.map(\.output),
                "sources":sources,"updated":stamps.values.max()?.ms ?? 0]
    }
}
