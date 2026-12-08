The Search chats dialog is keyboard navigable: ArrowDown/ArrowUp move an active row through the
chat titles, the message hits and the Related hits (wrapping at both ends, scrolled into view),
Enter opens it, and hovering a row makes it active. Typing starts over at the first result. The
input is a combobox with `aria-activedescendant` pointing at the active `role="option"` row.
