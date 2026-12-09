package de.gwdg.chatai.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.R
import de.gwdg.chatai.data.PersonaEntry
import de.gwdg.chatai.ui.theme.LocalWeb

/** The persona library (web: sidebar "Chat with Persona"), grouped by repository folder. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PersonasSheet(
    personas: List<PersonaEntry>,
    loading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onPick: (PersonaEntry) -> Unit,
    onDismiss: () -> Unit,
) {
    val web = LocalWeb.current
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var query by remember { mutableStateOf("") }
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheet, containerColor = web.base100, contentWindowInsets = { WindowInsets(0) }) {
        Column(Modifier.padding(horizontal = 16.dp)) {
            Text(stringResource(R.string.personas), fontSize = 18.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp))
            Text(stringResource(R.string.personas_hint), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f), modifier = Modifier.padding(start = 4.dp, top = 2.dp, bottom = 12.dp))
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
                        if (query.isEmpty()) Text(stringResource(R.string.personas_search), fontSize = 15.sp, color = web.baseContent.copy(alpha = 0.45f))
                        inner()
                    },
                )
            }
            when {
                loading && personas.isEmpty() -> Row(Modifier.padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = web.accent)
                    Spacer(Modifier.width(12.dp))
                    Text(stringResource(R.string.personas_loading), color = web.baseContent.copy(alpha = 0.6f))
                }
                error != null && personas.isEmpty() -> Column(Modifier.padding(16.dp)) {
                    Text(stringResource(R.string.personas_failed), fontWeight = FontWeight.Medium)
                    Text(error, fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
                    TextButton(onClick = onRetry) { Text(stringResource(R.string.retry)) }
                }
            }
            val q = query.trim().lowercase()
            val shown = personas.filter { q.isEmpty() || it.title.lowercase().contains(q) || it.description.lowercase().contains(q) || it.category.lowercase().contains(q) }
            val groups = shown.groupBy { it.category }.toSortedMap(compareBy { it })
            LazyColumn(Modifier.heightIn(max = 600.dp).navigationBarsPadding()) {
                groups.forEach { (category, list) ->
                    item(key = "h:$category") {
                        SectionLabel(
                            if (category.isEmpty()) stringResource(R.string.personas_general)
                            else category.split('/').joinToString(" / ") { part -> part.replace('-', ' ').replaceFirstChar { it.uppercase() } },
                        )
                    }
                    items(list, key = { it.path }) { p ->
                        Row(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { onPick(p) }.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(AppIcons.Persona, null, Modifier.size(22.dp), tint = web.accent)
                            Column(Modifier.padding(start = 14.dp).weight(1f)) {
                                Text(p.title, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                if (p.description.isNotBlank()) Text(p.description, fontSize = 13.sp, lineHeight = 17.sp, color = web.baseContent.copy(alpha = 0.6f), maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }
    }
}
