package app.slaycity.devicevolume

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reads the media volume — the stream speech synthesis and the app's audio
 * clips play on — so a listening task can tell a student their sound is off
 * before they tap the speaker and hear nothing. Reading it needs no permission.
 */
class DeviceVolumeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DeviceVolume")

    /** The media volume from 0 to 1, or null when it can't be read. Muted counts as 0. */
    Function("getMediaVolume") { mediaVolume() }
  }

  private fun mediaVolume(): Double? {
    val context = appContext.reactContext ?: return null
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return null
    val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
    if (max <= 0) return null
    if (audio.isStreamMute(AudioManager.STREAM_MUSIC)) return 0.0
    return audio.getStreamVolume(AudioManager.STREAM_MUSIC).toDouble() / max
  }
}
