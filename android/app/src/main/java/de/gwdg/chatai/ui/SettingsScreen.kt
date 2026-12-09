package de.gwdg.chatai.ui

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.BuildConfig
import de.gwdg.chatai.ChatViewModel
import de.gwdg.chatai.R
import de.gwdg.chatai.UiState
import de.gwdg.chatai.data.Limit
import de.gwdg.chatai.data.ThemeMode
import de.gwdg.chatai.ui.theme.LocalWeb
import java.text.NumberFormat
import java.time.LocalDate

@Composable
fun SettingsScreen(state: UiState, vm: ChatViewModel, onBack: () -> Unit, onNotice: (String) -> Unit) {
    val web = LocalWeb.current
    val context = LocalContext.current
    val haptics = rememberHaptics()
    var confirmClear by remember { mutableStateOf(false) }
    var confirmSignOut by remember { mutableStateOf(false) }

    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        uri ?: return@rememberLauncherForActivityResult
        runCatching {
            context.contentResolver.openOutputStream(uri)?.use { it.write(vm.exportJson().toByteArray()) }
        }.onSuccess { onNotice(context.getString(R.string.exported)) }.onFailure { onNotice(it.message ?: "") }
    }
    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri ?: return@rememberLauncherForActivityResult
        val text = runCatching { context.contentResolver.openInputStream(uri)?.use { it.readBytes().toString(Charsets.UTF_8) } }.getOrNull()
        val n = text?.let { vm.importJson(it) } ?: -1
        onNotice(if (n < 0) context.getString(R.string.import_failed) else context.getString(R.string.imported, n))
    }

    Column(Modifier.fillMaxSize().background(web.base100).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            RoundButton(Icons.AutoMirrored.Rounded.ArrowBack, stringResource(R.string.action_back), onBack)
            Spacer(Modifier.width(14.dp))
            Text(stringResource(R.string.action_settings), fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
        }
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).navigationBarsPadding()) {
            // Account
            SectionLabel(stringResource(R.string.settings_account))
            Card {
                Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(44.dp).clip(CircleShape).background(web.secondary), contentAlignment = Alignment.Center) {
                        Text(state.user?.initials ?: "AI", color = Color.White, fontWeight = FontWeight.SemiBold)
                    }
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text(state.user?.name ?: stringResource(R.string.settings_connection), fontSize = 16.sp, fontWeight = FontWeight.Medium)
                        listOfNotNull(state.user?.email, state.user?.organization).takeIf { it.isNotEmpty() }?.let {
                            Text(it.joinToString(" · "), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
                        }
                        Text(state.connection?.describe().orEmpty(), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.5f))
                    }
                }
                HorizontalDivider(color = web.base300.copy(alpha = 0.6f))
                ActionRow(Icons.AutoMirrored.Rounded.Logout, stringResource(R.string.web_user_settings_logout), danger = true) { confirmSignOut = true }
            }

            // Usage (web: Settings → Usage)
            SectionLabel(stringResource(R.string.web_user_settings_usage_title))
            Card {
                val limits = state.user?.limits.orEmpty()
                if (limits.isEmpty()) {
                    Text(stringResource(R.string.usage_none), fontSize = 14.sp, color = web.baseContent.copy(alpha = 0.6f), modifier = Modifier.padding(16.dp))
                } else {
                    Column(Modifier.padding(16.dp)) {
                        Text(stringResource(R.string.web_user_settings_usage_monthly) + " · " + LocalDate.now().month.getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.getDefault()),
                            fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
                        val labels = mapOf(
                            "all" to stringResource(R.string.usage_all),
                            "external" to stringResource(R.string.web_user_settings_usage_scopes_external),
                            "internal" to stringResource(R.string.web_user_settings_usage_scopes_internal),
                        )
                        limits.forEach { (scope, pair) ->
                            Text(labels[scope] ?: scope, fontSize = 15.sp, fontWeight = FontWeight.Medium, modifier = Modifier.padding(top = 14.dp, bottom = 4.dp))
                            pair.first?.let { UsageBar(stringResource(R.string.web_user_settings_usage_personal), it) }
                            pair.second?.let { UsageBar(stringResource(R.string.web_user_settings_usage_organization), it) }
                        }
                    }
                }
            }

            // Appearance
            SectionLabel(stringResource(R.string.settings_appearance))
            val modes = listOf(ThemeMode.SYSTEM to R.string.theme_system, ThemeMode.LIGHT to R.string.web_theme_light, ThemeMode.DARK to R.string.web_theme_dark)
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                modes.forEachIndexed { i, (mode, label) ->
                    SegmentedButton(
                        selected = state.prefs.theme == mode, onClick = { haptics.tick(); vm.setTheme(mode) },
                        shape = SegmentedButtonDefaults.itemShape(i, modes.size), label = { Text(stringResource(label)) },
                    )
                }
            }

            Spacer(Modifier.height(10.dp))
            Card {
                SwitchRow(
                    null, stringResource(R.string.settings_pure_black), state.prefs.pureBlack,
                    { on -> vm.updatePrefs { it.copy(pureBlack = on) } }, hint = stringResource(R.string.settings_pure_black_hint),
                )
                HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                SwitchRow(
                    null, stringResource(R.string.settings_haptics), state.prefs.haptics,
                    { on -> vm.updatePrefs { it.copy(haptics = on) } }, hint = stringResource(R.string.settings_haptics_hint),
                )
            }

            // Chat
            SectionLabel(stringResource(R.string.settings_chat))
            Card {
                SwitchRow(null, stringResource(R.string.settings_titles), state.prefs.generateTitles, { on -> vm.updatePrefs { it.copy(generateTitles = on) } }, hint = stringResource(R.string.settings_titles_hint))
                HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                SwitchRow(null, stringResource(R.string.settings_enter), state.prefs.sendWithEnter, { on -> vm.updatePrefs { it.copy(sendWithEnter = on) } }, hint = stringResource(R.string.settings_enter_hint))
            }

            // Data
            SectionLabel(stringResource(R.string.settings_data))
            Card {
                ActionRow(Icons.Rounded.Download, stringResource(R.string.settings_export), stringResource(R.string.settings_export_hint)) {
                    exporter.launch("chat-ai-export-${LocalDate.now()}.json")
                }
                HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                ActionRow(Icons.Rounded.Upload, stringResource(R.string.settings_import), stringResource(R.string.settings_import_hint)) {
                    importer.launch(arrayOf("application/json", "text/plain", "*/*"))
                }
                HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                ActionRow(Icons.Rounded.DeleteForever, stringResource(R.string.settings_clear), danger = true) { confirmClear = true }
            }

            SectionLabel(stringResource(R.string.settings_about))
            Text(
                stringResource(R.string.settings_version, BuildConfig.VERSION_NAME, webVersion(context)),
                fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.55f), modifier = Modifier.padding(start = 4.dp),
            )
            Spacer(Modifier.height(32.dp))
        }
    }

    if (confirmClear) AlertDialog(
        onDismissRequest = { confirmClear = false },
        text = { Text(stringResource(R.string.settings_clear_confirm)) },
        confirmButton = { TextButton(onClick = { vm.clearChats(); confirmClear = false }) { Text(stringResource(R.string.web_common_delete), color = web.error) } },
        dismissButton = { TextButton(onClick = { confirmClear = false }) { Text(stringResource(R.string.web_common_cancel)) } },
    )
    if (confirmSignOut) AlertDialog(
        onDismissRequest = { confirmSignOut = false },
        text = { Text(stringResource(R.string.settings_sign_out_confirm)) },
        confirmButton = { TextButton(onClick = { confirmSignOut = false; vm.signOut(); onBack() }) { Text(stringResource(R.string.web_user_settings_logout), color = web.error) } },
        dismissButton = { TextButton(onClick = { confirmSignOut = false }) { Text(stringResource(R.string.web_common_cancel)) } },
    )
}

