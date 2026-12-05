# <img src="assets/aonote-title.svg" alt="aonote" height="42">

[日本語](README.md) | English

aonote is a lightweight web workspace where you and AI can work with the same Markdown notes. It runs on Python, React, and SQLite, with full-text search powered by SQLite FTS5.

![aonote Markdown workspace](top_image.png)

## Features

- A folder and file tree on the left, with Markdown editing and preview on the right
- Markdown editing, split preview, autosave, and update-conflict detection
- Full-text search across titles, filenames, and content using SQLite FTS5 with the trigram tokenizer
- Recent notes, Wiki links, and backlinks
- An MCP Streamable HTTP-compatible JSON-RPC endpoint
- OAuth 2.1 authorization code flow with PKCE (S256), DCR, and Protected Resource Metadata
- MCP tools for listing, retrieving by ID or path, searching, creating folders and notes, updating, and deleting
- Note author, last editor, creation time, and modification time
- Note renaming and moving, plus folder creation with a configurable maximum depth
- Read-only previews of deleted notes, restoration, and permanent deletion after a specified number of days
- Japanese/English display switching from Settings, saved in the browser
- Review authorized AI connections, edit display names and permissions, and disconnect individual OAuth connections from Settings
- The first visit in a browser opens the welcome note for the selected language. A reload restores the last open note and view mode in the same tab (one hour by default). Returning visits without a restorable note open Home.
- Select the aonote logo to open Home, with pinned, recently opened and recently updated notes. The pin beside the note's copy-path button saves the note in your browser, along with your browsing history.
- Choose preview task-checkbox behavior in Settings: read-only (default), toggle only, or toggle with a strikethrough on ON (checked) text. Checkbox changes in preview and split views are autosaved; the strikethrough only affects display. The preference is saved in your browser.

## Local Development

