package de.gwdg.chatai.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Notes
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.ChatViewModel
import de.gwdg.chatai.R
import de.gwdg.chatai.UiState
import de.gwdg.chatai.ui.theme.LocalWeb
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale
import androidx.compose.foundation.background

@Composable
fun ChatScreen(state: UiState, vm: ChatViewModel, onOpenSettings: () -> Unit, onNotice: (String) -> Unit) {
    val web = LocalWeb.current
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    var showModels by remember { mutableStateOf(false) }
    var regenerateWith by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var draft by rememberSaveable(state.current.id) { mutableStateOf("") }
    var editing by remember { mutableStateOf<String?>(null) }
    val conversation = state.current
    val model = state.currentModel

    BackHandler(drawer.isOpen) { scope.launch { drawer.close() } }

    ModalNavigationDrawer(
        drawerState = drawer,
        scrimColor = androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.45f),
        drawerContent = {
            ChatDrawer(
                conversations = state.conversations,
                currentId = conversation.id,
                user = state.user,
                connectionLabel = state.connection?.describe(),
                onNewChat = { vm.newChat(); scope.launch { drawer.close() } },
                onOpen = { vm.open(it); scope.launch { drawer.close() } },
                onRename = vm::rename,
                onTogglePin = vm::togglePin,
                onDelete = vm::delete,
                onSettings = { scope.launch { drawer.close() }; onOpenSettings() },
            )
        },
    ) {
        Box(Modifier.fillMaxSize().background(web.base100)) {
            val list = rememberLazyListState()
            val messages = conversation.messages
            // Follow the stream while the user is at the bottom.
            val atBottom by remember { derivedStateOf { !list.canScrollForward } }
            LaunchedEffect(messages.size, conversation.id) {
                if (messages.isNotEmpty()) list.scrollToItem(messages.size)
            }
            LaunchedEffect(messages.lastOrNull()?.text?.length) {
                if (state.streaming && atBottom && messages.isNotEmpty()) list.scrollToItem(messages.size)
            }

            if (messages.isEmpty()) {
                Greeting(Modifier.align(Alignment.Center).padding(bottom = 80.dp))
            } else {
                val topInset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
                LazyColumn(
                    state = list,
                    modifier = Modifier.fillMaxSize().imePadding(),
                    contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = topInset + 72.dp, bottom = 170.dp),
                ) {
                    itemsIndexed(messages, key = { _, m -> m.id }) { i, m ->
                        if (m.role == "user") {
                            UserMessage(m) { editing = m.id; draft = m.text }
                        } else {
                            val isLast = i == messages.lastIndex
                            AssistantMessage(
                                message = m,
                                streaming = state.streaming && isLast,
                                isLast = isLast,
                                model = state.models.firstOrNull { it.id == m.model },
                                onRegenerate = { vm.regenerate() },
                                onRegenerateWith = { regenerateWith = true; showModels = true },
                                onContinue = { vm.continueAnswer() },
                            )
                        }
                    }
                    if (state.coldStart) item {
                        Text(stringResource(R.string.cold_start), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f), modifier = Modifier.padding(top = 8.dp))
                    }
                }
            }

            // Top: fade + floating round buttons.
            Box(
                Modifier.fillMaxWidth().statusBarsPadding().height(76.dp)
                    .background(Brush.verticalGradient(0f to web.base100, 0.7f to web.base100, 1f to web.base100.copy(alpha = 0f))),
            )
            Box(
                Modifier.fillMaxWidth().background(web.base100).statusBarsPadding(),
            )
            Row(
                Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RoundButton(Icons.AutoMirrored.Rounded.Notes, stringResource(R.string.action_menu), { focus.clearFocus(); scope.launch { drawer.open() } })
                Text(
                    conversation.title, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center,
                    color = web.baseContent.copy(alpha = 0.8f), maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(horizontal = 10.dp),
                )
                Surface(shape = CircleShape, color = web.chat) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        androidx.compose.material3.IconButton(onClick = { showSettings = true }) {
                            Icon(Icons.Rounded.Tune, stringResource(R.string.action_chat_settings), tint = if (conversation.settings.enableTools) web.accent else web.baseContent)
                        }
                        androidx.compose.material3.IconButton(onClick = { vm.newChat(); draft = "" }) {
                            Icon(Icons.Rounded.EditNote, stringResource(R.string.action_new_chat), tint = web.baseContent)
                        }
                    }
                }
            }

            // Scroll-to-bottom button.
            if (messages.isNotEmpty() && !atBottom) {
                RoundButton(
                    Icons.Rounded.KeyboardArrowDown, "",
                    { scope.launch { list.animateScrollToItem(messages.size) } },
                    Modifier.align(Alignment.BottomCenter).imePadding().navigationBarsPadding().padding(bottom = 150.dp),
                    size = 38.dp,
                )
            }

            // Bottom: composer.
            Column(
                Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                    .background(Brush.verticalGradient(listOf(web.base100.copy(alpha = 0f), web.base100, web.base100)))
                    .imePadding().navigationBarsPadding().padding(start = 10.dp, end = 10.dp, top = 18.dp, bottom = 10.dp),
            ) {
                if (model?.external == true && messages.isEmpty()) {
                    Row(Modifier.padding(start = 8.dp, bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        WarningTriangle(size = 13.dp)
                        Text(stringResource(R.string.external_model), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.6f))
                    }
                }
                Composer(
                    model = model,
                    streaming = state.streaming,
                    toolsOn = conversation.settings.enableTools,
                    sendWithEnter = state.prefs.sendWithEnter,
                    draft = draft,
                    onDraft = { draft = it },
                    onSend = { text, files ->
                        val edit = editing
                        if (edit != null && files.isEmpty()) vm.editAndResend(edit, text) else vm.send(text, files)
                        editing = null
                        draft = ""
                    },
                    onStop = vm::stop,
                    onOpenModels = { regenerateWith = false; showModels = true },
                    onOpenSettings = { showSettings = true },
                    onNotice = onNotice,
                )
            }
        }
    }

    if (showModels) {
        ModelPickerSheet(
            models = state.models,
            selected = conversation.settings.model,
            loading = state.modelsLoading,
            error = state.modelsError,
            onRetry = vm::refresh,
            onPick = { m ->
                showModels = false
                if (regenerateWith) vm.regenerate(m.id) else vm.updateSettings { it.copy(model = m.id, reasoningEffort = null) }
            },
            onDismiss = { showModels = false },
        )
    }
    if (showSettings) {
        ChatSettingsSheet(conversation.settings, model, onChange = vm::updateSettings, onDismiss = { showSettings = false })
    }
    if (state.sessionExpired) {
        SessionExpiredDialog(vm)
    }
}

