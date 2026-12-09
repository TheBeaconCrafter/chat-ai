package de.gwdg.chatai.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.DriveFileMove
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.focus.focusRequester
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.ChatViewModel
import de.gwdg.chatai.R
import de.gwdg.chatai.UiState
import de.gwdg.chatai.data.Conversation
import de.gwdg.chatai.data.Folder
import de.gwdg.chatai.data.TopicColors
import de.gwdg.chatai.ui.theme.LocalWeb
import java.util.Calendar

/** Date buckets like the web's `groupConversationsByDate` (modified time). */
private fun bucketOf(time: Long, now: Long = System.currentTimeMillis()): Int {
    val start = Calendar.getInstance().apply {
        timeInMillis = now; set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis
    val day = 86_400_000L
    return when {
        time >= start -> 0
        time >= start - day -> 1
        time >= start - 7 * day -> 2
        time >= start - 30 * day -> 3
        else -> 4
    }
}

/**
 * The chat list, laid out like the web sidebar (§4.15): New chat, Personas, Workspaces,
 * Pinned, Topics, then unsorted chats in date buckets. Long-press opens a row's menu.
 */
@Composable
fun ChatDrawer(
    state: UiState,
    currentId: String,
    vm: ChatViewModel,
    onNewChat: (folderId: String?, workspaceId: String?) -> Unit,
    onOpen: (String) -> Unit,
    onPersonas: () -> Unit,
    onOpenWorkspace: (String) -> Unit,
    onSettings: () -> Unit,
) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    var query by remember { mutableStateOf("") }
    var searching by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<Conversation?>(null) }
    var deleting by remember { mutableStateOf<Conversation?>(null) }
    var moving by remember { mutableStateOf<Conversation?>(null) }
    var editingTopic by remember { mutableStateOf<Folder?>(null) }
    var creatingTopic by remember { mutableStateOf(false) }
    var deletingTopic by remember { mutableStateOf<Folder?>(null) }
    var creatingWorkspace by remember { mutableStateOf(false) }
    var collapsed by rememberSaveable { mutableStateOf(setOf<String>()) }
    fun toggle(id: String) { haptics.tick(); collapsed = if (id in collapsed) collapsed - id else collapsed + id }
    val untitled = stringResource(R.string.web_conversation_untitled)

    val row: @Composable (Conversation, Boolean) -> Unit = { c, pinned ->
        ChatRow(
            c, c.id == currentId, untitled, pinned, onOpen,
            onRename = { renaming = c }, onTogglePin = { vm.togglePin(it) }, onMove = { moving = c }, onDelete = { deleting = c },
        )
    }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            // Search pill (ChatGPT-Android style) with the settings button beside it.
            Row(Modifier.padding(start = 14.dp, end = 10.dp, top = 10.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Row(
                    Modifier.weight(1f).clip(RoundedCornerShape(22.dp)).background(web.base300.copy(alpha = 0.55f))
                        .clickable { searching = true }.padding(horizontal = 14.dp, vertical = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.Search, null, Modifier.size(19.dp), tint = web.baseContent.copy(alpha = 0.55f))
                    Spacer(Modifier.width(10.dp))
                    if (searching) {
                        BasicTextField(
                            query, { query = it }, singleLine = true,
                            textStyle = TextStyle(fontSize = 15.sp, color = web.baseContent), cursorBrush = SolidColor(web.accent),
                            modifier = Modifier.weight(1f),
                        )
                        Icon(Icons.Rounded.Close, null, Modifier.size(18.dp).clickable { query = ""; searching = false }, tint = web.baseContent.copy(alpha = 0.55f))
                    } else {
                        Text(stringResource(R.string.search_chats), fontSize = 15.sp, color = web.baseContent.copy(alpha = 0.55f))
                    }
                }
                IconButton(onClick = { haptics.click(); onSettings() }) { Icon(Icons.Rounded.Settings, stringResource(R.string.action_settings), tint = web.baseContent.copy(alpha = 0.75f)) }
            }

            val q = query.trim().lowercase()
            val visible = state.conversations.filter { q.isEmpty() || it.title.lowercase().contains(q) || it.messages.any { m -> m.text.lowercase().contains(q) } }
            val bucketNames = listOf(
                stringResource(R.string.web_folders_dateBuckets_today),
                stringResource(R.string.web_folders_dateBuckets_yesterday),
                stringResource(R.string.previous_7_days),
                stringResource(R.string.previous_30_days),
                stringResource(R.string.web_folders_dateBuckets_older),
            )
            fun LazyListScope.buckets(list: List<Conversation>, prefix: String) {
                list.groupBy { bucketOf(it.lastModified) }.toSortedMap().forEach { (bucket, group) ->
                    item(key = "$prefix-h$bucket") { SectionLabel(bucketNames[bucket], Modifier.padding(start = 8.dp)) }
                    items(group, key = { "$prefix-${it.id}" }) { c -> row(c, false) }
                }
            }

            LazyColumn(Modifier.weight(1f).padding(horizontal = 8.dp)) {
                if (q.isNotEmpty()) {
                    if (visible.isEmpty()) item { EmptyText(stringResource(R.string.no_results)) }
                    buckets(visible, "s")
                    item { Spacer(Modifier.height(96.dp)) }
                    return@LazyColumn
                }
                item { BigRow(AppIcons.NewChat, stringResource(R.string.action_new_chat)) { haptics.click(); onNewChat(null, null) } }
                item { BigRow(AppIcons.Persona, stringResource(R.string.personas)) { haptics.click(); onPersonas() } }

                // ---- Workspaces ----
                item(key = "ws-h") {
                    SectionHeader(stringResource(R.string.workspaces), "ws" in collapsed, { toggle("ws") }) {
                        IconButton(onClick = { haptics.click(); creatingWorkspace = true }, Modifier.size(32.dp)) {
                            Icon(Icons.Rounded.Add, stringResource(R.string.workspace_new), Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.6f))
                        }
                    }
                }
                if ("ws" !in collapsed) {
                    if (state.workspaces.isEmpty()) item(key = "ws-empty") {
                        SmallRow(Icons.Rounded.Add, stringResource(R.string.workspace_new)) { creatingWorkspace = true }
                    }
                    state.workspaces.forEach { w ->
                        val chats = state.conversations.filter { w.id in it.workspaceIds }
                        val key = "w:" + w.id
                        item(key = key) {
                            GroupRow(
                                leading = { Icon(AppIcons.Workspace, null, Modifier.size(18.dp), tint = Color(TopicColors.of(w.id, w.color))) },
                                label = w.name, count = chats.size, expanded = key !in collapsed,
                                onClick = { haptics.click(); onOpenWorkspace(w.id) }, onToggle = { toggle(key) },
                                onAdd = { haptics.click(); onNewChat(null, w.id) },
                            )
                        }
                        if (key !in collapsed) items(chats, key = { "w${w.id}-${it.id}" }) { c ->
                            Box(Modifier.padding(start = 14.dp)) { row(c, false) }
                        }
                    }
                }

                // ---- Pinned ----
                val pinned = visible.filter { it.pinned }
                if (pinned.isNotEmpty()) {
                    item(key = "pin-h") { SectionHeader(stringResource(R.string.web_folders_pinned), "pin" in collapsed, { toggle("pin") }) }
                    if ("pin" !in collapsed) items(pinned, key = { "p" + it.id }) { c -> row(c, true) }
                }

                // ---- Topics ----
                item(key = "t-h") {
                    SectionHeader(stringResource(R.string.topics), "topics" in collapsed, { toggle("topics") }) {
                        IconButton(onClick = { haptics.click(); creatingTopic = true }, Modifier.size(32.dp)) {
                            Icon(Icons.Rounded.Add, stringResource(R.string.topic_new), Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.6f))
                        }
                    }
                }
                if ("topics" !in collapsed) {
                    state.folders.forEach { f ->
                        val chats = visible.filter { it.folderId == f.id && !it.pinned }
                        val key = "t:" + f.id
                        item(key = key) {
                            TopicRow(
                                f, chats.size, expanded = key !in collapsed, onToggle = { toggle(key) },
                                onAdd = { haptics.click(); onNewChat(f.id, null) },
                                onEdit = { editingTopic = f }, onDelete = { deletingTopic = f },
                            )
                        }
                        if (key !in collapsed) items(chats, key = { "t${f.id}-${it.id}" }) { c ->
                            Box(Modifier.padding(start = 14.dp)) { row(c, false) }
                        }
                    }
                    if (state.folders.isEmpty()) item(key = "t-empty") {
                        SmallRow(Icons.Rounded.Add, stringResource(R.string.topic_new)) { creatingTopic = true }
                    }
                }

                // ---- Chats (no topic) ----
                val known = state.folders.map { it.id }.toSet()
                val unsorted = visible.filter { !it.pinned && (it.folderId == null || it.folderId !in known) }
                item(key = "c-h") { SectionHeader(stringResource(R.string.chats), "chats" in collapsed, { toggle("chats") }) }
                if ("chats" !in collapsed) {
                    if (state.conversations.isEmpty()) item { EmptyText(stringResource(R.string.no_chats)) }
                    buckets(unsorted, "c")
                }
                item { Spacer(Modifier.height(96.dp)) }
            }

            // User card, like the web sidebar's SidebarUserCard.
            val user = state.user
            Row(
                Modifier.fillMaxWidth().clickable(onClick = onSettings).padding(horizontal = 18.dp, vertical = 12.dp).navigationBarsPadding(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(34.dp).clip(CircleShape).background(web.secondary), contentAlignment = Alignment.Center) {
                    Text(user?.initials ?: "AI", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(user?.name ?: stringResource(R.string.app_name), fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(user?.organization ?: state.connection?.describe().orEmpty(), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.55f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
        ExtendedFloatingActionButton(
            onClick = { haptics.click(); onNewChat(null, null) },
            icon = { Icon(AppIcons.NewChat, null, Modifier.size(22.dp)) },
            text = { Text(stringResource(R.string.action_new), fontWeight = FontWeight.SemiBold) },
            containerColor = web.accent,
            contentColor = web.accentContent,
            shape = RoundedCornerShape(28.dp),
            modifier = Modifier.align(Alignment.BottomEnd).navigationBarsPadding().padding(end = 16.dp, bottom = 72.dp),
        )
    }

    renaming?.let { c ->
        TextDialog(stringResource(R.string.rename_chat), c.title, onDismiss = { renaming = null }) { vm.rename(c.id, it); renaming = null }
    }
    deleting?.let { c ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text(stringResource(R.string.delete_chat_title)) },
            text = { Text(stringResource(R.string.delete_chat_body, c.title.ifBlank { untitled })) },
            confirmButton = { TextButton(onClick = { haptics.confirm(); vm.delete(c.id); deleting = null }) { Text(stringResource(R.string.web_common_delete), color = web.error) } },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text(stringResource(R.string.web_common_cancel)) } },
        )
    }
    moving?.let { c ->
        MoveToTopicDialog(
            folders = state.folders, current = c.folderId,
            onPick = { haptics.confirm(); vm.moveToFolder(c.id, it); moving = null },
            onNew = { moving = null; creatingTopic = true },
            onDismiss = { moving = null },
        )
    }
    if (creatingTopic) TopicDialog(null, onDismiss = { creatingTopic = false }) { name, color -> vm.createFolder(name, color); creatingTopic = false }
    editingTopic?.let { f ->
        TopicDialog(f, onDismiss = { editingTopic = null }) { name, color -> vm.updateFolder(f.id) { it.copy(name = name.trim().ifEmpty { it.name }, color = color) }; editingTopic = null }
    }
    deletingTopic?.let { f ->
        AlertDialog(
            onDismissRequest = { deletingTopic = null },
            title = { Text(stringResource(R.string.topic_delete_title)) },
            text = { Text(stringResource(R.string.topic_delete_body, f.name)) },
            confirmButton = { TextButton(onClick = { vm.deleteFolder(f.id); deletingTopic = null }) { Text(stringResource(R.string.web_common_delete), color = web.error) } },
            dismissButton = { TextButton(onClick = { deletingTopic = null }) { Text(stringResource(R.string.web_common_cancel)) } },
        )
    }
    if (creatingWorkspace) {
        TextDialog(stringResource(R.string.workspace_new), "", onDismiss = { creatingWorkspace = false }) { name ->
            creatingWorkspace = false
            val w = vm.createWorkspace(name)
            onOpenWorkspace(w.id)
        }
    }
}

