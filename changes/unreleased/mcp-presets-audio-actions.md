MCP server discovery finds the GWDG companion servers.

The local scan in "Add MCP server" now probes the default ports of the github.com/gwdg/chat-ai-tools
servers first (local-folder 3921, browser 3922, thunderbird 8765, chromium/crm 8766, calendar 8767,
outlook-calendar 8768) before the range above 5000, and names a hit after its server. 3921 and 3922
were never found before because the scan started at 5001. The dialog also offers those servers as
presets (Browser, Local folder, Thunderbird, Calendar (CalDAV), Outlook calendar, CRM) that fill the
address, with a link to chat-ai-tools for installing them. Nothing is saved until the user clicks
Save.
