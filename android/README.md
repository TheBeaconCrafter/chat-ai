# Chat AI for Android

A native Android client for Chat AI, built with Kotlin, Jetpack Compose and Material 3. It is
coloured and laid out like the web app (`front/`), but it uses native Android components:

- a modal drawer for the chat list;
- bottom sheets for the model picker and chat settings;
- system dictation, the camera and the document picker.

[PARITY.md](PARITY.md) shows which web features the app has.

## Build

You need JDK 21 and the Android SDK (platform 37). Neither Node nor the web checkout is needed for a build.

```bash
cd android
./gradlew :app:assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
./gradlew :app:testDebugUnitTest    # JVM unit tests (stream parsing, requests, export format)
```

Point `local.properties` at your SDK with `sdk.dir=…`; Android Studio writes it for you. The file
is gitignored.

## Install on a phone

- **With adb:** turn on USB debugging on the phone, then run
  `adb install -r app/build/outputs/apk/debug/app-debug.apk`.
- **Without adb:** copy the APK to the phone and open it. Android asks once to allow installs from
  that app.

The debug build is signed with the local debug key. A release build would need its own signing
config.

## Sign-in

The app offers the same two connection kinds as the web's browser connection mode (AGENTS.md §4.37):

- **Chat AI account.** You log in to `chat-ai.academiccloud.de` in an in-app WebView, and the app
  keeps the `mod_auth_openidc_session` cookie. The fallback is to paste that cookie. Calls go to
  `/models`, `/user` and `/api/chat/completions`. A redirect or a 401 shows a "session expired"
  dialog with Reconnect.
- **API key.** Any OpenAI-compatible base URL plus an optional key. SAIA is
  `https://chat-ai.academiccloud.de/v1`.

Both are kept in `EncryptedSharedPreferences`. The connection is never part of an export.

## Staying in sync with the web

Anything the web defines as data is generated from the web sources, never copied by hand.

```bash
node android/scripts/sync-web.mjs          # regenerate
node android/scripts/sync-web.mjs --check  # exit 1 if a generated file is stale
```

| Web source | Generated file |
| --- | --- |
| `front/src/i18n/{en,de}.js` (keys listed in `WEB_STRINGS`) | `res/values{,-de}/strings_web.xml` as `web_<key>` |
| `front/src/config/models/*.json` | `assets/models/` (reasoning, tools, per-model defaults) |
| `front/src/index.css` daisyUI theme | `ui/theme/WebTokens.kt` (light and dark palette) |
| `front/package.json` version | `assets/web-sync.json` |

The generated files are committed. Re-run the script whenever one of those web files changes. To
use another web string, add its key to `WEB_STRINGS` in the script. Strings that exist only in the
app live in `res/values{,-de}/strings.xml`.

Request semantics mirror the web code and are covered by unit tests. Change them together:

| Behaviour | Web code | App code |
| --- | --- | --- |
| reasoning parameters | `getModelDefaults#reasoningParams` | `ModelDefaults.reasoningParams` |
| tool-event and websearch handling | `sendMessage.jsx#handleToolEvent` | `StreamAccumulator` |
| export / import format | `conversationUtils.js` | `WebExport` |

## Trying it in the emulator

```bash
node android/scripts/dev-server.mjs           # mock models and scripted streaming answers
node android/scripts/dev-server.mjs --proxy   # forward to SAIA with APIKEY= from the repo's .env
```

In the app, choose **Use an API key** with base URL `http://10.0.2.2:8787/v1` and no key. In proxy
mode the server adds the key; it is never logged and never sent to the app.

## Layout

```
app/src/main/java/de/gwdg/chatai/
  MainActivity.kt      edge-to-edge host, screen switch (login / chat / settings)
  ChatViewModel.kt     all state and actions: send, stream, regenerate, titles, persistence
  data/                Connection, ChatApi (OkHttp + SSE), StreamAccumulator, ConversationStore,
                       ModelInfo/ModelDefaults, Prefs, WebExport, UserInfo
  ui/                  ChatScreen, Drawer, Composer, MessageViews, Sheets, LoginScreen,
                       SettingsScreen, Markdown, ProviderMark, theme/
scripts/               sync-web.mjs, dev-server.mjs
design/mockups.html    the design mockups the UI was built from
```
