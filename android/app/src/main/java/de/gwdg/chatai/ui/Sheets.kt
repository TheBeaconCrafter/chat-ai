package de.gwdg.chatai.ui

import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.ImageSearch
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Brush
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.FilterChip
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.R
import de.gwdg.chatai.data.ChatSettings
import de.gwdg.chatai.data.ModelDefaults
import de.gwdg.chatai.data.ModelInfo
import de.gwdg.chatai.ui.theme.LocalWeb
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ModelPickerSheet(
    models: List<ModelInfo>,
    selected: String?,
    loading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onPick: (ModelInfo) -> Unit,
    onDismiss: () -> Unit,
) {
    val web = LocalWeb.current
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var query by remember { mutableStateOf("") }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheet, containerColor = web.base100, contentWindowInsets = { WindowInsets(0) }) {
        Column(Modifier.padding(horizontal = 16.dp)) {
            Text(stringResource(R.string.web_shell_models), fontSize = 18.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp, bottom = 12.dp))
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(web.chat).padding(horizontal = 12.dp, vertical = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Rounded.Search, null, Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.5f))
                Spacer(Modifier.width(8.dp))
                BasicTextField(
                    query, { query = it }, singleLine = true,
                    textStyle = TextStyle(fontSize = 15.sp, color = web.baseContent), cursorBrush = SolidColor(web.accent),
                    modifier = Modifier.weight(1f),
                    decorationBox = { inner ->
                        if (query.isEmpty()) Text(stringResource(R.string.web_shell_search_models), fontSize = 15.sp, color = web.baseContent.copy(alpha = 0.45f))
                        inner()
                    },
                )
            }
            Spacer(Modifier.height(8.dp))
            when {
                loading && models.isEmpty() -> Text(stringResource(R.string.models_loading), Modifier.padding(16.dp), color = web.baseContent.copy(alpha = 0.6f))
                error != null && models.isEmpty() -> Column(Modifier.padding(16.dp)) {
                    Text(stringResource(R.string.models_failed), fontWeight = FontWeight.Medium)
                    Text(error, fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
                    TextButton(onClick = onRetry) { Text(stringResource(R.string.retry)) }
                }
            }
            val q = query.trim().lowercase(Locale.ROOT)
            val shown = models.filter { q.isEmpty() || it.name.lowercase().contains(q) || it.id.lowercase().contains(q) || (it.company?.lowercase()?.contains(q) ?: false) }
            LazyColumn(Modifier.heightIn(max = 560.dp).navigationBarsPadding()) {
                items(shown, key = { it.id }) { m -> ModelRow(m, m.id == selected) { onPick(m) } }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }
    }
}

