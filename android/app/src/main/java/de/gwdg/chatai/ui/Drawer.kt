package de.gwdg.chatai.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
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
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.R
import de.gwdg.chatai.data.Conversation
import de.gwdg.chatai.data.UserInfo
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

@Composable
fun ChatDrawer(
    conversations: List<Conversation>,
    currentId: String,
    user: UserInfo?,
    connectionLabel: String?,
    onNewChat: () -> Unit,
    onOpen: (String) -> Unit,
    onRename: (String, String) -> Unit,
    onTogglePin: (String) -> Unit,
    onDelete: (String) -> Unit,
    onSettings: () -> Unit,
) {
    val web = LocalWeb.current
    var query by remember { mutableStateOf("") }
    var searching by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<Conversation?>(null) }
    var deleting by remember { mutableStateOf<Conversation?>(null) }
    val untitled = stringResource(R.string.web_conversation_untitled)

    Box(Modifier.fillMaxHeight().width(320.dp).background(web.base200)) {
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
                IconButton(onClick = onSettings) { Icon(Icons.Rounded.Settings, stringResource(R.string.action_settings), tint = web.baseContent.copy(alpha = 0.75f)) }
            }

            BigRow(Icons.Rounded.EditNote, stringResource(R.string.action_new_chat), onNewChat)

            val q = query.trim().lowercase()
            val visible = conversations.filter { q.isEmpty() || it.title.lowercase().contains(q) || it.messages.any { m -> m.text.lowercase().contains(q) } }
            val pinned = visible.filter { it.pinned }
            val rest = visible.filterNot { it.pinned }.groupBy { bucketOf(it.lastModified) }.toSortedMap()
            val bucketNames = listOf(
                stringResource(R.string.web_folders_dateBuckets_today),
                stringResource(R.string.web_folders_dateBuckets_yesterday),
                stringResource(R.string.previous_7_days),
                stringResource(R.string.previous_30_days),
                stringResource(R.string.web_folders_dateBuckets_older),
            )

            LazyColumn(Modifier.weight(1f).padding(horizontal = 8.dp)) {
                if (visible.isEmpty()) item {
                    Text(
                        stringResource(if (q.isEmpty()) R.string.no_chats else R.string.no_results),
                        Modifier.padding(16.dp), color = web.baseContent.copy(alpha = 0.5f), fontSize = 14.sp,
                    )
                }
                if (pinned.isNotEmpty()) {
                    item { SectionLabel(stringResource(R.string.web_folders_pinned), Modifier.padding(start = 8.dp)) }
                    items(pinned, key = { "p" + it.id }) { c ->
                        ChatRow(c, c.id == currentId, untitled, pinned = true, onOpen, { renaming = c }, onTogglePin, { deleting = c })
                    }
                }
                rest.forEach { (bucket, list) ->
                    item(key = "h$bucket") { SectionLabel(bucketNames[bucket], Modifier.padding(start = 8.dp)) }
                    items(list, key = { it.id }) { c ->
                        ChatRow(c, c.id == currentId, untitled, pinned = false, onOpen, { renaming = c }, onTogglePin, { deleting = c })
                    }
                }
                item { Spacer(Modifier.height(96.dp)) }
            }

            // User card, like the web sidebar's SidebarUserCard.
            Row(
                Modifier.fillMaxWidth().clickable(onClick = onSettings).padding(horizontal = 18.dp, vertical = 12.dp).navigationBarsPadding(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(34.dp).clip(CircleShape).background(web.secondary), contentAlignment = Alignment.Center) {
                    Text(user?.initials ?: "AI", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = androidx.compose.ui.graphics.Color.White)
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(user?.name ?: stringResource(R.string.app_name), fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(user?.organization ?: connectionLabel.orEmpty(), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.55f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
        ExtendedFloatingActionButton(
            onClick = onNewChat,
            icon = { Icon(Icons.Rounded.Edit, null) },
            text = { Text(stringResource(R.string.action_new), fontWeight = FontWeight.SemiBold) },
            containerColor = web.accent,
            contentColor = web.accentContent,
            shape = RoundedCornerShape(28.dp),
            modifier = Modifier.align(Alignment.BottomEnd).navigationBarsPadding().padding(end = 16.dp, bottom = 72.dp),
        )
    }

    renaming?.let { c ->
        var title by remember(c.id) { mutableStateOf(c.title) }
        AlertDialog(
            onDismissRequest = { renaming = null },
            title = { Text(stringResource(R.string.rename_chat)) },
            text = { OutlinedTextField(title, { title = it }, singleLine = true, shape = RoundedCornerShape(12.dp)) },
            confirmButton = { TextButton(onClick = { onRename(c.id, title); renaming = null }) { Text(stringResource(R.string.web_common_save)) } },
            dismissButton = { TextButton(onClick = { renaming = null }) { Text(stringResource(R.string.web_common_cancel)) } },
        )
    }
    deleting?.let { c ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text(stringResource(R.string.delete_chat_title)) },
            text = { Text(stringResource(R.string.delete_chat_body, c.title.ifBlank { untitled })) },
            confirmButton = { TextButton(onClick = { onDelete(c.id); deleting = null }) { Text(stringResource(R.string.web_common_delete), color = web.error) } },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text(stringResource(R.string.web_common_cancel)) } },
        )
    }
}

@Composable
private fun BigRow(icon: ImageVector, label: String, onClick: () -> Unit) {
    val web = LocalWeb.current
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp).clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, Modifier.size(24.dp), tint = web.baseContent)
        Spacer(Modifier.width(16.dp))
        Text(label, fontSize = 17.sp, fontWeight = FontWeight.Medium)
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
    onDelete: () -> Unit,
) {
    val web = LocalWeb.current
    var menu by remember { mutableStateOf(false) }
    Box {
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(if (active) web.base300.copy(alpha = 0.6f) else web.base200)
                .combinedClickable(onClick = { onOpen(c.id) }, onLongClick = { menu = true })
                .padding(horizontal = 12.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (pinned) { Icon(Icons.Rounded.PushPin, null, Modifier.size(14.dp), tint = web.baseContent.copy(alpha = 0.5f)); Spacer(Modifier.width(8.dp)) }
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
                onClick = { menu = false; onTogglePin(c.id) },
            )
            DropdownMenuItem(
                text = { Text(stringResource(R.string.web_common_delete), color = web.error) },
                leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = web.error) },
                onClick = { menu = false; onDelete() },
            )
        }
    }
}

