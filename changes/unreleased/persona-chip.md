Persona chats lose the full-width banner card above the conversation. The persona is now a small
rounded chip (icon + name) directly under the chat title; its description and category open in a
small card on hover or focus/click. The course link and brand persona rows (GAIA's course-material
ask row) stay below the chip. The persona's greeting (`role: "info"`) no longer renders as bold
accent-coloured text: it reads like a normal assistant answer, through `MarkdownRenderer`.
`Conversation` gained a `titleAccessory` prop for the chip; new i18n key `persona.chip_label`.
