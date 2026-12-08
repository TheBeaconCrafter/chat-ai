Simpler chat settings popover.

- Memories, reasoning and the system prompt stay on top; temperature, top_p and voice output sit
  behind one "More settings" disclosure.
- The memory group picker only appears once the user has custom memory groups (or a chat already
  overrides the group).
- The popover no longer slides under the top bar: it renders above the header (below modals) and
  its height is capped to the room between the header and the button.
