package de.gwdg.chatai.ui

import android.content.Intent
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.InsertDriveFile
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.R
import de.gwdg.chatai.data.Message
import de.gwdg.chatai.data.ModelInfo
import de.gwdg.chatai.data.Source
import de.gwdg.chatai.data.ThinkText
import de.gwdg.chatai.ui.theme.LocalWeb

private val imageCache = HashMap<String, ImageBitmap?>()

fun decodeDataUrl(url: String): ImageBitmap? = imageCache.getOrPut(url) {
    runCatching {
        val bytes = Base64.decode(url.substringAfter("base64,"), Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    }.getOrNull()
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun UserMessage(message: Message, onEdit: () -> Unit) {
    val web = LocalWeb.current
    val clipboard = LocalClipboardManager.current
    var menu by remember { mutableStateOf(false) }
    var viewing by remember { mutableStateOf<String?>(null) }
    viewing?.let { ImageViewer(it) { viewing = null } }
    Column(Modifier.fillMaxWidth().padding(start = 48.dp, top = 6.dp, bottom = 6.dp), horizontalAlignment = Alignment.End) {
        val images = message.attachments.filter { it.dataUrl != null }
        if (images.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(bottom = 6.dp)) {
                images.forEach { a ->
                    decodeDataUrl(a.dataUrl!!)?.let {
                        Image(
                            it, a.name,
                            Modifier.size(112.dp).clip(RoundedCornerShape(14.dp)).clickable { viewing = a.dataUrl },
                            contentScale = ContentScale.Crop,
                        )
                    }
                }
            }
        }
        message.attachments.filter { it.text != null }.forEach { a -> FileChip(a.name) }
        if (message.text.isNotEmpty()) {
            Box {
                Text(
                    message.text,
                    fontSize = 16.sp,
                    lineHeight = 23.sp,
                    color = web.baseContent,
                    modifier = Modifier
                        .clip(RoundedCornerShape(20.dp))
                        .background(web.chat)
                        .combinedClickable(onClick = {}, onLongClick = { menu = true })
                        .padding(horizontal = 15.dp, vertical = 10.dp),
                )
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.action_copy)) },
                        leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
                        onClick = { clipboard.setText(AnnotatedString(message.text)); menu = false },
                    )
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.edit_prompt)) },
                        leadingIcon = { Icon(Icons.Rounded.Edit, null) },
                        onClick = { menu = false; onEdit() },
                    )
                }
            }
        }
    }
}

@Composable
private fun FileChip(name: String) {
    val web = LocalWeb.current
    Row(
        Modifier.padding(bottom = 6.dp).clip(RoundedCornerShape(14.dp)).border(1.dp, web.base300, RoundedCornerShape(14.dp)).padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(Icons.AutoMirrored.Rounded.InsertDriveFile, null, Modifier.size(18.dp), tint = web.accent)
        Text(name, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.widthIn(max = 220.dp))
    }
}