@Composable
private fun EmptyText(text: String) {
    Text(text, Modifier.padding(16.dp), color = LocalWeb.current.baseContent.copy(alpha = 0.5f), fontSize = 14.sp)
}

@Composable
private fun BigRow(icon: ImageVector, label: String, onClick: () -> Unit) {
    val web = LocalWeb.current
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, Modifier.size(24.dp), tint = web.baseContent)
        Spacer(Modifier.width(16.dp))
        Text(label, fontSize = 17.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun SmallRow(icon: ImageVector, label: String, onClick: () -> Unit) {
    val web = LocalWeb.current
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.6f))
        Spacer(Modifier.width(12.dp))
        Text(label, fontSize = 15.sp, color = web.baseContent.copy(alpha = 0.7f))
    }
}

/** The web's quiet section header: label, trailing chevron, optional actions. */
@Composable
private fun SectionHeader(label: String, collapsed: Boolean, onToggle: () -> Unit, actions: @Composable () -> Unit = {}) {
    val web = LocalWeb.current
    val angle by animateFloatAsState(if (collapsed) -90f else 0f, label = "chevron")
    Row(
        Modifier.fillMaxWidth().padding(top = 12.dp).clip(RoundedCornerShape(10.dp)).clickable(onClick = onToggle).padding(start = 8.dp, end = 4.dp).height(34.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.Medium, color = web.baseContent.copy(alpha = 0.5f))
        Icon(Icons.Rounded.ExpandMore, null, Modifier.size(16.dp).rotate(angle), tint = web.baseContent.copy(alpha = 0.4f))
        Spacer(Modifier.weight(1f))
        actions()
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun GroupRow(
    leading: @Composable () -> Unit,
    label: String,
    count: Int,
    expanded: Boolean,
    onClick: () -> Unit,
    onToggle: () -> Unit,
    onAdd: () -> Unit,
    onLongClick: (() -> Unit)? = null,
) {
    val web = LocalWeb.current
    val angle by animateFloatAsState(if (expanded) 0f else -90f, label = "chevron")
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
            .combinedClickable(onClick = onClick, onLongClick = onLongClick, onDoubleClick = onToggle)
            .padding(start = 12.dp, end = 2.dp, top = 2.dp, bottom = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        leading()
        Spacer(Modifier.width(12.dp))
        Text(label, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
        if (count > 0) Text(count.toString(), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.45f), modifier = Modifier.padding(horizontal = 4.dp))
        IconButton(onClick = onAdd, Modifier.size(36.dp)) { Icon(Icons.Rounded.Add, stringResource(R.string.action_new_chat), Modifier.size(18.dp), tint = web.baseContent.copy(alpha = 0.55f)) }
        IconButton(onClick = onToggle, Modifier.size(36.dp)) { Icon(Icons.Rounded.ExpandMore, null, Modifier.size(18.dp).rotate(angle), tint = web.baseContent.copy(alpha = 0.55f)) }
    }
}

@Composable
private fun TopicRow(f: Folder, count: Int, expanded: Boolean, onToggle: () -> Unit, onAdd: () -> Unit, onEdit: () -> Unit, onDelete: () -> Unit) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    var menu by remember { mutableStateOf(false) }
    Box {
        GroupRow(
            leading = { Box(Modifier.size(18.dp), contentAlignment = Alignment.Center) { TopicDot(f, 10.dp) } },
            label = f.name, count = count, expanded = expanded,
            onClick = onToggle, onToggle = onToggle, onAdd = onAdd,
            onLongClick = { haptics.longPress(); menu = true },
        )
        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
            DropdownMenuItem(text = { Text(stringResource(R.string.web_common_edit)) }, leadingIcon = { Icon(Icons.Rounded.Edit, null) }, onClick = { menu = false; onEdit() })
            DropdownMenuItem(
                text = { Text(stringResource(R.string.web_common_delete), color = web.error) },
                leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = web.error) },
                onClick = { menu = false; onDelete() },
            )
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ChatRow(
    c: Conversation,
    active: Boolean,
    untitled: String,
    pinned: Boolean,
    onOpen: (String) -> Unit,
    onRename: () -> Unit,
    onTogglePin: (String) -> Unit,
    onMove: () -> Unit,
    onDelete: () -> Unit,
) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    var menu by remember { mutableStateOf(false) }
    Box {
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(if (active) web.base300.copy(alpha = 0.6f) else Color.Transparent)
                .combinedClickable(onClick = { onOpen(c.id) }, onLongClick = { haptics.longPress(); menu = true })
                .padding(horizontal = 12.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (pinned) { Icon(Icons.Rounded.PushPin, null, Modifier.size(14.dp), tint = web.baseContent.copy(alpha = 0.5f)); Spacer(Modifier.width(8.dp)) }
            if (c.persona != null) { Icon(AppIcons.Persona, null, Modifier.size(15.dp), tint = web.baseContent.copy(alpha = 0.5f)); Spacer(Modifier.width(8.dp)) }
            Text(
                c.title.ifBlank { c.messages.firstOrNull { it.role == "user" }?.text?.take(60) ?: untitled },
                fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                color = web.baseContent.copy(alpha = if (active) 1f else 0.88f),
            )
        }
        DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
            DropdownMenuItem(text = { Text(stringResource(R.string.web_common_rename)) }, leadingIcon = { Icon(Icons.Rounded.Edit, null) }, onClick = { menu = false; onRename() })
            DropdownMenuItem(
                text = { Text(stringResource(if (c.pinned) R.string.action_unpin else R.string.action_pin)) },
                leadingIcon = { Icon(Icons.Rounded.PushPin, null) },
                onClick = { menu = false; haptics.click(); onTogglePin(c.id) },
            )
            DropdownMenuItem(
                text = { Text(stringResource(R.string.move_to_topic)) },
                leadingIcon = { Icon(Icons.AutoMirrored.Rounded.DriveFileMove, null) },
                onClick = { menu = false; onMove() },
            )
            DropdownMenuItem(
                text = { Text(stringResource(R.string.web_common_delete), color = web.error) },
                leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = web.error) },
                onClick = { menu = false; onDelete() },
            )
        }
    }
}

