import AppKit
let path=CommandLine.arguments[1]
let source=NSImage(contentsOfFile:CommandLine.arguments[2])!
for n in [16,32,128,256,512] {
    for scale in 1...2 {
        let size=n*scale
        let image=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        let original=NSGraphicsContext.current
        NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:image)
        let side=CGFloat(size), inset=side*0.057
        source.draw(in:NSRect(x:inset,y:inset,width:side-2*inset,height:side-2*inset))
        NSGraphicsContext.current=original
        let name=path+"/icon_\(n)x\(n)"+(scale==2 ? "@2x":"")+".png"
        try image.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:name))
    }
}
// ICNS accepts the original PNG streams for these standard representations.
func length(_ n:Int) -> Data {
    var value=UInt32(n).bigEndian
    return withUnsafeBytes(of:&value) { Data($0) }
}
var images=Data()
for (kind,n) in [("icp4",16),("icp5",32),("icp6",64),("ic07",128),("ic08",256),("ic09",512),("ic10",1024)] {
    let base=n==64 || n==1024 ? n/2 : n
    let url=URL(fileURLWithPath:path+"/icon_\(base)x\(base)"+(base==n ? "":"@2x")+".png")
    let data=try Data(contentsOf:url)
    images+=Data(kind.utf8)+length(data.count+8)+data
}
try (Data("icns".utf8)+length(images.count+8)+images).write(to:URL(fileURLWithPath:CommandLine.arguments[3]))
