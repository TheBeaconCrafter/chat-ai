package de.gwdg.chatai.ui

import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.media.MediaPlayer
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.FileProvider
import de.gwdg.chatai.R
import de.gwdg.chatai.data.Attachment
import de.gwdg.chatai.ui.theme.LocalWeb
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import java.io.File

/** `data:` URLs → files in the cache that other apps can open through the FileProvider. */
object SharedFiles {
    fun bytes(dataUrl: String): ByteArray = Base64.decode(dataUrl.substringAfter("base64,"), Base64.DEFAULT)
    fun mime(dataUrl: String): String = dataUrl.substringAfter("data:").substringBefore(';').ifBlank { "application/octet-stream" }

    private fun extension(mime: String) = when (mime) {
        "image/png" -> "png"; "image/jpeg" -> "jpg"; "image/webp" -> "webp"
        "audio/mpeg" -> "mp3"; "audio/wav", "audio/x-wav" -> "wav"; "audio/ogg" -> "ogg"
        else -> mime.substringAfter('/').substringBefore('+').take(8)
    }

    /** Writes the content under `cache/shared/`, named by [name] or by a hash of the content. */
    fun file(context: Context, dataUrl: String, name: String? = null): File {
        val dir = File(context.cacheDir, "shared").apply { mkdirs() }
        val fileName = name ?: "chat-ai-${Integer.toHexString(dataUrl.hashCode())}.${extension(mime(dataUrl))}"
        val file = File(dir, fileName.replace('/', '_'))
        if (!file.exists() || file.length() == 0L) file.writeBytes(bytes(dataUrl))
        return file
    }

    private fun uri(context: Context, file: File) = FileProvider.getUriForFile(context, "${context.packageName}.files", file)

    fun share(context: Context, dataUrl: String, name: String? = null) {
        val send = Intent(Intent.ACTION_SEND)
            .setType(mime(dataUrl))
            .putExtra(Intent.EXTRA_STREAM, uri(context, file(context, dataUrl, name)))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        context.startActivity(Intent.createChooser(send, null))
    }

    fun open(context: Context, dataUrl: String, name: String? = null) {
        val view = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri(context, file(context, dataUrl, name)), mime(dataUrl))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try {
            context.startActivity(view)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(context, R.string.no_app_for_file, Toast.LENGTH_SHORT).show()
            share(context, dataUrl, name)
        }
    }

    /** Saves an image to Pictures/Chat AI (MediaStore, no permission on Android 10+). */
    fun saveImage(context: Context, dataUrl: String): Boolean = runCatching {
        val mime = mime(dataUrl)
        val name = "chat-ai-${System.currentTimeMillis()}.${extension(mime)}"
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Older phones need a storage permission for MediaStore; hand the file to the share sheet instead.
            share(context, dataUrl, name)
            return@runCatching true
        }
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, name)
            put(MediaStore.Images.Media.MIME_TYPE, mime)
            put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Chat AI")
        }
        val resolver = context.contentResolver
        val target = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return@runCatching false
        resolver.openOutputStream(target)?.use { it.write(bytes(dataUrl)) } ?: return@runCatching false
        true
    }.getOrDefault(false)
}

/**
 * Full-screen image with pinch zoom, pan and double-tap zoom, plus save and share — the phone's
 * counterpart of opening an image in the web's preview panel.
 */
@Composable
fun ImageViewer(dataUrl: String, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val bitmap = remember(dataUrl) { decodeDataUrl(dataUrl) }
    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    var size by remember { mutableStateOf(IntSize.Zero) }
    val shownScale by animateFloatAsState(scale, label = "zoom")

    fun clamp(o: Offset, s: Float): Offset {
        val maxX = size.width * (s - 1f) / 2f
        val maxY = size.height * (s - 1f) / 2f
        return Offset(o.x.coerceIn(-maxX, maxX), o.y.coerceIn(-maxY, maxY))
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        BackHandler(onBack = onDismiss)
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            if (bitmap != null) {
                Image(
                    bitmap, null,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxSize()
                        .onSizeChanged { size = it }
                        .pointerInput(Unit) {
                            detectTapGestures(
                                onDoubleTap = { tap ->
                                    if (scale > 1.05f) {
                                        scale = 1f; offset = Offset.Zero
                                    } else {
                                        // Zoom towards the tapped point.
                                        val target = 2.5f
                                        val center = Offset(size.width / 2f, size.height / 2f)
                                        scale = target
                                        offset = clamp((center - tap) * (target - 1f), target)
                                    }
                                },
                            )
                        }
                        .pointerInput(Unit) {
                            detectTransformGestures { _, pan, zoom, _ ->
                                val next = (scale * zoom).coerceIn(1f, 6f)
                                scale = next
                                offset = if (next <= 1f) Offset.Zero else clamp(offset + pan, next)
                            }
                        }
                        .graphicsLayer {
                            scaleX = shownScale
                            scaleY = shownScale
                            translationX = offset.x
                            translationY = offset.y
                        },
                )
            }
            Row(
                Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ViewerButton(Icons.Rounded.Close, stringResource(R.string.close), onDismiss)
                Spacer(Modifier.weight(1f))
                ViewerButton(Icons.Rounded.Download, stringResource(R.string.save_to_gallery)) {
                    val ok = SharedFiles.saveImage(context, dataUrl)
                    Toast.makeText(context, if (ok) R.string.saved_to_gallery else R.string.save_failed, Toast.LENGTH_SHORT).show()
                }
                ViewerButton(Icons.Rounded.Share, stringResource(R.string.action_share)) { SharedFiles.share(context, dataUrl) }
            }
            if (scale <= 1f) {
                Text(
                    stringResource(R.string.image_viewer_hint),
                    color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp,
                    modifier = Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 16.dp),
                )
            }
        }
    }
}

