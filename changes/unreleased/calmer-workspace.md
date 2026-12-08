Redesign the web interface as a "calmer workspace".

- Theme: quieter palette and planes (page/sidebar on `base-200`, surfaces on `base-100`), Inter as the UI font, and a slim app header with the brand menu, an announcement "Notice" pill and Help.
- Footer: one quiet row (version, ISO line, links, theme, install, bug report, language) on every page.
- Sidebar: flat panel with New chat, a **Search chats** dialog (replaces the inline search), the Meta chat row, "Recent chats", and a collapsible **Workspace tools** group for workspaces, agents, MCP servers, personas and import. Active chat rows get an accent bar.
- Composer: a single card with the controls in one toolbar, a model pill (family mark, short name, load) and a searchable model picker that keeps the external-data triangle and the E2EE lock.
- Composer on phones: one row with the attach button, a "More tools" tray for voice, workspace and tools, and the model pill; the data-safety lock hides there while it is in its safe state.
- Dialogs: a dimmed overlay, a neutral title and close button, ghost-style footers, and the same calm style for the chat settings popover (sectioned, with a reset footer), the persona library (list cards), the user settings modal (neutral navigation, the default model as a searchable list) and Create workspace (quiet drive cards, a sticky footer on phones).
- Section labels in dialogs and side panels are sentence case; green buttons became accent, since green is kept for the safe lock.
- Conversation: a centred "Start with a question." hero for empty chats, a title row with the close control, borderless user bubbles, and answer actions that fade back until the answer is hovered.

New setting **Quiet notices** (`user_settings.quiet_disclaimers`, Chat tab, off by default): skips the web search notice, the hallucination banner and the copy-chat confirmation. Destructive confirmations (delete, clear, regenerate, close) and the shared-link import check still appear, and the web search row keeps its warning triangle. The Meta chat reads and proposes it, and a feature guide covers it.

Rendering is now on by default: Typst, LaTeX, Graphviz, Vega-Lite and Chart.js blocks start rendered and HTML blocks start in **Render** (sandboxed, strict by default). Redux persist migration 12 switches the same settings on once for existing profiles, so the Advanced tab matches; Typst and LaTeX still ask once before downloading their WASM.

Memory now defaults to **Learn**; migration 13 moves profiles still on Off (the old default) to Learn once and keeps Recall.

Fix: on a page that is not a secure context (the app opened over plain http on a LAN IP, e.g. from a phone) the browser has no `navigator.storage`, and every agent send failed with "navigator.storage.getDirectory is undefined". Chat storage now falls back to an in-memory tree (`workspace/memoryDirectory.ts`) whose files last until reload, and the other `navigator.storage` / `crypto.randomUUID` uses on that path are guarded.

Apart from those changes, no data, storage or API behaviour changed; every `data-guide` hook used by the feature guides is kept.
- Message actions (copy, speak, fork, edit, retry, feedback) share one quiet ghost button style
  (`components/Conversation/messageActions.js`): neutral icons instead of accent blue, always
  visible on touch screens, and the row wraps instead of clipping. The render-mode switch is a
  daisyUI `join`, and the token/cost line is hidden on phones.
- The Meta chat banner is a neutral card in the conversation column (no yellow warning wash), and
  its tutorial/use-case/"Show me" buttons are plain daisyUI buttons instead of accent blue. The
  conversation keeps more space below the latest reply on phones so its actions do not sit on the
  composer.
