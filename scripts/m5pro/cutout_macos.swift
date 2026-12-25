import Foundation
import Vision
import CoreImage
import AppKit

// macOS 原生神经网络引擎 1 秒人像/主体抠图工具（输出透明背景 PNG）
// 用法：cutout_macos <input_image> <output_png>

guard CommandLine.arguments.count >= 3 else {
    fputs("用法: cutout_macos <输入图片路径> <输出透明PNG路径>\n", stderr)
    exit(1)
}

let inputPath = CommandLine.arguments[1]
let outputPath = CommandLine.arguments[2]
let inputURL = URL(fileURLWithPath: inputPath)
let outputURL = URL(fileURLWithPath: outputPath)

guard let ciImage = CIImage(contentsOf: inputURL) else {
    fputs("错误：无法读取输入图片 \(inputPath)\n", stderr)
    exit(2)
}

if #available(macOS 14.0, *) {
    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(ciImage: ciImage, options: [:])
    do {
        try handler.perform([request])
        guard let result = request.results?.first else {
            fputs("错误：未检测到可抠取的前景主体\n", stderr)
            exit(3)
        }
        let maskedPixelBuffer = try result.generateMaskedImage(
            ofInstances: result.allInstances,
            from: handler,
            croppedToInstancesExtent: true
        )
        let maskedCI = CIImage(cvPixelBuffer: maskedPixelBuffer)
        let context = CIContext(options: [.useSoftwareRenderer: false])
        guard let cgImage = context.createCGImage(maskedCI, from: maskedCI.extent) else {
            fputs("错误：无法生成 CGImage\n", stderr)
            exit(4)
        }
        let rep = NSBitmapImageRep(cgImage: cgImage)
        guard let pngData = rep.representation(using: .png, properties: [:]) else {
            fputs("错误：PNG 编码失败\n", stderr)
            exit(5)
        }
        try FileManager.default.createDirectory(
            at: outputURL.deletingLastPathComponent(),
            withIntermediateDirectories: true
        )
        try pngData.write(to: outputURL)
        print("OK \(outputURL.path) (\(cgImage.width)x\(cgImage.height))")
    } catch {
        fputs("抠图异常: \(error.localizedDescription)\n", stderr)
        exit(6)
    }
} else {
    fputs("错误：需要 macOS 14.0 及以上系统支持原生主体抠图\n", stderr)
    exit(7)
}