@Composable
private fun ModelRow(m: ModelInfo, selected: Boolean, onClick: () -> Unit) {
    val web = LocalWeb.current
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (selected) web.chat else web.base100)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        ProviderMark(m, 22.dp)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(m.name, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                if (m.external) { Spacer(Modifier.width(6.dp)); WarningTriangle(size = 13.dp) }
            }
            val sub = listOfNotNull(m.company, m.contextLength?.let { "${it / 1000}k" }, if (m.offline) stringResource(R.string.offline) else null).joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.5f), maxLines = 1)
        }
        val tint = web.baseContent.copy(alpha = 0.45f)
        Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
            if (m.supportsImages) Icon(Icons.Rounded.Image, stringResource(R.string.capability_images), Modifier.size(15.dp), tint = tint)
            if (m.supportsVideo) Icon(Icons.Rounded.Videocam, stringResource(R.string.capability_video), Modifier.size(15.dp), tint = tint)
            if (m.supportsAudio) Icon(Icons.Rounded.Mic, stringResource(R.string.capability_audio), Modifier.size(15.dp), tint = tint)
            if (m.thinks) Icon(Icons.Rounded.Lightbulb, stringResource(R.string.web_shell_capability_thinking), Modifier.size(15.dp), tint = tint)
            Spacer(Modifier.width(4.dp))
            LoadBars(m.loadBars)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatSettingsSheet(
    settings: ChatSettings,
    model: ModelInfo?,
    onChange: ((ChatSettings) -> ChatSettings) -> Unit,
    onDismiss: () -> Unit,
    folders: List<de.gwdg.chatai.data.Folder> = emptyList(),
    folderId: String? = null,
    onFolder: (String?) -> Unit = {},
    workspaces: List<de.gwdg.chatai.data.Workspace> = emptyList(),
    workspaceIds: List<String> = emptyList(),
    onToggleWorkspace: (String) -> Unit = {},
) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheet, containerColor = web.base100, contentWindowInsets = { WindowInsets(0) }) {
        Column(Modifier.heightIn(max = sheetMaxHeight()).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).navigationBarsPadding()) {
            Text(stringResource(R.string.action_chat_settings), fontSize = 18.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 4.dp))

            // ---- GWDG tools (web: SettingsPanel/ToolsContainer) ----
            val external = model?.external == true
            SectionLabel(stringResource(R.string.web_settings_tools_title))
            Card {
                SwitchRow(
                    icon = null, label = stringResource(R.string.tools_master), checked = settings.enableTools && !external, enabled = !external,
                    onChange = { on -> onChange { it.copy(enableTools = on) } }, bold = true,
                )
                if (external) Text(stringResource(R.string.tools_external_hint), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.55f), modifier = Modifier.padding(start = 14.dp, end = 14.dp, bottom = 10.dp))
                val toolRows = listOf(
                    Triple("web_search", Icons.Rounded.Language, R.string.web_settings_label_web_search),
                    Triple("image_generation", Icons.Rounded.Palette, R.string.web_settings_label_image_generation),
                    Triple("image_modification", Icons.Rounded.Brush, R.string.web_settings_label_image_modification),
                    Triple("audio_generation", Icons.Rounded.GraphicEq, R.string.web_settings_label_audio_generation),
                    Triple("image_analysis", Icons.Rounded.ImageSearch, R.string.web_settings_label_image_analysis),
                    Triple("create_docx", Icons.Rounded.Description, R.string.web_settings_label_create_docx),
                    Triple("arcana", Icons.AutoMirrored.Rounded.MenuBook, R.string.web_settings_label_arcana),
                )
                toolRows.forEach { (key, icon, label) ->
                    HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                    SwitchRow(
                        icon = icon, label = stringResource(label), warn = key == "web_search",
                        checked = settings.toolOn(key), enabled = settings.enableTools && !external,
                        onChange = { on -> onChange { s -> s.copy(tools = s.tools + (key to on)) } },
                    )
                    // web: SettingsPanel/ArcanaContainer — the collection the gateway reads.
                    if (key == "arcana" && settings.enableTools && settings.toolOn("arcana") && !external) {
                        OutlinedTextField(
                            value = settings.arcanaId,
                            onValueChange = { v -> onChange { s -> s.copy(arcanaId = v.trim()) } },
                            placeholder = { Text(stringResource(R.string.web_settings_placeholder_arcana_id)) },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, bottom = 12.dp),
                        )
                    }
                }
            }
            if (settings.enableTools && settings.toolOn("web_search") && !external) {
                Row(Modifier.padding(top = 8.dp, start = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    WarningTriangle(Modifier.padding(top = 2.dp), 13.dp)
                    Text(stringResource(R.string.web_alert_web_search_usage), fontSize = 12.sp, lineHeight = 16.sp, color = web.baseContent.copy(alpha = 0.6f))
                }
            }

            // ---- reasoning (web: reasoning effort control) ----
            val config = ModelDefaults.get(model?.id)
            if (config != null && config.reasoningOptions.size > 1 && config.reasoningEffort != null) {
                SectionLabel(stringResource(R.string.web_settings_reasoning_effort_title))
                val current = (settings.reasoningEffort ?: config.reasoningEffort).coerceIn(0, config.reasoningOptions.lastIndex)
                SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                    config.reasoningOptions.forEachIndexed { i, opt ->
                        SegmentedButton(
                            selected = i == current,
                            onClick = { haptics.tick(); onChange { it.copy(reasoningEffort = i) } },
                            shape = SegmentedButtonDefaults.itemShape(i, config.reasoningOptions.size),
                            label = { Text(opt.replaceFirstChar { it.uppercase() }, fontSize = 12.sp, maxLines = 1) },
                        )
                    }
                }
            }

            // ---- organisation: topic and workspaces (web: sidebar topic + prompt-box Workspace menu) ----
            SectionLabel(stringResource(R.string.topic))
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = folderId == null, onClick = { haptics.tick(); onFolder(null) },
                    label = { Text(stringResource(R.string.topic_none)) },
                )
                folders.forEach { f ->
                    FilterChip(
                        selected = folderId == f.id, onClick = { haptics.tick(); onFolder(f.id) },
                        label = { Text(f.name) },
                        leadingIcon = { TopicDot(f) },
                    )
                }
            }
            SectionLabel(stringResource(R.string.workspaces))
            if (workspaces.isEmpty()) {
                Text(stringResource(R.string.workspaces_none_hint), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.55f), modifier = Modifier.padding(start = 4.dp))
            } else Card {
                workspaces.forEachIndexed { i, w ->
                    if (i > 0) HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                    SwitchRow(
                        icon = AppIcons.Workspace, label = w.name, checked = w.id in workspaceIds,
                        onChange = { onToggleWorkspace(w.id) },
                        hint = pluralStringResource(R.plurals.workspace_files, w.files.size, w.files.size),
                    )
                }
            }

            // ---- sampling ----
            SectionLabel(stringResource(R.string.advanced))
            Card {
                SliderRow(stringResource(R.string.web_meta_chat_setting_temperature), settings.temperature.toFloat(), 0f..2f) { v -> onChange { it.copy(temperature = v.toDouble()) } }
                HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                SliderRow(stringResource(R.string.web_meta_chat_setting_top_p), settings.topP.toFloat(), 0.05f..1f) { v -> onChange { it.copy(topP = v.toDouble()) } }
            }

            SectionLabel(stringResource(R.string.system_prompt))
            OutlinedTextField(
                value = settings.systemPrompt,
                onValueChange = { v -> onChange { it.copy(systemPrompt = v) } },
                modifier = Modifier.fillMaxWidth(),
                minLines = 2, maxLines = 6,
                shape = RoundedCornerShape(14.dp),
                textStyle = TextStyle(fontSize = 14.sp, color = web.baseContent),
            )
            TextButton(onClick = {
                onChange { it.copy(temperature = 0.5, topP = 0.5, reasoningEffort = null, systemPrompt = ChatSettings.DEFAULT_SYSTEM_PROMPT) }
            }) { Text(stringResource(R.string.reset)) }
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun TopicDot(f: de.gwdg.chatai.data.Folder, size: androidx.compose.ui.unit.Dp = 10.dp) {
    Box(Modifier.size(size).clip(androidx.compose.foundation.shape.CircleShape).background(androidx.compose.ui.graphics.Color(de.gwdg.chatai.data.TopicColors.of(f.id, f.color))))
}