@Composable
fun TextDialog(title: String, initial: String, onDismiss: () -> Unit, onConfirm: (String) -> Unit) {
    var text by remember { mutableStateOf(initial) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { OutlinedTextField(text, { text = it }, singleLine = true, shape = RoundedCornerShape(12.dp), modifier = Modifier.autoFocus()) },
        confirmButton = { TextButton(onClick = { if (text.isNotBlank()) onConfirm(text) }, enabled = text.isNotBlank()) { Text(stringResource(R.string.web_common_save)) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.web_common_cancel)) } },
    )
}

/** Name plus the eight web topic colours. */
@Composable
private fun TopicDialog(topic: Folder?, onDismiss: () -> Unit, onConfirm: (String, String?) -> Unit) {
    val web = LocalWeb.current
    var name by remember { mutableStateOf(topic?.name.orEmpty()) }
    var color by remember { mutableStateOf(topic?.color) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(if (topic == null) R.string.topic_new else R.string.topic_edit)) },
        text = {
            Column {
                OutlinedTextField(name, { name = it }, singleLine = true, shape = RoundedCornerShape(12.dp), placeholder = { Text(stringResource(R.string.topic_name)) }, modifier = Modifier.autoFocus())
                FlowRow(Modifier.padding(top = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    TopicColors.all.forEach { (id, hex) ->
                        val selected = color == id || (color == null && topic != null && TopicColors.of(topic.id, null) == hex)
                        Box(
                            Modifier.size(32.dp).clip(CircleShape).background(Color(hex)).clickable { color = id },
                            contentAlignment = Alignment.Center,
                        ) { if (selected) Icon(Icons.Rounded.Check, null, Modifier.size(18.dp), tint = Color.White) }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = { onConfirm(name, color) }, enabled = name.isNotBlank()) { Text(stringResource(R.string.web_common_save)) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.web_common_cancel), color = web.baseContent) } },
    )
}

