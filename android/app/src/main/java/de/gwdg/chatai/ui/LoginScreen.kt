package de.gwdg.chatai.ui

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.School
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import de.gwdg.chatai.ChatViewModel
import de.gwdg.chatai.R
import de.gwdg.chatai.data.Connection
import de.gwdg.chatai.ui.theme.LocalWeb
import kotlinx.coroutines.launch

/**
 * First run: the automatic SSO login (Academic Cloud in a WebView, the cookie is read
 * from the app's own cookie jar) or an API key — the two connection kinds of the web's
 * browser connection mode.
 */
@Composable
fun LoginScreen(vm: ChatViewModel) {
    val web = LocalWeb.current
    val scope = rememberCoroutineScope()
    var mode by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var sso by remember { mutableStateOf(false) }
    var baseUrl by remember { mutableStateOf(Connection.DEFAULT_OPENAI_BASE) }
    var apiKey by remember { mutableStateOf("") }
    var cookie by remember { mutableStateOf("") }

    fun connect(c: Connection) {
        busy = true; error = null
        scope.launch {
            error = vm.connect(c)
            busy = false
        }
    }

    Column(
        Modifier.fillMaxSize().background(web.base100).statusBarsPadding().navigationBarsPadding().imePadding()
            .verticalScroll(rememberScrollState()).padding(horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(72.dp))
        Image(painterResource(R.drawable.ic_launcher_foreground), null, Modifier.size(112.dp))
        Text(stringResource(R.string.login_title), fontSize = 28.sp, fontWeight = FontWeight.SemiBold)
        Text(
            stringResource(R.string.login_subtitle), fontSize = 15.sp, color = web.baseContent.copy(alpha = 0.6f),
            textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp, bottom = 36.dp),
        )

        OptionCard(Icons.Rounded.School, stringResource(R.string.login_sso), stringResource(R.string.login_sso_hint), primary = true) {
            error = null; sso = true
        }
        Spacer(Modifier.height(12.dp))
        OptionCard(Icons.Rounded.Key, stringResource(R.string.login_api), stringResource(R.string.login_api_hint), primary = false) {
            mode = if (mode == "api") null else "api"
        }

        AnimatedVisibility(mode == "api") {
            Column(Modifier.padding(top = 16.dp)) {
                OutlinedTextField(
                    baseUrl, { baseUrl = it }, label = { Text(stringResource(R.string.login_base_url)) }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri), shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    apiKey, { apiKey = it }, label = { Text(stringResource(R.string.login_api_key_optional)) }, singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(14.dp))
                ConnectButton(busy, enabled = baseUrl.startsWith("http")) {
                    connect(Connection(Connection.Kind.OPENAI, baseUrl.trim(), apiKey = apiKey.trim()))
                }
            }
        }

        TextButton(onClick = { mode = if (mode == "cookie") null else "cookie" }, modifier = Modifier.padding(top = 10.dp)) {
            Text(stringResource(R.string.login_paste_cookie), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f))
        }
        AnimatedVisibility(mode == "cookie") {
            Column {
                Text(stringResource(R.string.login_cookie_hint), fontSize = 13.sp, color = web.baseContent.copy(alpha = 0.6f), modifier = Modifier.padding(bottom = 8.dp))
                OutlinedTextField(
                    cookie, { cookie = it }, label = { Text(stringResource(R.string.login_cookie)) }, singleLine = true,
                    visualTransformation = PasswordVisualTransformation(), shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(14.dp))
                val header = Connection.cookieHeaderFrom(cookie)
                ConnectButton(busy, enabled = header != null) {
                    connect(Connection(Connection.Kind.CHATAI, Connection.CHATAI_BASE, cookie = header!!))
                }
            }
        }

        if (busy && mode == null) LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 16.dp), color = web.accent)
        error?.let {
            Text(it, color = web.error, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 16.dp))
        }
        Spacer(Modifier.weight(1f))
        Row(Modifier.padding(vertical = 24.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Lock, null, Modifier.size(14.dp), tint = web.baseContent.copy(alpha = 0.45f))
            Spacer(Modifier.width(6.dp))
            Text(stringResource(R.string.login_privacy), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.45f))
        }
    }

    if (sso) {
        SsoLoginDialog(
            onDismiss = { sso = false },
            onCookie = { header ->
                sso = false
                connect(Connection(Connection.Kind.CHATAI, Connection.CHATAI_BASE, cookie = header))
            },
        )
    }
}

