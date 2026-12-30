import Foundation
import UIKit
import UserNotifications
import Capacitor

/**
 * The reminder, as the phone keeps it. What is said and on which day is
 * decided in app/lib/game/nudge.ts; this file asks for permission, holds
 * the days it is given, and says which page a tap was for. Everything is
 * scheduled on the device: nothing is registered with, or sent by, a server.
 */
@objc(NudgePlugin)
public class NudgePlugin: CAPPlugin, CAPBridgedPlugin, NotificationHandlerProtocol {
    public let identifier = "NudgePlugin"
    public let jsName = "Nudge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ask", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
    ]

    private let center = UNUserNotificationCenter.current()
    /** one plan at a time: a newer one never lands between the older one's days */
    private let work = DispatchQueue(label: "page.tata.nudge")

    override public func load() {
        bridge?.notificationRouter.localNotificationHandler = self
    }

    // MARK: - permission

    /** "granted", "denied", or "prompt" while nobody has asked yet */
    @objc func status(_ call: CAPPluginCall) {
        center.getNotificationSettings { settings in
            switch settings.authorizationStatus {
            case .notDetermined: call.resolve(["permission": "prompt"])
            case .denied: call.resolve(["permission": "denied"])
            default: call.resolve(["permission": "granted"])
            }
        }
    }

    @objc func ask(_ call: CAPPluginCall) {
        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            call.resolve(["permission": granted ? "granted" : "denied"])
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var page = UIApplication.openSettingsURLString
            if #available(iOS 16.0, *) { page = UIApplication.openNotificationSettingsURLString }
            guard let url = URL(string: page) else { return call.reject("no settings") }
            UIApplication.shared.open(url) { _ in call.resolve() }
        }
    }

    // MARK: - the days ahead

    /** replaces every reminder with these; an empty list is how it is turned off */
    @objc func schedule(_ call: CAPPluginCall) {
        let days = (call.getArray("days") ?? []).compactMap { $0 as? JSObject }
        let title = call.getString("title") ?? "Tata"
        let pictures = call.getObject("pictures") ?? [:]
        work.async {
            self.center.removeAllPendingNotificationRequests()
            self.center.removeAllDeliveredNotifications() // they are here now
            let held = DispatchGroup()
            for day in days {
                guard let id = day["date"] as? String, let text = day["text"] as? String,
                      let hour = day["hour"] as? Int, let minute = day["minute"] as? Int else { continue }
                let parts = id.split(separator: "-").compactMap { Int($0) }
                guard parts.count == 3 else { continue }
                let content = UNMutableNotificationContent()
                content.title = title
                content.body = text
                content.sound = .default
                content.threadIdentifier = "nudge"
                if let file = day["file"] as? String { content.userInfo = ["file": file] }
                if let pic = day["pic"] as? String, let data = pictures[pic] as? String,
                   let shown = self.picture(data, for: id) {
                    content.attachments = [shown]
                }
                let at = DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: hour, minute: minute)
                held.enter()
                self.center.add(UNNotificationRequest(
                    identifier: id, content: content,
                    trigger: UNCalendarNotificationTrigger(dateMatching: at, repeats: false)
                )) { _ in held.leave() }
            }
            held.wait()
            self.center.getPendingNotificationRequests { call.resolve(["held": $0.count]) }
        }
    }

    /** iOS takes the file it is given away with it, so every day gets its own */
    private func picture(_ base64: String, for id: String) -> UNNotificationAttachment? {
        guard let data = Data(base64Encoded: base64) else { return nil }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("nudge-\(id).png")
        do {
            try data.write(to: url)
            return try UNNotificationAttachment(identifier: id, url: url)
        } catch {
            return nil // the words go out without it
        }
    }

    // MARK: - the tap

    /** you are already here: it keeps quiet */
    public func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions { [] }

    /** kept until the page is up to hear it: the tap may be what started the app */
    public func didReceive(response: UNNotificationResponse) {
        guard response.actionIdentifier == UNNotificationDefaultActionIdentifier else { return }
        let file = response.notification.request.content.userInfo["file"] as? String
        notifyListeners("tapped", data: ["file": file ?? ""], retainUntilConsumed: true)
    }
}
