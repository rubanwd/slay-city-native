import AVFoundation
import ExpoModulesCore

/// Reads the output volume, so a listening task can tell a student their
/// sound is down before they tap the speaker and hear nothing. The silent
/// switch is not read: spoken words play through it (`AudioKind` "speech").
public class DeviceVolumeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DeviceVolume")

    /// The output volume from 0 to 1.
    Function("getMediaVolume") { () -> Double? in
      return Double(AVAudioSession.sharedInstance().outputVolume)
    }
  }
}
