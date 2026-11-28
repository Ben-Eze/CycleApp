import AVFoundation
import CoreMotion
import ExpoModulesCore
import MediaPlayer
import UIKit

// Headphone buttons and AirPods motion during a ride.
//
// Remote commands: iOS only sends headphone button presses to the app that is the "Now Playing" app,
// and an app only becomes that by playing audio. While a ride is recording we loop a silent sound and
// publish Now Playing info, so presses of the AirPods stem / EarPods button reach us:
//   one press → togglePlayPause (or play/pause), two → nextTrack, three → previousTrack.
//
// Head motion: CMHeadphoneMotionManager reports user acceleration from supported AirPods; we forward
// spikes immediately and a once-a-second heartbeat otherwise.
public class RideControlsModule: Module {
  private var player: AVAudioPlayer?
  private var targets: [(MPRemoteCommand, Any)] = []
  private let headphones = CMHeadphoneMotionManager()
  private var lastMotionEvent: TimeInterval = 0

  public func definition() -> ModuleDefinition {
    Name("RideControls")

    Events("onRemoteCommand", "onHeadphoneMotion")

    Function("startRemoteCommands") { (title: String) in
      DispatchQueue.main.async { self.startRemote(title: title) }
    }

    Function("stopRemoteCommands") {
      DispatchQueue.main.async { self.stopRemote() }
    }

    Function("isHeadphoneMotionAvailable") { () -> Bool in
      return self.headphones.isDeviceMotionAvailable
    }

    Function("startHeadphoneMotion") {
      DispatchQueue.main.async { self.startMotion() }
    }

    Function("stopHeadphoneMotion") {
      DispatchQueue.main.async { self.headphones.stopDeviceMotionUpdates() }
    }

    OnDestroy {
      self.stopRemote()
      self.headphones.stopDeviceMotionUpdates()
    }
  }

  // MARK: - Remote commands

  private func startRemote(title: String) {
    stopRemote()
    let center = MPRemoteCommandCenter.shared()
    add(center.togglePlayPauseCommand, "single")
    add(center.playCommand, "single")
    add(center.pauseCommand, "single")
    add(center.nextTrackCommand, "double")
    add(center.previousTrackCommand, "triple")

    startSilence()
    MPNowPlayingInfoCenter.default().nowPlayingInfo = [
      MPMediaItemPropertyTitle: title,
      MPMediaItemPropertyArtist: "CycleApp",
      MPNowPlayingInfoPropertyPlaybackRate: 1.0,
    ]
    UIApplication.shared.beginReceivingRemoteControlEvents()
  }

  private func add(_ command: MPRemoteCommand, _ gesture: String) {
    command.isEnabled = true
    let target = command.addTarget { [weak self] _ in
      self?.sendEvent("onRemoteCommand", ["gesture": gesture])
      return .success
    }
    targets.append((command, target))
  }

  private func stopRemote() {
    for (command, target) in targets {
      command.removeTarget(target)
    }
    targets.removeAll()
    player?.stop()
    player = nil
    MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
  }

  // Plays a looping silent clip in the audio session the microphone already configured.
  private func startSilence() {
    guard let url = silentClip() else { return }
    player = try? AVAudioPlayer(contentsOf: url)
    player?.numberOfLoops = -1
    player?.prepareToPlay()
    player?.play()
  }

  // One second of 8 kHz mono 16-bit silence, written once to the temporary directory.
  private func silentClip() -> URL? {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("cycleapp-silence.wav")
    if FileManager.default.fileExists(atPath: url.path) { return url }

    let sampleRate: UInt32 = 8000
    let dataSize: UInt32 = sampleRate * 2
    var data = Data()
    func u32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
    func u16(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
    data.append(contentsOf: Array("RIFF".utf8))
    u32(36 + dataSize)
    data.append(contentsOf: Array("WAVEfmt ".utf8))
    u32(16) // fmt chunk size
    u16(1) // PCM
    u16(1) // mono
    u32(sampleRate)
    u32(sampleRate * 2) // byte rate
    u16(2) // block align
    u16(16) // bits per sample
    data.append(contentsOf: Array("data".utf8))
    u32(dataSize)
    data.append(Data(count: Int(dataSize)))

    do {
      try data.write(to: url)
      return url
    } catch {
      return nil
    }
  }

  // MARK: - Head motion

  private func startMotion() {
    guard headphones.isDeviceMotionAvailable, !headphones.isDeviceMotionActive else { return }
    headphones.startDeviceMotionUpdates(to: OperationQueue.main) { [weak self] motion, _ in
      guard let self = self, let motion = motion else { return }
      let a = motion.userAcceleration
      let g = (a.x * a.x + a.y * a.y + a.z * a.z).squareRoot()
      let now = Date().timeIntervalSince1970
      if g > 0.3 || now - self.lastMotionEvent > 1 {
        self.lastMotionEvent = now
        self.sendEvent("onHeadphoneMotion", ["g": g])
      }
    }
  }
}
