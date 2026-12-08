"Quiet notices" (`user_settings.quiet_disclaimers`) is on by default: the web search notice and the
copy-chat confirmation, which need no decision, are skipped unless a user switches it off. Persist
migration 14 switches it on once for existing profiles (persist version 13 → 14), like migration 12
did for the rendering flags, so a later `false` is a deliberate choice. Warnings before deleting or
replacing something are unaffected.