@Composable
fun AssistantMessage(
    message: Message,
    streaming: Boolean,
    isLast: Boolean,
    model: ModelInfo?,
    onRegenerate: () -> Unit,
    onRegenerateWith: () -> Unit,
    onContinue: () -> Unit,
) {
    val web = LocalWeb.current
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current
    val parts = remember(message.text) { ThinkText.split(message.text) }
    Column(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 4.dp)) {
        if (parts.reasoning != null || (streaming && parts.answer.isEmpty() && message.error == null)) {
            ReasoningCard(parts.reasoning, thinking = streaming && (parts.thinking || parts.answer.isEmpty()), seconds = message.thoughtSeconds)
        }
        if (parts.answer.isNotEmpty()) MarkdownText(parts.answer, Modifier.fillMaxWidth())
        var viewing by remember { mutableStateOf<String?>(null) }
        viewing?.let { ImageViewer(it) { viewing = null } }
        message.images.forEach { url ->
            decodeDataUrl(url)?.let {
                Image(
                    it, null,
                    Modifier.padding(top = 8.dp).fillMaxWidth().heightIn(max = 420.dp).clip(RoundedCornerShape(16.dp)).clickable { viewing = url },
                    contentScale = ContentScale.Fit,
                )
            }
        }
        message.audios.forEach { url -> AudioPlayer(url, Modifier.padding(top = 8.dp)) }
        message.files.forEach { f -> GeneratedFileChip(f, Modifier.padding(top = 8.dp)) }
        val sources = remember(message.sources, parts.references) {
            (message.sources + parts.references).distinctBy { it.url.trimEnd('/') }
        }
        if (sources.isNotEmpty()) SourcesRow(sources)
        message.error?.let { err ->
            Row(
                Modifier.padding(top = 8.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(web.error.copy(alpha = 0.12f)).padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(Icons.Rounded.ErrorOutline, null, tint = web.error, modifier = Modifier.size(20.dp))
                Column(Modifier.weight(1f)) {
                    Text(err, fontSize = 14.sp, color = web.baseContent)
                    if (isLast) TextButton(onClick = onRegenerate, contentPadding = androidx.compose.foundation.layout.PaddingValues(0.dp)) {
                        Text(stringResource(R.string.web_conversation_try_again))
                    }
                }
            }
        }
        if (!streaming) {
            if (isLast && message.finishReason == "length") {
                Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.stopped_length), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
                    TextButton(onClick = onContinue) { Text(stringResource(R.string.web_conversation_continue)) }
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 2.dp)) {
                val tint = web.baseContent.copy(alpha = 0.55f)
                IconButton(onClick = { clipboard.setText(AnnotatedString(parts.answer)) }, Modifier.size(36.dp)) {
                    Icon(Icons.Rounded.ContentCopy, stringResource(R.string.action_copy), Modifier.size(18.dp), tint = tint)
                }
                IconButton(onClick = {
                    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, parts.answer)
                    context.startActivity(Intent.createChooser(send, null))
                }, Modifier.size(36.dp)) {
                    Icon(Icons.Rounded.Share, stringResource(R.string.action_share), Modifier.size(18.dp), tint = tint)
                }
                if (isLast) {
                    var menu by remember { mutableStateOf(false) }
                    Box {
                        IconButton(onClick = { menu = true }, Modifier.size(36.dp)) {
                            Icon(Icons.Rounded.Refresh, stringResource(R.string.web_conversation_regenerate_same), Modifier.size(19.dp), tint = tint)
                        }
                        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                            DropdownMenuItem(text = { Text(stringResource(R.string.web_conversation_regenerate_same)) }, onClick = { menu = false; onRegenerate() })
                            DropdownMenuItem(text = { Text(stringResource(R.string.regenerate_with)) }, onClick = { menu = false; onRegenerateWith() })
                        }
                    }
                }
                Spacer(Modifier.weight(1f))
                val label = model?.name ?: message.model
                if (label != null) Text(label, fontSize = 11.sp, color = web.baseContent.copy(alpha = 0.4f), maxLines = 1)
            }
        }
    }
}

@Composable
private fun ReasoningCard(reasoning: String?, thinking: Boolean, seconds: Int?) {
    val web = LocalWeb.current
    var open by rememberSaveable { mutableStateOf(false) }
    val label = when {
        thinking -> stringResource(R.string.thinking)
        seconds != null -> stringResource(R.string.thought_for, seconds)
        else -> stringResource(R.string.web_conversation_reasoning)
    }
    Column(
        Modifier
            .padding(bottom = 8.dp)
            .clip(RoundedCornerShape(14.dp))
            .border(1.dp, web.base300, RoundedCornerShape(14.dp))
            .animateContentSize(),
    ) {
        Row(
            Modifier.clickable(enabled = reasoning != null) { open = !open }.padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(Icons.Rounded.Lightbulb, null, Modifier.size(16.dp), tint = if (thinking) web.accent else web.baseContent.copy(alpha = 0.5f))
            Text(label, fontSize = 13.sp, fontWeight = FontWeight.Medium, color = web.baseContent.copy(alpha = 0.7f))
            if (reasoning != null) Icon(if (open) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, null, Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.5f))
        }
        // While thinking, the newest lines are shown so the stream is visible.
        val preview = if (!open && thinking) reasoning?.takeLast(240)?.substringAfter('\n') else null
        AnimatedVisibility(open || preview != null) {
            Text(
                (if (open) reasoning else preview).orEmpty().trim(),
                fontSize = 13.sp,
                lineHeight = 19.sp,
                color = web.baseContent.copy(alpha = 0.6f),
                maxLines = if (open) Int.MAX_VALUE else 3,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(start = 12.dp, end = 12.dp, bottom = 10.dp),
            )
        }
    }
}

@Composable
private fun SourcesRow(sources: List<Source>) {
    val uri = LocalUriHandler.current
    Row(
        Modifier.padding(top = 10.dp).horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        sources.forEachIndexed { i, s ->
            val host = runCatching { java.net.URI(s.url).host?.removePrefix("www.") }.getOrNull() ?: s.url
            Chip(
                text = "${i + 1}  ${s.title?.take(32) ?: host}",
                onClick = { runCatching { uri.openUri(s.url) } },
                leading = { Icon(Icons.Rounded.Link, null, Modifier.size(14.dp), tint = LocalWeb.current.accent) },
            )
        }
    }
}