Use Python 3.12 or later and Node.js 22.12 or later.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
npm install
npm run build
uvicorn aonote.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`. Browser authentication is bypassed by default in development. To test the authentication screen as well, start the app as follows.

Folders can be nested up to three levels by default. Change the limit with `AONOTE_MAX_FOLDER_DEPTH`.

```bash
AONOTE_DEV_BYPASS_AUTH=false AONOTE_ADMIN_PASSWORD='local-password' uvicorn aonote.main:app
```

## Docker

```bash
cp .env.example .env
# Set the public URL and a sufficiently long admin password in .env
docker compose up --build -d
```

In production, expose the app over HTTPS through Caddy, nginx, or a similar reverse proxy. `AONOTE_BASE_URL` must exactly match the externally visible HTTPS origin.

Set `AONOTE_WORKSPACE_SESSION_HOURS=1` to configure how long the last open note and view mode are remembered, in whole positive hours (default: one hour). Opening a note, changing its view mode, or reloading renews the expiry. The record is kept in tab-specific `sessionStorage` and ends when the tab closes. This is separate from authentication expiry and does not store unsaved note content.

## Reliability and Monitoring

- Switching notes or replacing editor content waits for autosave to finish. If saving fails, the operation stops and your draft stays on screen so you can retry saving. For update conflicts, copy your unsaved text before reloading the page, then merge it with the server-side changes. Unsaved drafts do not persist after the browser is closed.
- If creating, changing, or restoring an item succeeds but refreshing the display fails, a notice confirms that the change was saved and offers a refresh button. Do not repeat the operation. Refreshing also saves pending edits first, and delayed older list responses cannot overwrite the latest tree.
- Consuming an OAuth authorization code or refresh token and storing the new tokens commit in one transaction. Storage failures roll back the entire exchange, and concurrent exchanges cannot reuse the same code or token.
- Note updates acquire a writer lock before checking the version, then update content and the search index together. On a version conflict, read the note again and reapply the change. Browser and MCP database operations run in worker threads so database waits do not block the event loop.
- `/healthz` checks liveness. `/readyz` checks database reads and writer-lock acquisition, frontend deployment, and free space on the database filesystem, returning HTTP 503 on failure. It does not replace a full database integrity check or backups.
- Docker image and Compose health checks use `/readyz`. Docker does not automatically restart a container just because it becomes `unhealthy`. Configure external monitoring and notifications separately.
- If startup loading fails, the app shows an error and a retry button instead of an empty workspace. Check your connection, server, and database, then select **Retry loading** after recovery.

| Environment variable | Default | Purpose |
|---|---|---|
| `AONOTE_MIN_FREE_DISK_MB` | `100` | Minimum free space for readiness (MiB, positive integer) |
| `AONOTE_MONITOR_INTERVAL_SECONDS` | `60` | Background monitoring interval (seconds, positive integer) |

The app emits `readiness_changed` JSON logs on startup and when health status changes. HTTP logs contain route names, status codes, durations, and request IDs; MCP logs contain tool names, durations, and error categories. Request IDs match the `X-Request-ID` response header. aonote logs omit note content, filenames, paths, search terms, passwords, and authentication tokens.

```bash
docker compose logs --tail=100 -f aonote
```

Docker disables Uvicorn's standard access log, which includes query strings. For direct execution, use `uvicorn aonote.main:app --no-access-log` as well. Exclude sensitive information from reverse proxy logs too. Database lock timeouts and storage failures return HTTP 503 through the HTTP API, or `isError: true` with an error category through MCP tools. Before retrying a write whose response was lost, read the note to check whether it was already saved.

## Note Names, Links, and REST API Behavior

- Updates and moves cannot create duplicate filenames in the same destination, including Unfiled. Deleting a folder also checks for collisions with Unfiled or between its descendant folders before moving any notes. On a collision, the entire operation is rejected with HTTP 409; rename the conflicting notes first. Existing filenames are never automatically changed.
- `[[Projects/guide.md]]` and `[[Projects/guide]]` are workspace-relative paths. Folder-qualified paths are case-sensitive and never fall back to another folder's same-name note. Bare Wiki links prefer the source folder, then resolve globally only when there is exactly one candidate. Use an explicit path to disambiguate a link.
- Preview leaves `[[…]]` inside code blocks and inline code unchanged instead of converting it to a Wiki link. Mermaid syntax such as `A[[Process]]` is passed through for diagram rendering.
- REST `PATCH /api/notes/{note_id}` requires the positive integer `version` returned when the note was read. Missing or invalid versions return HTTP 422, update conflicts return 409, and invalid filenames return 400. The browser and MCP already send versions.
- OAuth access to `GET /api/search` requires `notes:search`, just like MCP `search_notes`; `notes:read` alone does not permit searching. The `snippet` response escapes HTML except for generated highlights, and the browser safely renders the text and highlights in `snippet_parts`.

## Connecting from ChatGPT

The MCP URL is `https://your-host/mcp`. In ChatGPT developer mode, create a plugin and use this URL as its connection endpoint. The aonote OAuth consent screen opens during connection, where access can be approved with the admin password.

On the consent screen, enter a display name and individually select read, search, and write permissions within the scopes requested by the client. Disable write permission when connecting a read-only AI. Notes updated through MCP record the editor in a format such as `Display Name (via ChatGPT)`.

aonote exposes the following discovery endpoints:

- `/.well-known/oauth-protected-resource`
- `/.well-known/oauth-authorization-server`
- `/oauth/register` (Dynamic Client Registration)
- `/oauth/authorize`, `/oauth/token`, and `/oauth/revoke`

ChatGPT connections require publicly accessible HTTPS. For local development, use MCP Inspector or an HTTPS tunnel. See OpenAI's current requirements in [Authentication](https://developers.openai.com/plugins/build/auth) and [Connect and test your plugin](https://developers.openai.com/plugins/deploy/connect-chatgpt).

## Manage Connected AI Apps

