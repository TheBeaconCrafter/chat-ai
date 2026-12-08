Settings → Usage shows the external/internal budgets the sidebar shows instead of "No usage limits
are recorded" when `/user` reports per-scope budgets. Request limits are read from the SAIA
gateway's `x-ratelimit-*-requests-{10s,hour,day}` headers (the meter never matched them before) and
the last snapshot survives a reload.
