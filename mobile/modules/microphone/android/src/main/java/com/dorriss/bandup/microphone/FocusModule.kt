package com.dorriss.bandup.microphone

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import com.facebook.react.modules.websocket.WebSocketModule
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Holds the sound of the phone while the learner speaks: music of other apps stops, and an incoming
 * call takes it away, which ends the recording. expo-audio does this for playing only.
 */
class FocusModule : Module() {
  private var held: (() -> Unit)? = null

  private val manager
    get() = (appContext.reactContext ?: throw Exceptions.ReactContextLost())
      .getSystemService(Context.AUDIO_SERVICE) as AudioManager

  private val listener = AudioManager.OnAudioFocusChangeListener { change ->
    if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
      release()
      sendEvent("onLost")
    }
  }

  override fun definition() = ModuleDefinition {
    Name("BandUpFocus")
    Events("onLost")
    // False when somebody else needs it now, such as a call.
    Function("hold") { hold() }
    Function("release") { release() }
    OnDestroy { release() }
    // A redirect would take the cookies of the learner to whatever answers there.
    OnCreate {
      WebSocketModule.setCustomClientBuilder { it.followRedirects(false).followSslRedirects(false) }
    }
  }

  private fun hold(): Boolean {
    release()
    val gain = AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
    val manager = manager
    val answer = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val request = AudioFocusRequest.Builder(gain)
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        )
        .setOnAudioFocusChangeListener(listener)
        .build()
      held = { manager.abandonAudioFocusRequest(request) }
      manager.requestAudioFocus(request)
    } else {
      @Suppress("DEPRECATION")
      held = { manager.abandonAudioFocus(listener) }
      @Suppress("DEPRECATION")
      manager.requestAudioFocus(listener, AudioManager.STREAM_MUSIC, gain)
    }
    if (answer == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) return true
    held = null
    return false
  }

  private fun release() {
    held?.invoke()
    held = null
  }
}