@Composable
private fun ViewerButton(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, onClick: () -> Unit) {
    IconButton(onClick = onClick, modifier = Modifier.padding(2.dp).clip(CircleShape).background(Color.Black.copy(alpha = 0.45f))) {
        Icon(icon, label, tint = Color.White)
    }
}

private fun formatTime(ms: Int): String {
    val s = (ms / 1000).coerceAtLeast(0)
    return "%d:%02d".format(s / 60, s % 60)
}

/** An inline player for generated audio (web: the `<audio>` element of an audio attachment). */
@Composable
fun AudioPlayer(dataUrl: String, modifier: Modifier = Modifier) {
    val web = LocalWeb.current
    val context = LocalContext.current
    var player by remember(dataUrl) { mutableStateOf<MediaPlayer?>(null) }
    var playing by remember(dataUrl) { mutableStateOf(false) }
    var position by remember(dataUrl) { mutableIntStateOf(0) }
    var duration by remember(dataUrl) { mutableIntStateOf(0) }
    var dragging by remember(dataUrl) { mutableStateOf<Float?>(null) }

    LaunchedEffect(dataUrl) {
        val prepared = withContext(Dispatchers.IO) {
            runCatching {
                MediaPlayer().apply {
                    setDataSource(SharedFiles.file(context, dataUrl).absolutePath)
                    prepare()
                }
            }.getOrNull()
        }
        prepared?.setOnCompletionListener { playing = false; position = 0; it.seekTo(0) }
        player = prepared
        duration = prepared?.duration ?: 0
    }
    DisposableEffect(dataUrl) { onDispose { player?.release(); player = null } }
    LaunchedEffect(playing, player) {
        while (playing && isActive) {
            player?.let { if (dragging == null) position = it.currentPosition }
            delay(200)
        }
    }

    Row(
        modifier
            .fillMaxWidth()
            .widthIn(max = 520.dp)
            .clip(RoundedCornerShape(16.dp))
            .border(1.dp, web.base300, RoundedCornerShape(16.dp))
            .background(web.base200.copy(alpha = 0.5f))
            .padding(start = 4.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(
            enabled = player != null,
            onClick = {
                val p = player ?: return@IconButton
                if (playing) { p.pause(); playing = false } else { p.start(); playing = true }
            },
        ) {
            Icon(
                if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                stringResource(if (playing) R.string.audio_pause else R.string.audio_play),
                tint = web.accent,
            )
        }
        Slider(
            value = dragging ?: if (duration > 0) position.toFloat() / duration else 0f,
            onValueChange = { dragging = it },
            onValueChangeFinished = {
                val target = ((dragging ?: 0f) * duration).toInt()
                player?.seekTo(target)
                position = target
                dragging = null
            },
            enabled = player != null,
            colors = SliderDefaults.colors(thumbColor = web.accent, activeTrackColor = web.accent),
            modifier = Modifier.weight(1f),
        )
        Text(
            "${formatTime(position)} / ${if (duration > 0) formatTime(duration) else "–:––"}",
            fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.6f),
            modifier = Modifier.padding(horizontal = 6.dp),
        )
        IconButton(onClick = { SharedFiles.share(context, dataUrl) }) {
            Icon(Icons.Rounded.Share, stringResource(R.string.action_share), tint = web.baseContent.copy(alpha = 0.55f), modifier = Modifier.size(18.dp))
        }
    }
}

/** A file the model created (e.g. a Word document): tap opens it, the icon shares it. */
@Composable
fun GeneratedFileChip(file: Attachment, modifier: Modifier = Modifier) {
    val web = LocalWeb.current
    val context = LocalContext.current
    val url = file.dataUrl ?: return
    val size = remember(url) { (url.length - url.indexOf("base64,") - 7) * 3 / 4 }
    Row(
        modifier
            .clip(RoundedCornerShape(14.dp))
            .border(1.dp, web.base300, RoundedCornerShape(14.dp))
            .clickable { SharedFiles.open(context, url, file.name) }
            .padding(start = 12.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(Icons.Rounded.Description, null, Modifier.size(22.dp), tint = web.accent)
        Column(Modifier.widthIn(max = 220.dp)) {
            Text(file.name, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                "${stringResource(R.string.open_file)} · ${if (size > 1024) "${size / 1024} KB" else "$size B"}",
                fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.55f),
            )
        }
        IconButton(onClick = { SharedFiles.share(context, url, file.name) }) {
            Icon(Icons.Rounded.Share, stringResource(R.string.action_share), Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.55f))
        }
    }
}
