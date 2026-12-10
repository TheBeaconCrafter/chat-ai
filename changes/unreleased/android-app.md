### Android app (`android/`)

- New native Android client: Kotlin, Jetpack Compose and Material 3.
  - It uses the web app's colours (light and dark) and its model marks.
  - It has a floating top bar, a pill composer and a drawer chat list.
- Sign-in uses either a Chat AI account (WebView login cookie) or an OpenAI-compatible API key.
- Features:
  - streaming with reasoning, Markdown with highlighted code, web-search sources;
  - regenerate (also with another model), edit and resend, continue;
  - images and text files, dictation;
  - per-chat model/tools/temperature/system prompt, generated titles, pinned chats;
  - usage limits (in €);
  - personas from the persona library, topics and local workspaces whose text files reach the model;
  - pull past the end of a chat to start a new one (a fresh drag from the bottom, so reading to the end never triggers it), haptics (switchable), a pure black theme and predictive back;
  - export and import in the web's JSON format.
- `android/scripts/sync-web.mjs` generates strings, model configs, theme tokens and the version
  from `front/`. Run it after changing those on the web; `--check` reports stale files.
- `android/scripts/dev-server.mjs` is a mock or SAIA-proxy endpoint for the emulator.
- See `android/README.md` and `android/PARITY.md`.
- The web-search "References:" block the tool gateway appends to an answer is cut off like on the
  web; its links join the source chips instead of showing scraped page text.
- Web search and image generation now run as function tools in an app-side loop, like the web's
  browser agent. The server's tool gateway searches once and then ends the turn, so "search for X
  and make an image of it" stopped after the search. The app calls `/websearch` (or, where the
  account has no such route, one gateway search) and `/images/generations` itself and sends the
  results back until the model answers. A model that rejects function tools falls back to the
  gateway as before.
- The Android tool loop also covers image editing, image analysis, speech generation and Word
  documents, and sends the Arcana id. Generated audio plays in the chat, images open in a
  full-screen viewer with pinch and double-tap zoom (save to gallery, share), and generated files
  open or share through a FileProvider. MCP stays web-only.
