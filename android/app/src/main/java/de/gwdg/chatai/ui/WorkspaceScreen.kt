package de.gwdg.chatai.ui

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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.InsertDriveFile
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.LinkOff
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.ChatViewModel
import de.gwdg.chatai.R
import de.gwdg.chatai.UiState
import de.gwdg.chatai.data.TopicColors
import de.gwdg.chatai.data.WorkspaceContext
import de.gwdg.chatai.data.WorkspaceFile
import de.gwdg.chatai.ui.theme.LocalWeb
import java.text.DateFormat
import java.util.Date

/**
 * A workspace on the phone: its files and the chats attached to it. Attached chats read
 * the text files as context (the web's workspace page, without the browser agent's tools).
 */
@Composable
fun WorkspaceScreen(state: UiState, vm: ChatViewModel, workspaceId: String, onBack: () -> Unit, onOpenChat: () -> Unit) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    val workspace = state.workspaces.firstOrNull { it.id == workspaceId }
    if (workspace == null) { onBack(); return }
    var menu by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    var preview by remember { mutableStateOf<WorkspaceFile?>(null) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isNotEmpty()) vm.addWorkspaceFiles(workspace.id, uris)
    }
    val chats = state.conversations.filter { workspace.id in it.workspaceIds }
    val untitled = stringResource(R.string.web_conversation_untitled)

    Column(Modifier.fillMaxSize().background(web.base100).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            RoundButton(Icons.AutoMirrored.Rounded.ArrowBack, stringResource(R.string.action_back), onBack)
            Spacer(Modifier.width(14.dp))
            Icon(AppIcons.Workspace, null, Modifier.size(22.dp), tint = Color(TopicColors.of(workspace.id, workspace.color)))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(workspace.name, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(
                    stringResource(R.string.workspace_created, DateFormat.getDateInstance(DateFormat.MEDIUM).format(Date(workspace.createdAt))),
                    fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.5f),
                )
            }
            Box {
                IconButton(onClick = { haptics.click(); menu = true }) { Icon(Icons.Rounded.MoreVert, null) }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(text = { Text(stringResource(R.string.web_common_rename)) }, leadingIcon = { Icon(Icons.Rounded.Edit, null) }, onClick = { menu = false; renaming = true })
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.web_common_delete), color = web.error) },
                        leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = web.error) },
                        onClick = { menu = false; deleting = true },
                    )
                }
            }
        }
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).navigationBarsPadding()) {
            Text(stringResource(R.string.workspace_hint), fontSize = 13.sp, lineHeight = 18.sp, color = web.baseContent.copy(alpha = 0.6f), modifier = Modifier.padding(start = 4.dp, top = 4.dp))

            SectionLabel(stringResource(R.string.workspace_files))
            Card {
                workspace.files.forEach { f ->
                    Row(
                        Modifier.fillMaxWidth().clickable { preview = f }.padding(start = 14.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val isImage = f.mime.startsWith("image/")
                        Icon(if (isImage) Icons.Rounded.Image else Icons.AutoMirrored.Rounded.InsertDriveFile, null, Modifier.size(20.dp), tint = web.accent)
                        Column(Modifier.padding(start = 12.dp).weight(1f)) {
                            Text(f.name, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            val readable = WorkspaceContext.isText(f.mime, f.name)
                            Text(
                                formatSize(f.size) + if (readable) "" else " · " + stringResource(R.string.workspace_file_not_text),
                                fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.55f),
                            )
                        }
                        IconButton(onClick = { haptics.click(); vm.removeWorkspaceFile(workspace.id, f.id) }) {
                            Icon(Icons.Rounded.Delete, stringResource(R.string.web_common_delete), Modifier.size(20.dp), tint = web.baseContent.copy(alpha = 0.5f))
                        }
                    }
                    HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                }
                ActionRow(Icons.Rounded.UploadFile, stringResource(R.string.workspace_add_files)) { picker.launch(arrayOf("*/*")) }
            }

            SectionLabel(stringResource(R.string.chats))
            Card {
                chats.forEach { c ->
                    Row(
                        Modifier.fillMaxWidth().clickable { vm.open(c.id); onOpenChat() }.padding(start = 14.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(c.title.ifBlank { untitled }, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        IconButton(onClick = { haptics.click(); vm.detachChat(workspace.id, c.id) }) {
                            Icon(Icons.Rounded.LinkOff, stringResource(R.string.workspace_detach), Modifier.size(20.dp), tint = web.baseContent.copy(alpha = 0.5f))
                        }
                    }
                    HorizontalDivider(color = web.base300.copy(alpha = 0.6f), modifier = Modifier.padding(horizontal = 14.dp))
                }
                ActionRow(Icons.Rounded.Add, stringResource(R.string.workspace_new_chat)) { vm.newChat(workspaceId = workspace.id); onOpenChat() }
            }
            Spacer(Modifier.height(32.dp))
        }
    }

    if (renaming) TextDialog(stringResource(R.string.web_common_rename), workspace.name, onDismiss = { renaming = false }) { name ->
        vm.updateWorkspace(workspace.id) { it.copy(name = name.trim()) }; renaming = false
    }
    if (deleting) AlertDialog(
        onDismissRequest = { deleting = false },
        title = { Text(stringResource(R.string.workspace_delete_title)) },
        text = { Text(stringResource(R.string.workspace_delete_body, workspace.name)) },
        confirmButton = { TextButton(onClick = { deleting = false; vm.deleteWorkspace(workspace.id); onBack() }) { Text(stringResource(R.string.web_common_delete), color = web.error) } },
        dismissButton = { TextButton(onClick = { deleting = false }) { Text(stringResource(R.string.web_common_cancel)) } },
    )
    preview?.let { f ->
        val text = remember(f.id) { if (WorkspaceContext.isText(f.mime, f.name)) vm.readWorkspaceText(f.id) else null }
        AlertDialog(
            onDismissRequest = { preview = null },
            title = { Text(f.name, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            text = {
                Column(Modifier.heightIn(max = 460.dp).verticalScroll(rememberScrollState())) {
                    if (text == null) Text(stringResource(R.string.workspace_file_not_text), color = web.baseContent.copy(alpha = 0.6f))
                    else if (f.name.endsWith(".md", true)) MarkdownText(text.take(60_000))
                    else Text(text.take(60_000), fontFamily = FontFamily.Monospace, fontSize = 12.sp, lineHeight = 17.sp)
                }
            },
            confirmButton = { TextButton(onClick = { preview = null }) { Text(stringResource(R.string.close)) } },
        )
    }
}

private fun formatSize(bytes: Long): String = when {
    bytes < 1024 -> "$bytes B"
    bytes < 1024 * 1024 -> String.format(java.util.Locale.getDefault(), "%.1f KB", bytes / 1024.0)
    else -> String.format(java.util.Locale.getDefault(), "%.1f MB", bytes / 1048576.0)
}
