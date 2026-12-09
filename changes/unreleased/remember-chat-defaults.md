New chats start with the model and tool switches chosen last, so a choice no longer has to be repeated
for every chat. The pick becomes the default model (Settings → Chat shows it); tool switches are
stored as `user_settings.tools` / `enable_tools` and laid over the deployment defaults.

Also:
- The composer's model picker shows each model's input capabilities (image, video, audio,
  thinking) and marks the selected model by its row background instead of a checkmark.
- From 768 px the sidebar opens beside the content instead of sliding over it, and the header keeps
  the panel toggle on every screen size (the blue hamburger is gone).
- The system prompt in the chat settings starts collapsed to a one-line preview.
