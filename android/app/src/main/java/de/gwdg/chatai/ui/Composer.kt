package de.gwdg.chatai.ui

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.InsertDriveFile
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.R
import de.gwdg.chatai.data.Attachment
import de.gwdg.chatai.data.ModelInfo
import de.gwdg.chatai.ui.theme.LocalWeb

/**
 * The pill composer: collapsed to one row while idle, expanded with the model chip
 * and tools once focused (the web composer card, laid out the ChatGPT-Android way).
 */
@Composable
fun Composer(
    model: ModelInfo?,
    streaming: Boolean,
    toolsOn: Boolean,
    sendWithEnter: Boolean,
    draft: String,
    onDraft: (String) -> Unit,
    onSend: (String, List<Attachment>) -> Unit,
    onStop: () -> Unit,
    onOpenModels: () -> Unit,
    onOpenSettings: () -> Unit,
    onNotice: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val web = LocalWeb.current
    val context = LocalContext.current
    val attachments = remember { mutableStateListOf<Attachment>() }
    var focused by remember { mutableStateOf(false) }
    var addMenu by remember { mutableStateOf(false) }
    val expanded = focused || draft.isNotEmpty() || attachments.isNotEmpty()

    fun add(result: Result<Attachment>) {
        result.onSuccess { a ->
            if (a.dataUrl != null && model != null && model.input.isNotEmpty() && !model.supportsImages) onNotice(context.getString(R.string.model_no_images))
            attachments += a
        }.onFailure { onNotice(it.message ?: "") }
    }

    val photos = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(4)) { uris ->
        uris.forEach { add(Attachments.load(context, it)) }
    }
    val files = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        uris.forEach { add(Attachments.load(context, it)) }
    }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicturePreview()) { bmp ->
        bmp?.let { attachments += Attachments.fromBitmap(it) }
    }
    val voice = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            val spoken = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spoken.isNullOrBlank()) onDraft(if (draft.isBlank()) spoken else "${draft.trimEnd()} $spoken")
        }
    }

    fun send() {
        if (streaming || (draft.isBlank() && attachments.isEmpty())) return
        onSend(draft, attachments.toList())
        attachments.clear()
    }

    Surface(
        modifier = modifier.fillMaxWidth().animateContentSize(),
        shape = RoundedCornerShape(if (expanded) 26.dp else 30.dp),
        color = web.chat,
        shadowElevation = 2.dp,
    ) {
        Column(Modifier.padding(horizontal = 6.dp, vertical = 6.dp)) {
            if (attachments.isNotEmpty()) {
                Row(
                    Modifier.horizontalScroll(rememberScrollState()).padding(start = 6.dp, top = 4.dp, bottom = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    attachments.forEachIndexed { i, a -> AttachmentPreview(a) { attachments.removeAt(i) } }
                }
            }
            val field: @Composable (Modifier) -> Unit = { m ->
                BasicTextField(
                    value = draft,
                    onValueChange = { v ->
                        if (sendWithEnter && v.endsWith("\n") && v.length == draft.length + 1) send() else onDraft(v)
                    },
                    textStyle = TextStyle(fontSize = 16.sp, lineHeight = 22.sp, color = web.baseContent),
                    cursorBrush = SolidColor(web.accent),
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.Sentences,
                        imeAction = if (sendWithEnter) ImeAction.Send else ImeAction.Default,
                    ),
                    keyboardActions = KeyboardActions(onSend = { send() }),
                    maxLines = 8,
                    modifier = m.onFocusChanged { focused = it.isFocused }.heightIn(min = 24.dp),
                    decorationBox = { inner ->
                        Box(contentAlignment = Alignment.CenterStart) {
                            if (draft.isEmpty()) Text(stringResource(R.string.composer_placeholder), fontSize = 16.sp, color = web.baseContent.copy(alpha = 0.45f))
                            inner()
                        }
                    },
                )
            }
            val addButton: @Composable () -> Unit = {
                Box {
                    IconButton(onClick = { addMenu = true }) { Icon(Icons.Rounded.Add, stringResource(R.string.action_attach), tint = web.baseContent) }
                    DropdownMenu(expanded = addMenu, onDismissRequest = { addMenu = false }) {
                        DropdownMenuItem(text = { Text(stringResource(R.string.attach_photo)) }, leadingIcon = { Icon(Icons.Rounded.Image, null) }, onClick = {
                            addMenu = false
                            photos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                        })
                        DropdownMenuItem(text = { Text(stringResource(R.string.attach_camera)) }, leadingIcon = { Icon(Icons.Rounded.CameraAlt, null) }, onClick = {
                            addMenu = false
                            runCatching { camera.launch(null) }
                        })
                        DropdownMenuItem(text = { Text(stringResource(R.string.attach_file)) }, leadingIcon = { Icon(Icons.AutoMirrored.Rounded.InsertDriveFile, null) }, onClick = {
                            addMenu = false
                            files.launch(arrayOf("*/*"))
                        })
                    }
                }
            }
            val micButton: @Composable () -> Unit = {
                IconButton(onClick = {
                    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    try { voice.launch(intent) } catch (_: ActivityNotFoundException) { onNotice(context.getString(R.string.voice_unavailable)) }
                }) { Icon(Icons.Rounded.Mic, stringResource(R.string.action_voice), tint = web.baseContent.copy(alpha = 0.75f)) }
            }
            val sendButton: @Composable () -> Unit = {
                val canSend = draft.isNotBlank() || attachments.isNotEmpty()
                val active = streaming || canSend
                Surface(
                    onClick = { if (streaming) onStop() else send() },
                    enabled = active,
                    shape = CircleShape,
                    color = if (active) web.accent else web.base300,
                    contentColor = if (active) web.accentContent else web.baseContent.copy(alpha = 0.4f),
                    modifier = Modifier.padding(end = 2.dp).size(40.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        if (streaming) Icon(Icons.Rounded.Stop, stringResource(R.string.action_stop), Modifier.size(20.dp))
                        else Icon(Icons.Rounded.ArrowUpward, stringResource(R.string.action_send), Modifier.size(22.dp))
                    }
                }
            }

            // One text field in one place: switching layouts must not remount it, or focus is lost.
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!expanded) addButton()
                field(
                    Modifier.weight(1f).padding(
                        start = if (expanded) 12.dp else 4.dp, end = if (expanded) 12.dp else 4.dp,
                        top = if (expanded) 8.dp else 0.dp, bottom = if (expanded) 4.dp else 0.dp,
                    ),
                )
                if (!expanded) { micButton(); sendButton() }
            }
            if (expanded) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    addButton()
                    ModelChip(model, onOpenModels, Modifier.widthIn(max = 210.dp))
                    IconButton(onClick = onOpenSettings) {
                        Icon(Icons.Rounded.Tune, stringResource(R.string.action_chat_settings), tint = if (toolsOn) web.accent else web.baseContent.copy(alpha = 0.75f))
                    }
                    Spacer(Modifier.weight(1f))
                    micButton()
                    sendButton()
                }
            }
        }
    }
}

