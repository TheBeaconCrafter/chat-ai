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
  - pull past the end of a chat to start a new one, haptics (switchable), a pure black theme and predictive back;
  - export and import in the web's JSON format.
- `android/scripts/sync-web.mjs` generates strings, model configs, theme tokens and the version
  from `front/`. Run it after changing those on the web; `--check` reports stale files.
- `android/scripts/dev-server.mjs` is a mock or SAIA-proxy endpoint for the emulator.
- See `android/README.md` and `android/PARITY.md`.