Open **Settings → Manage AI connections** in the left menu to manage connections approved through OAuth. Theme and language are under **Display settings**; preview checkbox controls are under **Behavior settings**. Registering a client alone does not add an entry.

- Review the display name, app, allowed scopes, connection time, last use and status (active, pending, expired or disconnected). Expand **Connection details** for the client ID, connection ID, resource, registered callback URLs and credential expiry. Authenticated MCP/REST activity is recorded approximately once per minute. Token values and hashes are never returned by the management API.
- Use **Edit details and permissions**, then **Save changes** to store a display name and permissions on the server. Name changes apply to future writes, not authors/editors already recorded on notes. The registered app name (`client_name`) and resource are read-only.
- Permissions can be changed only within the original OAuth consent. Removing permissions affects existing tokens on their next request. Restoring permissions may require the AI app to refresh its token. Adding a permission that was never approved requires a new OAuth authorization in the AI app.
- **Disconnect** asks for confirmation, then invalidates every access token, refresh token and unused authorization code belonging to that connection. Other connections from the same app and your notes are kept. Disconnected entries remain visible; reconnecting requires new OAuth authorization. Revocation and token refresh use the same writer lock so a concurrent refresh cannot revive a connection. Requests already authenticated before revocation are not cancelled. `/oauth/revoke` also disconnects the entire connection associated with the supplied token.
- The management API (`/api/connections`) requires a browser administrator session. AI OAuth tokens alone cannot list, edit or disconnect connections. Mutations require a custom request header and origin validation. Development authentication bypass still applies; disable it in production.

On the first startup after upgrading, existing OAuth credentials are migrated automatically. Since older data has no per-authorization identifier, credentials sharing a client ID, original display name and resource are grouped into a **Migrated connection**. Editing or disconnecting that entry affects the whole group, without granting permissions outside each token's original scope. Historical connection and activity times are shown as **Not recorded**, rather than inferred. New OAuth authorizations are tracked individually, even with the same app and display name.

## MCP Tools

| Tool | Required scope | Purpose |
|---|---|---|
| `list_notes` | `notes:read` | List recent notes |
| `get_note` | `notes:read` | Retrieve Markdown content and version by ID or workspace-relative path |
| `list_folders` | `notes:read` | List folder IDs and hierarchy for choosing a destination |
| `create_folder` | `notes:write` | Create a folder at the root or inside a specified folder |
| `search_notes` | `notes:search` | Run a full-text search with SQLite FTS5 |
| `create_note` | `notes:write` | Create a note using a filename and folder ID, or a path that automatically creates missing folders |
| `update_note` | `notes:write` | Safely update a note with version checking |
| `rename_note` | `notes:write` | Rename a note file |
| `move_note` | `notes:write` | Move a note to another folder |
| `delete_note` | `notes:write` | Move a note to the browser trash after explicit confirmation |

Pass either `note_id` or `path` to `get_note`, but not both. `path` is a case-sensitive, workspace-relative path that uses `/` as its separator. The copy button next to the breadcrumb in the browser provides a path that can be used directly.

```json
{"path": "ようこそ/01-ようこそ.md"}
```

For an unfiled note, specify only the filename, such as `{"path": "memo.md"}`. Paths change when notes are renamed or moved, while `note_id` remains unchanged.

For `create_folder`, provide `name` and an optional `parent_id`. Omit `parent_id` or set it to `null` to create the folder at the workspace root.

```json
{"name": "Projects", "parent_id": null}
```

In addition to the existing `filename` and `folder_id` parameters, `create_note` accepts `path`. Missing folders in the path are automatically created within the `AONOTE_MAX_FOLDER_DEPTH` limit, while existing folders are reused.

```json
{"path": "Projects/test/note.md", "content": "# note"}
```

Notes deleted with the MCP `delete_note` tool also go to the trash. Restoration and permanent deletion are available only in the browser.

