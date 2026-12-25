import UIKit
import Capacitor
import WebKit
import AVFoundation

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    // v1.0.10 音切れ根治: アプリを離れて戻ったあと WKWebView の音が無音になる定番現象への対策。
    // - AVAudioSession を .ambient / .mixWithOthers で毎回アクティブに戻す
    // - フォアグラウンド復帰・音声割り込み終了・メディアサービス復旧を Web 側へ通知し、
    //   Audio2.nativeWake() で AudioContext を作り直させる
    private var audioObservers: [NSObjectProtocol] = []
    private var wasInBackground = false

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        configureAudioSession()
        registerAudioObservers()
        return true
    }

    // MARK: - Audio session recovery (v1.0.10)

    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        } catch {
            // Category is a hint for this game: keep going with the system default if it fails.
        }
        activateAudioSession()
    }

    private func activateAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setActive(true)
        } catch {
            // The next user tap still calls setActive via the interruption/active observers.
        }
    }

    private func registerAudioObservers() {
        let center = NotificationCenter.default

        audioObservers.append(center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self = self else { return }
            self.activateAudioSession()
            if self.wasInBackground {
                self.wasInBackground = false
                self.wakeWebAudio(backgrounded: true)
            }
        })

        audioObservers.append(center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            self?.wasInBackground = true
        })

        // Phone calls, Siri, other audio apps: when the interruption ends, bring the session back.
        audioObservers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance(), queue: .main) { [weak self] note in
            guard let self = self,
                  let info = note.userInfo,
                  let rawType = info[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: rawType) else { return }
            if type == .ended {
                self.activateAudioSession()
                self.wakeWebAudio(backgrounded: true)
            }
        })

        // iOS can reset the media daemon; rebuild the session and tell the page again.
        audioObservers.append(center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self = self else { return }
            self.configureAudioSession()
            self.wakeWebAudio(backgrounded: true)
        })
    }

    /// Ask the web audio engine (js/audio.js) to recover inside the Capacitor WKWebView.
    private func wakeWebAudio(backgrounded: Bool) {
        guard let bridge = self.window?.rootViewController as? CAPBridgeViewController,
              let webView = bridge.webView else { return }
        let js = "window.Audio2 && window.Audio2.nativeWake && window.Audio2.nativeWake({backgrounded: \(backgrounded ? "true" : "false")}); true;"
        DispatchQueue.main.async {
            webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}
