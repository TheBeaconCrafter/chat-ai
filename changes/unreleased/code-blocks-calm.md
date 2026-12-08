Calmer code blocks and floating chat buttons; code streams in expanded.

- Long code blocks are shown expanded while the reply is still generating, so the code is
  visible as it arrives. A block seen streaming stays expanded afterwards; the collapse toggle
  keeps working. The streaming state reaches the fences through `MessageStreamingContext`
  (`MessageAssistant/messageStreamingContext.js`) instead of a per-render `components` override,
  so blocks are no longer remounted when a reply finishes.
- "Show code" on a rendered HTML block now opens the code expanded (`Code`'s new `defaultOpen`).
- The rendered HTML preview drops the purple gradient frame (`.html-block` CSS removed) for a
  neutral `border-base-300` / `bg-base-100` frame. The sandbox, CSP and sanitizer are unchanged.
- Code block download/copy icons are neutral ghost buttons (with accessible labels; new i18n key
  `conversation.copy_code`), and the floating previous/next/scroll/undo buttons use one quiet
  neutral circle style (`Conversation/floatingButton.js`).
