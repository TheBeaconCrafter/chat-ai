Redesign the web interface as a "calmer workspace".

- Theme: quieter palette and planes (page/sidebar on `base-200`, surfaces on `base-100`), Inter as the UI font, and a slim app header with the brand menu, an announcement "Notice" pill and Help.
- Footer: one quiet row (version, ISO line, links, theme, install, bug report, language) on every page.
- Sidebar: flat panel with New chat, a **Search chats** dialog (replaces the inline search), the Meta chat row, "Recent chats", and a collapsible **Workspace tools** group for workspaces, agents, MCP servers, personas and import. Active chat rows get an accent bar.
- Composer: a single card with the controls in one toolbar, a model pill (family mark, short name, load) and a searchable model picker that keeps the external-data triangle and the E2EE lock.
- Conversation: a centred "Start with a question." hero for empty chats, a title row with the close control, borderless user bubbles, and answer actions that fade back until the answer is hovered.

No data, storage or API behaviour changed; every `data-guide` hook used by the feature guides is kept.
