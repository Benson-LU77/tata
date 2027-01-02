import Foundation
import Photos
import UIKit
import Capacitor

/**
 * A picture of the city on its way out of it: into the photo album, or to
 * whatever it is shared with. Tata may only add to the album; what is already
 * in there it cannot see. The screen side of this is app/lib/bridge/picture.ts.
 */
@objc(PicturePlugin)
public class PicturePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PicturePlugin"
    public let jsName = "Picture"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
    ]

    private func picture(_ call: CAPPluginCall) -> (data: Data, name: String)? {
        guard let text = call.getString("data"), let data = Data(base64Encoded: text), !data.isEmpty else {
            call.reject("no picture")
            return nil
        }
        // a name, and not a way to somewhere else
        let name = (call.getString("name") ?? "Tata.png").replacingOccurrences(of: "/", with: "-")
        return (data, name)
    }

    /** the phone asks the first time; `kept` is false when the answer is no */
    @objc func save(_ call: CAPPluginCall) {
        guard let it = picture(call) else { return }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else { return call.resolve(["kept": false]) }
            PHPhotoLibrary.shared().performChanges({
                let options = PHAssetResourceCreationOptions()
                options.originalFilename = it.name
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: it.data, options: options)
            }, completionHandler: { done, error in
                if done { call.resolve(["kept": true]) } else { call.reject(error?.localizedDescription ?? "not saved") }
            })
        }
    }

    @objc func share(_ call: CAPPluginCall) {
        guard let it = picture(call) else { return }
        // as a file it keeps its name, and the sheet can show what it is
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let file = folder.appendingPathComponent(it.name)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try it.data.write(to: file)
        } catch {
            return call.reject("no room for it")
        }
        DispatchQueue.main.async {
            guard let screen = self.bridge?.viewController else {
                try? FileManager.default.removeItem(at: folder)
                return call.reject("no screen")
            }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.completionWithItemsHandler = { _, _, _, error in
                try? FileManager.default.removeItem(at: folder)
                if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
            }
            // a tablet hangs it on something
            if let hung = sheet.popoverPresentationController {
                hung.sourceView = screen.view
                hung.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.maxY - 80, width: 1, height: 1)
            }
            screen.present(sheet, animated: true)
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else { return call.reject("no settings") }
            UIApplication.shared.open(url) { _ in call.resolve() }
        }
    }
}
