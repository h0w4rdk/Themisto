import CoreLocation
import Foundation

struct Place:Codable {
    let name:String
    let latitude:Double
    let longitude:Double
    let time:Date
    init(_ name:String,_ latitude:Double,_ longitude:Double) {
        self.name=name
        self.latitude=(latitude*100).rounded()/100
        self.longitude=(longitude*100).rounded()/100
        time=Date()
    }
}
@MainActor final class Forecast:NSObject,CLLocationManagerDelegate {
    private let manager=CLLocationManager()
    private var completion: CheckedContinuation<Place,Error>?
    private var locating:UUID?
    private var devicePlace:Place?
    private var defaults:UserDefaults { .standard }
    private var choices=[String:Place]()
    private var response:Object=[:]
    private var lastTry=Date.distantPast
    private var active:Task<Object,Error>?
    private var generation=0
    var device:Bool { defaults.bool(forKey:"weather.device") }
    var manual:Place? {
        guard let data=defaults.data(forKey:"weather.manual") else { return nil }
        return try? JSONDecoder().decode(Place.self,from:data)
    }
    var configured:Bool { device || manual != nil }
    var canLocate:Bool { manager.authorizationStatus == .authorizedAlways }
    var shouldWarn:Bool {
        guard !response.bool("stale"), let now=response["current"] as? Object, let hourly=response["hourly"] as? Object,
              let times=hourly["time"] as? [Int],let chances=hourly["precipitation_probability"] as? [NSNumber],
              !device || (canLocate && Date().timeIntervalSince(devicePlace?.time ?? .distantPast)<5400),
              abs(Date().timeIntervalSince1970-Double(now.int("time")))<3600 else {return false}
        let stamp=Int(Date().timeIntervalSince1970)
        return zip(times,chances).contains { t,p in t>stamp && t<=stamp+3600 && p.intValue>=70 }
    }

    override init() {
        super.init()
        manager.desiredAccuracy=kCLLocationAccuracyKilometer
        manager.delegate=self
    }
    private func complete(_ result:Result<Place,Error>) {
        locating=nil
        completion?.resume(with:result); completion=nil
    }
    private func locate() async throws -> Place {
        guard completion == nil else { throw Problem("Already checking your location.") }
        let id=UUID()
        return try await withCheckedThrowingContinuation { callback in
            locating=id; completion=callback
            if manager.authorizationStatus == .notDetermined { manager.requestWhenInUseAuthorization() }
            else if canLocate { manager.requestLocation() }
            else { complete(.failure(Problem("Location is off for Themisto. Choose a city or allow Location Services in System Settings."))) }
            DispatchQueue.main.asyncAfter(deadline:.now()+35) { [weak self] in
                if let self,self.locating==id { self.complete(.failure(Problem("No recent location. Search for a city instead."))) }
            }
        }
    }
    nonisolated func locationManagerDidChangeAuthorization(_ manager:CLLocationManager) {
        Task { @MainActor in
            if self.canLocate {
                if self.completion != nil { self.manager.requestLocation() }
            } else if [.denied,.restricted].contains(self.manager.authorizationStatus) {
                self.devicePlace=nil
                if self.device { self.reset() }
                self.complete(.failure(Problem("Location unavailable. Choose a city instead.")))
            }
        }
    }
    nonisolated func locationManager(_ manager:CLLocationManager,didFailWithError error:Error) {
        Task { @MainActor in self.complete(.failure(Problem("Couldn’t locate this Mac. Try again or choose a city."))) }
    }
    nonisolated func locationManager(_ manager:CLLocationManager,didUpdateLocations locations:[CLLocation]) {
        guard let l=locations.last,l.horizontalAccuracy>=0,abs(l.timestamp.timeIntervalSinceNow)<900 else { return }
        Task { @MainActor in
            guard self.completion != nil else {return}
            guard self.canLocate else { self.complete(.failure(CancellationError())); return }
            self.complete(.success(Place("Current location",l.coordinate.latitude,l.coordinate.longitude)))
        }
    }

    func cities(_ query:String) async throws -> Object {
        guard (2...80).contains(query.count) else { throw Problem("Enter a city name.") }
        let data=try await PublicData.json("https://geocoding-api.open-meteo.com/v1/search",["name":query,"count":"8","language":"en"])
        choices.removeAll()
        var list=[Object]()
        for c in data["results"] as? [Object] ?? [] {
            guard let lat=c["latitude"] as? Double,let lon=c["longitude"] as? Double else { continue }
            let id=String(c.int("id"))
            choices[id]=Place(c.string("name"),lat,lon)
            list.append(["id":id,"name":[c.string("name"),c.string("admin1"),c.string("country")].filter{!$0.isEmpty}.joined(separator:", ")])
        }
        return ["cities":list]
    }
    private func reset() {
        generation+=1; active?.cancel(); active=nil
        response=[:]; lastTry = .distantPast
    }
    func choose(_ id:String) async throws -> Object {
        if id == "device" {
            let ticket=generation
            let result=try await locate()
            guard generation==ticket,canLocate else { throw CancellationError() }
            reset(); devicePlace=result
            defaults.set(true,forKey:"weather.device"); defaults.removeObject(forKey:"weather.manual")
        } else {
            guard id=="off" || choices[id] != nil else { throw Problem("Search again for this city.") }
            if completion != nil { complete(.failure(CancellationError())) }
            reset(); devicePlace=nil
            defaults.set(false,forKey:"weather.device")
            if let city=choices[id] { defaults.set(try JSONEncoder().encode(city),forKey:"weather.manual") }
            else { defaults.removeObject(forKey:"weather.manual") }
        }
        return try await sync()
    }
    static func fetch(_ place:Place) async throws -> Object {
        let params=["latitude":String(place.latitude),"longitude":String(place.longitude),
                    "current":"temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m,visibility",
                    "hourly":"temperature_2m,weather_code,is_day,precipitation_probability",
                    "daily":"weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,uv_index_max,sunrise,sunset",
                    "timezone":"auto","timeformat":"unixtime","forecast_days":"7","wind_speed_unit":"mph"]
        var result=try await PublicData.json("https://api.open-meteo.com/v1/forecast",params)
        guard let current=result["current"] as? Object, current["temperature_2m"] is NSNumber,
              let daily=result["daily"] as? Object,(daily["time"] as? [Int])?.count==7 else {throw Problem("No forecast available.")}
        result.removeValue(forKey:"latitude"); result.removeValue(forKey:"longitude")
        result["name"]=place.name; result["updated"]=Date().ms
        return result
    }
    func sync(force:Bool=false) async throws -> Object {
        if !configured { return [:] }
        if let active {return try await active.value}
        if !response.isEmpty && Date().timeIntervalSince(lastTry)<(force ? 30 : 1200) { return response }
        let original=generation
        lastTry=Date()
        let job=Task { @MainActor () throws -> Object in
            var place=manual
            if device {
                if Date().timeIntervalSince(devicePlace?.time ?? .distantPast)>3600 || force {
                    let result=try await locate()
                    try Task.checkCancellation()
                    devicePlace=result
                }
                place=devicePlace
            }
            guard let place else { throw Problem("Choose your location.") }
            var data=try await Self.fetch(place)
            data["device"]=device
            return data
        }
        active=job
        defer { if original==generation { active=nil } }
        do {
            let data=try await job.value
            guard original==generation else {throw CancellationError()}
            response=data; return data
        } catch {
            guard original==generation else { throw CancellationError() }
            if !response.isEmpty { response["stale"]=true; return response }
            throw (error as? Problem) ?? Problem("The forecast is unavailable. Check your connection or choose a city.")
        }
    }
}
