package de.gwdg.chatai

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import de.gwdg.chatai.ui.ChatScreen
import de.gwdg.chatai.ui.LocalHapticsEnabled
import de.gwdg.chatai.ui.PredictiveBackPage
import de.gwdg.chatai.ui.WorkspaceScreen
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.runtime.CompositionLocalProvider
import de.gwdg.chatai.ui.LoginScreen
import de.gwdg.chatai.ui.SettingsScreen
import de.gwdg.chatai.ui.theme.ChatAiTheme
import de.gwdg.chatai.ui.theme.LocalDark
import de.gwdg.chatai.ui.theme.LocalWeb
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val vm: ChatViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val state by vm.state.collectAsStateWithLifecycle()
            ChatAiTheme(state.prefs.theme, state.prefs.pureBlack) {
              CompositionLocalProvider(LocalHapticsEnabled provides state.prefs.haptics) {
                val dark = LocalDark.current
                val web = LocalWeb.current
                LaunchedEffect(dark, web.base100) {
                    val transparent = android.graphics.Color.TRANSPARENT
                    enableEdgeToEdge(
                        statusBarStyle = if (dark) SystemBarStyle.dark(transparent) else SystemBarStyle.light(transparent, transparent),
                        navigationBarStyle = if (dark) SystemBarStyle.dark(transparent) else SystemBarStyle.light(transparent, transparent),
                    )
                    window.decorView.setBackgroundColor(web.base100.toArgb())
                }
                val snackbar = remember { SnackbarHostState() }
                val scope = rememberCoroutineScope()
                val notice: (String) -> Unit = { text -> if (text.isNotBlank()) scope.launch { snackbar.showSnackbar(text) } }
                LaunchedEffect(Unit) { vm.notices.collect { notice(it) } }
                var settings by rememberSaveable { mutableStateOf(false) }
                var workspace by rememberSaveable { mutableStateOf<String?>(null) }

                Box(Modifier.fillMaxSize().background(web.base100)) {
                    if (state.ready) {
                        AnimatedContent(state.connection == null, transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "screen") { login ->
                            if (login) LoginScreen(vm)
                            else Box(Modifier.fillMaxSize()) {
                                // The chat stays composed under every page, so a predictive back
                                // gesture on a page reveals it instead of an empty frame.
                                ChatScreen(
                                    state, vm,
                                    onOpenSettings = { settings = true },
                                    onOpenWorkspace = { workspace = it },
                                    onNotice = notice,
                                )
                                val enter = slideInHorizontally { it / 4 } + fadeIn()
                                val exit = slideOutHorizontally { it / 4 } + fadeOut()
                                AnimatedVisibility(workspace != null, enter = enter, exit = exit) {
                                    var shown by remember { mutableStateOf(workspace) }
                                    workspace?.let { shown = it }
                                    shown?.let { id ->
                                        PredictiveBackPage(onBack = { workspace = null }) {
                                            WorkspaceScreen(state, vm, id, onBack = { workspace = null }, onOpenChat = { workspace = null })
                                        }
                                    }
                                }
                                AnimatedVisibility(settings, enter = enter, exit = exit) {
                                    PredictiveBackPage(onBack = { settings = false }) {
                                        SettingsScreen(state, vm, onBack = { settings = false }, onNotice = notice)
                                    }
                                }
                            }
                        }
                    }
                    SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).imePadding().navigationBarsPadding().padding(bottom = 120.dp))
                }
              }
            }
        }
    }
}
