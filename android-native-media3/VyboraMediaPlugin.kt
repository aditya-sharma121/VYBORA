package app.vybora.music

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.common.util.concurrent.ListenableFuture
import java.io.File

/**
 * Capacitor Plugin Bridge connecting the VYBORA React PlayerContext
 * to the native Android Media3 MediaSessionService.
 */
@CapacitorPlugin(name = "VyboraMedia")
class VyboraMediaPlugin : Plugin() {

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private var pendingPlayCall: PluginCall? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var cachedLocalAudioFile: File? = null

    private val positionTicker = object : Runnable {
        override fun run() {
            val player = controller
            if (player != null && player.isPlaying) {
                emitPlaybackState()
                mainHandler.postDelayed(this, 500L)
            }
        }
    }

    private val remoteCommandReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            val command = intent?.getStringExtra(VyboraPlaybackService.EXTRA_COMMAND) ?: return
            val payload = JSObject().apply {
                put("command", command)
            }
            notifyListeners("remoteCommand", payload)
        }
    }

    override fun load() {
        super.load()
        val filter = IntentFilter(VyboraPlaybackService.ACTION_REMOTE_COMMAND)
        ContextCompat.registerReceiver(
            context,
            remoteCommandReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        val sessionToken = SessionToken(
            context,
            ComponentName(context, VyboraPlaybackService::class.java)
        )
        controllerFuture = MediaController.Builder(context, sessionToken).buildAsync()
        controllerFuture?.addListener({
            try {
                controller = controllerFuture?.get()
                controller?.addListener(object : Player.Listener {
                    override fun onIsPlayingChanged(isPlaying: Boolean) {
                        emitPlaybackState()
                        mainHandler.removeCallbacks(positionTicker)
                        if (isPlaying) {
                            mainHandler.postDelayed(positionTicker, 500L)
                        }
                    }

                    override fun onPlaybackStateChanged(playbackState: Int) {
                        if (playbackState == Player.STATE_ENDED) {
                            mainHandler.removeCallbacks(positionTicker)
                            notifyListeners("trackEnded", JSObject())
                        }
                        emitPlaybackState()
                    }

                    override fun onPositionDiscontinuity(
                        oldPosition: Player.PositionInfo,
                        newPosition: Player.PositionInfo,
                        reason: Int
                    ) {
                        emitPlaybackState()
                    }

                    override fun onPlayerError(error: PlaybackException) {
                        mainHandler.removeCallbacks(positionTicker)
                        val data = JSObject().apply {
                            put("message", error.localizedMessage ?: "Native playback error")
                        }
                        notifyListeners("playbackError", data)
                    }
                })

                emitPlaybackState()
                if (controller?.isPlaying == true) {
                    mainHandler.removeCallbacks(positionTicker)
                    mainHandler.postDelayed(positionTicker, 500L)
                }

                pendingPlayCall?.let { queued ->
                    pendingPlayCall = null
                    executePlayTrack(queued)
                }
            } catch (e: Exception) {
                pendingPlayCall?.reject("Failed to connect to VyboraPlaybackService: ${e.message}")
                pendingPlayCall = null
            }
        }, ContextCompat.getMainExecutor(context))
    }

    private fun emitPlaybackState() {
        val player = controller ?: return
        val data = JSObject().apply {
            put("isPlaying", player.isPlaying)
            put("positionMs", player.currentPosition.coerceAtLeast(0L))
            put("durationMs", player.duration.coerceAtLeast(0L))
        }
        notifyListeners("playbackState", data)
    }

    @PluginMethod
    fun playTrack(call: PluginCall) {
        if (controller == null) {
            pendingPlayCall?.reject("Superseded by newer track request")
            pendingPlayCall = call
            return
        }
        executePlayTrack(call)
    }

    private fun executePlayTrack(call: PluginCall) {
        val audioUrl = call.getString("audioUrl")
        val audioBase64 = call.getString("audioBase64")
        if (audioUrl.isNullOrBlank() && audioBase64.isNullOrBlank()) {
            call.reject("Missing audioUrl or audioBase64")
            return
        }

        val title = call.getString("title") ?: "Unknown Track"
        val artist = call.getString("artist") ?: "Unknown Artist"
        val album = call.getString("album") ?: "Single"
        val artworkUrl = call.getString("artworkUrl")

        mainHandler.post {
            val player = controller
            if (player == null) {
                call.reject("MediaController unavailable")
                return@post
            }

            val resolvedUri: Uri = try {
                if (!audioBase64.isNullOrBlank()) {
                    val bytes = Base64.decode(audioBase64, Base64.DEFAULT)
                    val outFile = File(context.cacheDir, "vybora_active_track.wav")
                    outFile.writeBytes(bytes)
                    cachedLocalAudioFile = outFile
                    Uri.fromFile(outFile)
                } else {
                    Uri.parse(audioUrl)
                }
            } catch (e: Exception) {
                call.reject("Invalid audio source: ${e.message}")
                return@post
            }

            val metadataBuilder = MediaMetadata.Builder()
                .setTitle(title)
                .setArtist(artist)
                .setAlbumTitle(album)

            if (!artworkUrl.isNullOrBlank() && !artworkUrl.startsWith("data:")) {
                metadataBuilder.setArtworkUri(Uri.parse(artworkUrl))
            }

            val mediaItem = MediaItem.Builder()
                .setMediaId(call.getString("id") ?: title)
                .setUri(resolvedUri)
                .setMediaMetadata(metadataBuilder.build())
                .build()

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
            emitPlaybackState()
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
            mainHandler.removeCallbacks(positionTicker)
            controller?.stop()
            call.resolve()
        }
    }

    override fun handleOnDestroy() {
        mainHandler.removeCallbacks(positionTicker)
        try {
            context.unregisterReceiver(remoteCommandReceiver)
        } catch (_: IllegalArgumentException) {
            // Already unregistered
        }
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controller = null
        cachedLocalAudioFile?.delete()
        cachedLocalAudioFile = null
        super.handleOnDestroy()
    }
}
