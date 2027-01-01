import Foundation

enum Listing {
    static func valid(_ key:String) -> Bool {
        key.utf8.count <= 180 && key.range(of:#"\A[A-Za-z0-9._&^+-]+:[A-Za-z0-9._-]+\z"#,options:.regularExpression) != nil
    }
    static func permits(_ url:URL?) -> Bool {
        guard let url,url.scheme=="https",url.host=="www.google.com",url.port==nil,url.user==nil,url.password==nil else {return false}
        return url.path=="/finance" || url.path.hasPrefix("/finance/") || url.path=="/sgsync"
    }
    static func key(_ url:URL?) -> String? {
        guard permits(url),let path=url?.path.removingPercentEncoding,path.hasPrefix("/finance/quote/") else {return nil}
        let key=String(path.dropFirst("/finance/quote/".count))
        return valid(key) ? key : nil
    }
    static func url(_ key:String) -> URL? {
        if key.isEmpty {return URL(string:"https://www.google.com/finance/")}
        guard valid(key) else {return nil}
        return URL(string:"https://www.google.com/finance/quote/"+key)
    }
}