@Composable
private fun MoveToTopicDialog(folders: List<Folder>, current: String?, onPick: (String?) -> Unit, onNew: () -> Unit, onDismiss: () -> Unit) {
    val web = LocalWeb.current
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.move_to_topic)) },
        text = {
            Column {
                val rows = listOf<Folder?>(null) + folders
                rows.forEachIndexed { i, f ->
                    if (i > 0) HorizontalDivider(color = web.base300.copy(alpha = 0.5f))
                    Row(
                        Modifier.fillMaxWidth().clickable { onPick(f?.id) }.padding(vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (f != null) TopicDot(f, 12.dp) else Box(Modifier.size(12.dp))
                        Spacer(Modifier.width(12.dp))
                        Text(f?.name ?: stringResource(R.string.topic_none), fontSize = 15.sp, modifier = Modifier.weight(1f))
                        if (f?.id == current) Icon(Icons.Rounded.Check, null, Modifier.size(18.dp), tint = web.accent)
                    }
                }
                AnimatedVisibility(true) {
                    TextButton(onClick = onNew, modifier = Modifier.padding(top = 4.dp)) { Text(stringResource(R.string.topic_new)) }
                }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(R.string.web_common_cancel)) } },
    )
}

/** Focuses a dialog's text field when it opens, so the keyboard comes up at once. */
@Composable
private fun Modifier.autoFocus(): Modifier {
    val requester = remember { androidx.compose.ui.focus.FocusRequester() }
    LaunchedEffect(Unit) { runCatching { requester.requestFocus() } }
    return this.focusRequester(requester)
}
