package app.vybora.music

import android.content.ComponentName
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.common.util.concurrent.ListenableFuture

/**
 * Capacitor Plugin Bridge connecting the VYBORA React PlayerContext
 * to the native Android Media3 MediaSessionService.
 */
@CapacitorPlugin(name = "VyboraMedia")
class VyboraMediaPlugin : Plugin() {

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun load() {
        super.load()
        val sessionToken = SessionToken(
            context,
            ComponentName(context, VyboraPlaybackService::class.java)
        )
        controllerFuture = MediaController.Builder(context, sessionToken).buildAsync()
        controllerFuture?.addListener({
            controller = controllerFuture?.get()
            controller?.addListener(object : Player.Listener {
                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    emitPlaybackState()
                }

                override fun onPlaybackStateChanged(playbackState: Int) {
                    if (playbackState == Player.STATE_ENDED) {
                        notifyListeners("trackEnded", JSObject())
                    }
                    emitPlaybackState()
                }
            })
        }, ContextCompat.getMainExecutor(context))
    }

    private fun emitPlaybackState() {
        val player = controller ?: return
        val data = JSObject().apply {
            put("isPlaying", player.isPlaying)
            put("positionMs", player.currentPosition)
            put("durationMs", player.duration.coerceAtLeast(0L))
        }
        notifyListeners("playbackState", data)
    }

    @PluginMethod
    fun playTrack(call: PluginCall) {
        val audioUrl = call.getString("audioUrl")
        if (audioUrl.isNullOrBlank()) {
            call.reject("Missing audioUrl")
            return
        }
        val title = call.getString("title") ?: "Unknown Track"
        val artist = call.getString("artist") ?: "Unknown Artist"
        val album = call.getString("album") ?: "Single"
        val artworkUrl = call.getString("artworkUrl")

        mainHandler.post {
            val metadataBuilder = MediaMetadata.Builder()
                .setTitle(title)
                .setArtist(artist)
                .setAlbumTitle(album)

            if (!artworkUrl.isNullOrBlank()) {
                metadataBuilder.setArtworkUri(Uri.parse(artworkUrl))
            }

            val mediaItem = MediaItem.Builder()
                .setMediaId(call.getString("id") ?: audioUrl)
                .setUri(Uri.parse(audioUrl))
                .setMediaMetadata(metadataBuilder.build())
                .build()

            val player = controller
            if (player == null) {
                call.reject("MediaController not ready yet")
                return@post
            }

            player.setMediaItem(mediaItem)
            player.prepare()
            player.play()
            call.resolve()
        }
    }

    @PluginMethod
    fun pause(call: PluginCall) {
        mainHandler.post {
            controller?.pause()
            call.resolve()
        }
    }

    @PluginMethod
    fun resume(call: PluginCall) {
        mainHandler.post {
            controller?.play()
            call.resolve()
        }
    }

    @PluginMethod
    fun seekTo(call: PluginCall) {
        val positionMs = call.getLong("positionMs") ?: 0L
        mainHandler.post {
            controller?.seekTo(positionMs)
            call.resolve()
        }
    }

    @PluginMethod
    fun setVolume(call: PluginCall) {
        val volume = (call.getDouble("volume") ?: 1.0).toFloat().coerceIn(0f, 1f)
        mainHandler.post {
            controller?.volume = volume
            call.resolve()
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        mainHandler.post {
            controller?.stop()
            call.resolve()
        }
    }

    override fun handleOnDestroy() {
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controller = null
        super.handleOnDestroy()
    }
}