@Composable
private fun Greeting(modifier: Modifier) {
    val web = LocalWeb.current
    val day = LocalDate.now().dayOfWeek.getDisplayName(TextStyle.FULL, Locale.getDefault())
    Column(modifier.padding(horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(stringResource(R.string.greeting_day, day), fontSize = 22.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center)
        Text(
            stringResource(R.string.greeting_question), fontSize = 22.sp, color = web.baseContent.copy(alpha = 0.5f),
            textAlign = TextAlign.Center, modifier = Modifier.padding(top = 2.dp),
        )
    }
}

@Composable
private fun SessionExpiredDialog(vm: ChatViewModel) {
    var login by remember { mutableStateOf(false) }
    if (login) {
        SsoLoginDialog(
            onDismiss = { login = false },
            onCookie = { cookie ->
                login = false
                vm.reconnectWithCookie(cookie)
            },
        )
        return
    }
    AlertDialog(
        onDismissRequest = { vm.clearSessionExpired() },
        title = { Text(stringResource(R.string.session_expired_title)) },
        text = { Text(stringResource(R.string.session_expired_body)) },
        confirmButton = {
            TextButton(onClick = {
                if (vm.state.value.connection?.kind == de.gwdg.chatai.data.Connection.Kind.CHATAI) login = true else vm.signOut()
            }) { Text(stringResource(R.string.sign_in_again)) }
        },
        dismissButton = { TextButton(onClick = { vm.clearSessionExpired() }) { Text(stringResource(R.string.later)) } },
    )
}