The server validates required MCP arguments, types, and bounds as well. Omitting `content` from `update_note` or `folder_id` from `move_note` returns an error without changing the note. Explicitly pass `content: ""` to empty a note, or `folder_id: null` to move it to Unfiled. For update tools, pass the positive integer `version` returned when reading the note; strings, fractions, and booleans are rejected.

### MCP Client Argument Validation Errors

If `create_note` or `get_note` fails `oneOf` validation with “The tool was NOT invoked,” client-side schema conversion may be responsible. For compatibility, aonote exposes these tools without `oneOf` in their input schemas. Mutually exclusive arguments are still validated on the server.

After updating and restarting aonote, refresh the MCP tool list in the client by reconnecting or restarting the client. For Docker deployments, rebuild the image from the updated source and recreate the container.

## Security Notes

Set `AONOTE_LOGIN_MAX_ATTEMPTS` to the maximum number of failed password attempts per source IP address (positive integer, default `5`). Missing, empty, invalid, zero, or negative values also use `5`. Reaching the limit from the same IP within a 15-minute window blocks new logins from that IP for 15 minutes, starting with the attempt that reaches the limit. Responses use HTTP 429 and a `Retry-After` header containing the remaining seconds. Even the correct password from that IP is rejected during the lockout; blocked requests do not extend it. Logins from other IPs remain available.

Browser login and OAuth consent share the attempt budget for the same IP. Successful login, window expiry, or lockout expiry resets that IP's counter. SQLite persists the state across restarts and workers; the next login attempt removes expired records. On the first startup after upgrading from account-wide throttling, only the old counter is reset because it has no IP information. Notes and issued credentials are preserved. Existing browser sessions, OAuth tokens, and token refresh remain usable.

The app uses the client address supplied by the ASGI server, not raw `X-Forwarded-For` or `X-Real-IP` headers. Behind a reverse proxy, set Uvicorn's `FORWARDED_ALLOW_IPS` to only the actual proxy IPs or trusted networks, and configure the proxy to set or append the real connecting address in `X-Forwarded-For`. Set this in `.env` for Compose, or in the Uvicorn process environment for direct startup. Without the appropriate setting, all users may be counted under the proxy's IP. Avoid trusting all sources with `*`. See [Uvicorn's documentation](https://www.uvicorn.org/deployment/#proxy-headers) for details.

Devices sharing a public IP (such as the same Wi-Fi network or VPN) also share the limit. Attackers who change source IPs receive a separate budget for each IP, so use a strong administrator password and reverse-proxy rate limiting as well.

- Do not commit `.env`.
- Do not commit databases containing real notes, including `data/` and `*.sqlite3` files.
- Always use `AONOTE_DEV_BYPASS_AUTH=false` in production.
- Access tokens expire after one hour, and refresh tokens expire after 30 days.
- The built-in OAuth server is intended for small-scale personal use. For public services or multi-user deployments, replace it with an established identity provider such as Auth0.
- Configure rate limiting, access logging, and TLS renewal at the reverse proxy.

## License

aonote is released under the [MIT License](LICENSE). Commercial use, modification, redistribution, and private use are permitted as long as the copyright notice and license text are retained.

The primary runtime dependencies are provided under the following licenses:

| Library | Purpose | License |
|---|---|---|
| FastAPI | Web API | MIT |
| Uvicorn | ASGI server | BSD-3-Clause |
| python-multipart | OAuth form handling | Apache-2.0 |
| React / React DOM | Frontend UI | MIT |
| Lucide React | UI icons | ISC |
| Mermaid | Diagrams in Markdown | MIT |
| react-markdown / remark-gfm | Markdown and GFM rendering | MIT |
| IBM Plex Mono | Web font for the editor | SIL Open Font License 1.1 |
| Noto Sans JP / Noto Serif JP | Japanese web fonts | SIL Open Font License 1.1 |

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for copyright notices, development and test libraries, and major transitive dependencies. Each dependency remains subject to its own license terms.

## Testing

```bash
pytest
npm run build
```
