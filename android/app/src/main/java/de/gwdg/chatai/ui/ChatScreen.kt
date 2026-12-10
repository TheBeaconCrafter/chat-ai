package de.gwdg.chatai.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Notes
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Velocity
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
import kotlin.math.min

@Composable
fun ChatScreen(
    state: UiState,
    vm: ChatViewModel,
    onOpenSettings: () -> Unit,
    onOpenWorkspace: (String) -> Unit,
    onNotice: (String) -> Unit,
) {
    val web = LocalWeb.current
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val haptics = rememberHaptics()
    var showModels by remember { mutableStateOf(false) }
    var regenerateWith by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var showPersonas by remember { mutableStateOf(false) }
    var draft by rememberSaveable(state.current.id) { mutableStateOf("") }
    var editing by remember { mutableStateOf<String?>(null) }
    val conversation = state.current
    val model = state.currentModel

    fun closeDrawer() = scope.launch { drawer.close() }
    fun startNewChat(folderId: String? = null, workspaceId: String? = null) {
        vm.newChat(folderId, workspaceId); draft = ""; editing = null
    }

    // A light tick when an answer finishes, like the system's own "done" feedback.
    var wasStreaming by remember { mutableStateOf(false) }
    LaunchedEffect(state.streaming) {
        if (wasStreaming && !state.streaming) haptics.tick()
        wasStreaming = state.streaming
    }

    ModalNavigationDrawer(
        drawerState = drawer,
        scrimColor = Color.Black.copy(alpha = 0.45f),
        drawerContent = {
            // The drawerState overload follows the predictive back gesture natively.
            ModalDrawerSheet(
                drawerState = drawer,
                drawerContainerColor = web.base200,
                drawerShape = RectangleShape,
                windowInsets = WindowInsets(0),
                modifier = Modifier.width(320.dp),
            ) {
                ChatDrawer(
                    state = state,
                    currentId = conversation.id,
                    onNewChat = { folderId, workspaceId -> startNewChat(folderId, workspaceId); closeDrawer() },
                    onOpen = { vm.open(it); closeDrawer() },
                    onPersonas = { closeDrawer(); vm.loadPersonas(); showPersonas = true },
                    onOpenWorkspace = { closeDrawer(); onOpenWorkspace(it) },
                    vm = vm,
                    onSettings = { closeDrawer(); onOpenSettings() },
                )
            }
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

            // ---- pull past the end of a chat to start a new one (ChatGPT-Android gesture) ----
            val density = LocalDensity.current
            val threshold = with(density) { 140.dp.toPx() }
            var pull by remember { mutableFloatStateOf(0f) }
            // A drag that scrolled the list down to its end must not start the pull as well:
            // only a fresh drag from the bottom counts, so reading to the end never arms it.
            var scrolledThisDrag by remember { mutableStateOf(false) }
            var step by remember { mutableIntStateOf(0) }
            val canPull by rememberUpdatedState(messages.any { it.role == "user" } && !state.streaming)
            val pullHaptics by rememberUpdatedState(haptics)
            fun setPull(value: Float) {
                pull = value.coerceIn(0f, threshold * 1.6f)
                // Progressive haptics: a tick every fifth of the way, a firm one at the threshold.
                val next = if (pull >= threshold) 5 else (pull / threshold * 5).toInt()
                if (next != step) {
                    if (next == 5) pullHaptics.confirm() else if (next > step) pullHaptics.tick()
                    step = next
                }
            }
            val pullConnection = remember {
                object : NestedScrollConnection {
                    override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                        if (pull > 0f && available.y > 0f && source == NestedScrollSource.UserInput) {
                            val used = min(available.y, pull * 2f)
                            setPull(pull - used / 2f)
                            return Offset(0f, used)
                        }
                        return Offset.Zero
                    }

                    override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                        if (source == NestedScrollSource.UserInput && consumed.y != 0f && pull == 0f) scrolledThisDrag = true
                        if (canPull && !scrolledThisDrag && source == NestedScrollSource.UserInput && available.y < 0f) {
                            setPull(pull - available.y / 3f) // a third of the finger: the pull resists
                            return Offset(0f, available.y)
                        }
                        return Offset.Zero
                    }

                    override suspend fun onPreFling(available: Velocity): Velocity {
                        scrolledThisDrag = false
                        if (pull <= 0f) return Velocity.Zero
                        if (pull >= threshold) {
                            pull = 0f; step = 0
                            startNewChat()
                        } else {
                            animate(pull, 0f, animationSpec = spring()) { v, _ -> pull = v }
                            step = 0
                        }
                        return available
                    }
                }
            }

            if (messages.isEmpty()) {
                // Centered in the space above the composer, so it rises with the keyboard.
                Box(
                    Modifier.fillMaxSize().imePadding().navigationBarsPadding().padding(bottom = 88.dp),
                    contentAlignment = Alignment.Center,
                ) { Greeting() }
            } else {
                val topInset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
                LazyColumn(
                    state = list,
                    modifier = Modifier.fillMaxSize().imePadding().nestedScroll(pullConnection)
                        .graphicsLayer { translationY = -pull },
                    contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = topInset + 72.dp, bottom = 170.dp),
                ) {
                    conversation.persona?.let { p ->
                        item(key = "persona") { PersonaHeader(p.title, p.description) }
                    }
                    itemsIndexed(messages, key = { _, m -> m.id }) { i, m ->
                        when (m.role) {
                            "user" -> UserMessage(m) { editing = m.id; draft = m.text }
                            "info" -> MarkdownText(m.text, Modifier.fillMaxWidth().padding(vertical = 6.dp))
                            else -> {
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
                    }
                    if (state.coldStart) item {
                        Text(stringResource(R.string.cold_start), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f), modifier = Modifier.padding(top = 8.dp))
                    }
                }
            }

            // Pull indicator: a ring that fills, then the new-chat button.
            if (pull > 0f) {
                val progress = (pull / threshold).coerceIn(0f, 1f)
                Column(
                    Modifier.align(Alignment.BottomCenter).imePadding().navigationBarsPadding().padding(bottom = 124.dp)
                        .graphicsLayer { alpha = (progress * 1.6f).coerceAtMost(1f) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    AnimatedContent(progress >= 1f, transitionSpec = { (fadeIn() + scaleIn(initialScale = 0.6f)) togetherWith fadeOut() }, label = "pull") { armed ->
                        if (armed) {
                            Surface(shape = CircleShape, color = web.accent, contentColor = web.accentContent, modifier = Modifier.size(48.dp)) {
                                Box(contentAlignment = Alignment.Center) { Icon(AppIcons.NewChat, null, Modifier.size(24.dp)) }
                            }
                        } else {
                            Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                                CircularProgressIndicator(
                                    progress = { progress }, modifier = Modifier.size(38.dp), color = web.accent,
                                    trackColor = web.base300, strokeWidth = 3.dp, gapSize = 0.dp,
                                )
                            }
                        }
                    }
                    Text(stringResource(R.string.action_new_chat), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.7f), modifier = Modifier.padding(top = 6.dp))
                }
            }

            // Top: solid status strip, fade, floating round buttons and the centred title.
            Box(
                Modifier.fillMaxWidth().statusBarsPadding().height(76.dp)
                    .background(Brush.verticalGradient(0f to web.base100, 0.7f to web.base100, 1f to web.base100.copy(alpha = 0f))),
            )
            Box(Modifier.fillMaxWidth().background(web.base100).statusBarsPadding())
            Box(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp).height(48.dp)) {
                RoundButton(
                    Icons.AutoMirrored.Rounded.Notes, stringResource(R.string.action_menu),
                    { focus.clearFocus(); scope.launch { drawer.open() } },
                    Modifier.align(Alignment.CenterStart),
                )
                Column(
                    Modifier.align(Alignment.Center).padding(horizontal = 112.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        conversation.title, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center,
                        color = web.baseContent.copy(alpha = 0.85f), maxLines = 1, overflow = TextOverflow.Ellipsis,
                    )
                    val where = listOfNotNull(
                        state.folders.firstOrNull { it.id == conversation.folderId }?.name,
                        *state.workspaces.filter { it.id in conversation.workspaceIds }.map { it.name }.toTypedArray(),
                    ).joinToString(" · ")
                    if (where.isNotEmpty()) {
                        Text(where, fontSize = 11.sp, color = web.baseContent.copy(alpha = 0.5f), maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
                    }
                }
                Surface(shape = CircleShape, color = web.chat, modifier = Modifier.align(Alignment.CenterEnd)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { haptics.click(); focus.clearFocus(); showSettings = true }) {
                            Icon(Icons.Rounded.Tune, stringResource(R.string.action_chat_settings), tint = if (conversation.settings.enableTools) web.accent else web.baseContent)
                        }
                        IconButton(onClick = { haptics.click(); startNewChat() }) {
                            Icon(AppIcons.NewChat, stringResource(R.string.action_new_chat), Modifier.size(22.dp), tint = web.baseContent)
                        }
                    }
                }
            }

            // Scroll-to-bottom button.
            if (messages.isNotEmpty() && !atBottom && pull == 0f) {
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
                if (model?.external == true && messages.none { it.role == "user" }) {
                    Row(Modifier.padding(start = 8.dp, bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        WarningTriangle(size = 13.dp)
                        Text(stringResource(R.string.external_model), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.6f))
                    }
                }
                Composer(
                    model = model,
                    streaming = state.streaming,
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
                haptics.confirm()
                showModels = false
                if (regenerateWith) vm.regenerate(m.id) else vm.updateSettings { it.copy(model = m.id, reasoningEffort = null) }
            },
            onDismiss = { showModels = false },
        )
    }
    if (showSettings) {
        ChatSettingsSheet(
            conversation.settings, model, onChange = vm::updateSettings, onDismiss = { showSettings = false },
            folders = state.folders, folderId = conversation.folderId, onFolder = { vm.moveToFolder(conversation.id, it) },
            workspaces = state.workspaces, workspaceIds = conversation.workspaceIds, onToggleWorkspace = vm::toggleWorkspace,
        )
    }
    if (showPersonas) {
        PersonasSheet(
            personas = state.personas,
            loading = state.personasLoading,
            error = state.personasError,
            onRetry = { vm.loadPersonas(force = true) },
            onPick = { p -> haptics.confirm(); showPersonas = false; draft = ""; vm.startPersona(p) },
            onDismiss = { showPersonas = false },
        )
    }
    if (state.sessionExpired) {
        SessionExpiredDialog(vm)
    }
}

@Composable
private fun Greeting() {
    val web = LocalWeb.current
    val day = LocalDate.now().dayOfWeek.getDisplayName(TextStyle.FULL, Locale.getDefault())
    Column(Modifier.padding(horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(stringResource(R.string.greeting_day, day), fontSize = 22.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center)
        Text(
            stringResource(R.string.greeting_question), fontSize = 22.sp, color = web.baseContent.copy(alpha = 0.5f),
            textAlign = TextAlign.Center, modifier = Modifier.padding(top = 2.dp),
        )
    }
}

/** The web's persona chip under the chat title (`PersonaChatBanner`). */
@Composable
private fun PersonaHeader(title: String, description: String) {
    val web = LocalWeb.current
    Row(
        Modifier.fillMaxWidth().padding(bottom = 10.dp).background(web.chat, RoundedCornerShape(18.dp)).padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(AppIcons.Persona, null, Modifier.size(26.dp), tint = web.accent)
        Column(Modifier.padding(start = 12.dp)) {
            Text(title, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            if (description.isNotBlank()) Text(description, fontSize = 13.sp, lineHeight = 18.sp, color = web.baseContent.copy(alpha = 0.6f))
        }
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