private fun webVersion(context: android.content.Context): String = runCatching {
    val text = context.assets.open("web-sync.json").bufferedReader().use { it.readText() }
    Regex("\"webVersion\"\\s*:\\s*\"([^\"]+)\"").find(text)?.groupValues?.get(1)
}.getOrNull() ?: "?"

@Composable
private fun UsageBar(label: String, limit: Limit) {
    val web = LocalWeb.current
    val fmt = NumberFormat.getNumberInstance().apply { minimumFractionDigits = 0; maximumFractionDigits = 2 }
    Column(Modifier.padding(vertical = 4.dp)) {
        Row {
            Text(label, fontSize = 13.sp, modifier = Modifier.weight(1f), color = web.baseContent.copy(alpha = 0.75f))
            Text(stringResource(R.string.usage_of, fmt.format(limit.usage), fmt.format(limit.limit)), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
        }
        LinearProgressIndicator(
            progress = { limit.fraction },
            modifier = Modifier.fillMaxWidth().padding(top = 5.dp).height(6.dp).clip(RoundedCornerShape(3.dp)),
            color = if (limit.fraction > 0.9f) web.error else if (limit.fraction > 0.7f) web.warning else web.accent,
            trackColor = web.base300,
            strokeCap = StrokeCap.Round,
            drawStopIndicator = {},
        )
    }
}

@Composable
fun ActionRow(icon: ImageVector, label: String, hint: String? = null, danger: Boolean = false, onClick: () -> Unit) {
    val web = LocalWeb.current
    val ink = if (danger) web.error else web.baseContent
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, Modifier.size(20.dp), tint = ink.copy(alpha = if (danger) 1f else 0.7f))
        Spacer(Modifier.width(12.dp))
        Column {
            Text(label, fontSize = 15.sp, color = ink)
            if (hint != null) Text(hint, fontSize = 12.sp, lineHeight = 16.sp, color = web.baseContent.copy(alpha = 0.55f))
        }
    }
}