@Composable
private fun OptionCard(icon: ImageVector, title: String, hint: String, primary: Boolean, onClick: () -> Unit) {
    val web = LocalWeb.current
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp))
            .background(if (primary) web.accent else web.chat)
            .clickable(onClick = onClick).padding(horizontal = 18.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val ink = if (primary) web.accentContent else web.baseContent
        Icon(icon, null, Modifier.size(26.dp), tint = ink)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = ink)
            Text(hint, fontSize = 13.sp, color = ink.copy(alpha = 0.75f))
        }
        Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = ink.copy(alpha = 0.8f))
    }
}

@Composable
private fun ConnectButton(busy: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val web = LocalWeb.current
    Button(
        onClick = onClick, enabled = enabled && !busy, modifier = Modifier.fillMaxWidth().height(50.dp),
        shape = RoundedCornerShape(25.dp),
        colors = ButtonDefaults.buttonColors(containerColor = web.accent, contentColor = web.accentContent),
    ) {
        if (busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = web.accentContent)
        else Text(stringResource(R.string.login_connect), fontWeight = FontWeight.SemiBold)
    }
}

/**
 * Academic Cloud SSO in a WebView. The OIDC session cookie is HttpOnly, but a native app
 * owns its WebView cookie jar, so it can read it — the one thing a web page cannot do
 * (AGENTS.md §4.37). Old session cookies are dropped first so a stale one is never picked up.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun SsoLoginDialog(onDismiss: () -> Unit, onCookie: (String) -> Unit) {
    val web = LocalWeb.current
    var loading by remember { mutableStateOf(true) }
    var done by remember { mutableStateOf(false) }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        Column(Modifier.fillMaxSize().background(web.base100).statusBarsPadding().navigationBarsPadding().imePadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onDismiss) { Icon(Icons.Rounded.Close, stringResource(R.string.web_common_cancel)) }
                Column(Modifier.weight(1f)) {
                    Text(stringResource(R.string.login_sso), fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    Text(stringResource(R.string.login_waiting), fontSize = 12.sp, color = web.baseContent.copy(alpha = 0.55f))
                }
            }
            if (loading) LinearProgressIndicator(Modifier.fillMaxWidth().height(2.dp), color = web.accent)
            Box(Modifier.weight(1f)) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        val cookies = CookieManager.getInstance()
                        cookies.setAcceptCookie(true)
                        WebView(ctx).apply {
                            cookies.setAcceptThirdPartyCookies(this, true)
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            // Some identity providers refuse embedded browsers by their UA marker.
                            settings.userAgentString = settings.userAgentString.replace("; wv", "")
                            fun check(url: String?) {
                                if (done || url == null) return
                                val host = runCatching { java.net.URI(url).host }.getOrNull() ?: return
                                if (host != java.net.URI(Connection.CHATAI_BASE).host) return
                                val header = cookies.getCookie(Connection.CHATAI_BASE)?.let { Connection.cookieHeaderFrom(it) } ?: return
                                done = true
                                cookies.flush()
                                onCookie(header)
                            }
                            webViewClient = object : WebViewClient() {
                                override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) { loading = true }
                                override fun onPageFinished(view: WebView?, url: String?) { loading = false; check(url) }
                                override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) { check(url) }
                                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?) = false
                            }
                            cookies.removeAllCookies { loadUrl(Connection.CHATAI_BASE + "/") }
                        }
                    },
                    onRelease = { it.stopLoading(); it.destroy() },
                )
            }
        }
    }
}