@Composable
fun Card(content: @Composable () -> Unit) {
    val web = LocalWeb.current
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(web.chat)) { content() }
}

@Composable
fun SwitchRow(
    icon: ImageVector?,
    label: String,
    checked: Boolean,
    onChange: (Boolean) -> Unit,
    enabled: Boolean = true,
    warn: Boolean = false,
    bold: Boolean = false,
    hint: String? = null,
) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    val change: (Boolean) -> Unit = { on -> haptics.toggle(on); onChange(on) }
    Row(
        Modifier.fillMaxWidth().clickable(enabled = enabled) { change(!checked) }.padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(20.dp), tint = web.baseContent.copy(alpha = if (enabled) 0.65f else 0.3f))
            Spacer(Modifier.width(12.dp))
        }
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(label, fontSize = 15.sp, fontWeight = if (bold) FontWeight.Medium else FontWeight.Normal, color = web.baseContent.copy(alpha = if (enabled) 1f else 0.45f))
                if (warn) { Spacer(Modifier.width(6.dp)); WarningTriangle(size = 13.dp) }
            }
            if (hint != null) Text(hint, fontSize = 12.sp, lineHeight = 16.sp, color = web.baseContent.copy(alpha = 0.55f))
        }
        Switch(
            checked = checked, onCheckedChange = change, enabled = enabled,
            colors = SwitchDefaults.colors(
                checkedTrackColor = web.accent, checkedThumbColor = web.accentContent, checkedBorderColor = web.accent,
                uncheckedTrackColor = web.base300, uncheckedThumbColor = web.baseContent.copy(alpha = 0.55f),
                uncheckedBorderColor = web.baseContent.copy(alpha = 0.25f),
                disabledCheckedTrackColor = web.accent.copy(alpha = 0.3f), disabledCheckedThumbColor = web.base100.copy(alpha = 0.8f),
                disabledUncheckedTrackColor = web.base300.copy(alpha = 0.5f), disabledUncheckedThumbColor = web.baseContent.copy(alpha = 0.25f),
                disabledUncheckedBorderColor = web.baseContent.copy(alpha = 0.12f),
            ),
        )
    }
}

@Composable
private fun SliderRow(label: String, value: Float, range: ClosedFloatingPointRange<Float>, onChange: (Float) -> Unit) {
    val web = LocalWeb.current
    Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp)) {
        Row {
            Text(label, fontSize = 15.sp, modifier = Modifier.weight(1f))
            Text(String.format(Locale.ROOT, "%.2f", value), fontSize = 14.sp, color = web.baseContent.copy(alpha = 0.6f))
        }
        Slider(value = value, onValueChange = { onChange((it * 20).toInt() / 20f) }, valueRange = range)
    }
}


/**
 * Tallest a sheet may get: it stays clear of the status bar. A sheet that grows into the
 * status bar makes Material's top inset come and go while it is dragged, which made the
 * sheet jump between two positions on every frame.
 */
@Composable
fun sheetMaxHeight(): androidx.compose.ui.unit.Dp {
    val density = androidx.compose.ui.platform.LocalDensity.current
    val window = androidx.compose.ui.platform.LocalWindowInfo.current.containerSize.height
    val top = WindowInsets.statusBars.getTop(density)
    return with(density) { (window - top).toDp() } - 56.dp
}
