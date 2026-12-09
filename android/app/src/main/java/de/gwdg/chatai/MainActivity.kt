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
            ChatAiTheme(state.prefs.theme) {
                val dark = LocalDark.current
                val web = LocalWeb.current
                LaunchedEffect(dark) {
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

                Box(Modifier.fillMaxSize().background(web.base100)) {
                    if (state.ready) {
                        val screen = when {
                            state.connection == null -> "login"
                            settings -> "settings"
                            else -> "chat"
                        }
                        AnimatedContent(screen, transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "screen") { s ->
                            when (s) {
                                "login" -> LoginScreen(vm)
                                "settings" -> SettingsScreen(state, vm, onBack = { settings = false }, onNotice = notice)
                                else -> ChatScreen(state, vm, onOpenSettings = { settings = true }, onNotice = notice)
                            }
                        }
                    }
                    SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).imePadding().navigationBarsPadding().padding(bottom = 120.dp))
                }
            }
        }
    }
}