@Composable
fun ModelChip(model: ModelInfo?, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val web = LocalWeb.current
    Surface(onClick = onClick, shape = RoundedCornerShape(18.dp), color = web.base300.copy(alpha = 0.55f), modifier = modifier) {
        Row(Modifier.padding(start = 10.dp, end = 6.dp, top = 7.dp, bottom = 7.dp), verticalAlignment = Alignment.CenterVertically) {
            ProviderMark(model, 15.dp)
            Spacer(Modifier.width(7.dp))
            Text(
                model?.name ?: stringResource(R.string.models_loading),
                fontSize = 13.sp, fontWeight = FontWeight.Medium, color = web.baseContent,
                maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false),
            )
            if (model?.external == true) { Spacer(Modifier.width(5.dp)); WarningTriangle(size = 12.dp) }
            Icon(Icons.Rounded.ExpandMore, null, Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.5f))
        }
    }
}

@Composable
private fun AttachmentPreview(a: Attachment, onRemove: () -> Unit) {
    val web = LocalWeb.current
    Box {
        if (a.dataUrl != null) {
            decodeDataUrl(a.dataUrl)?.let { Image(it, a.name, Modifier.size(64.dp).clip(RoundedCornerShape(14.dp)), contentScale = ContentScale.Crop) }
        } else {
            Row(
                Modifier.clip(RoundedCornerShape(14.dp)).background(web.base300.copy(alpha = 0.6f)).padding(horizontal = 10.dp, vertical = 12.dp).width(150.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(Icons.AutoMirrored.Rounded.InsertDriveFile, null, Modifier.size(18.dp), tint = web.accent)
                Text(a.name, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        Surface(
            onClick = onRemove, shape = CircleShape, color = web.baseContent, contentColor = web.base100,
            modifier = Modifier.align(Alignment.TopEnd).padding(2.dp).size(20.dp),
        ) { Icon(Icons.Rounded.Close, stringResource(R.string.action_remove), Modifier.padding(3.dp)) }
    }
}
