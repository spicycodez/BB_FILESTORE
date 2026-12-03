# Configuration reference (V2)

**All configuration lives in code**: the `CONFIG` block of [`commands/_config.js`](../commands/_config.js). There is no `/set`, no `/setphoto`, no `/setup`, no admin panel and nothing to enter in the app's Properties screen.

How it works: `/start` calls the `/config` engine, which serializes the `CONFIG` object (plus an `APPLY_VERSION` marker) and compares it with the last applied version. When they differ (first import, an edited config, or a version bump), every derived `cfg_*` bot property is written — once — and the start flow continues with the fresh values.

To change anything: edit `CONFIG` → commit + push → **Git Import** in the app → send `/start`.

## V2 changes vs V1

| Area | V1 | V2 |
|---|---|---|
| Force Join channels | empty by default | **4 placeholder entries** all pointing to `https://t.me/SpIcYxNeTwOrK` — replace each with your own channel/group. |
| Owner button on the menu | callback button that opened an in-bot text screen | **direct URL button** — taps open `OWNER_URL` immediately. No text screen. |
| Support button on the menu | callback button that opened an in-bot text screen | **direct URL button** — taps open `SUPPORT_URL` immediately. No text screen. |
| `OWNER_TEXT` / `SUPPORT_TEXT` | CONFIG keys + defaults | **removed.** A V2 import also clears any stale `cfg_owner_text` / `cfg_support_text` from a previous V1 install. |
| Wildcard (`*`) handler for plain text | replied with a "👋 send /start…" hint | **silently returns** — no Telegram API call, so a TCP timeout can't cascade into the `!` error command ("😅 Something went wrong…"). |
| **Force Join storage (V2.2 root-cause fix)** | `cfg_fj_channels` written **without** a `"json"` type → Bots.Business cannot store a plain array (docs: *"Arrays: use `"json"` … Do not depend on array type inference"*) → the property was corrupted at rest → `/fj_check` read garbage, called `getChatMember` with `chat_id: undefined` and crashed → **"😅 Something went wrong…" on every `/start` whenever any Force Join channel was configured** (empty `[]` happened to survive, which is why commenting the channels out made the error disappear). | array/object properties (`cfg_fj_channels`, `cfg_bcast_buttons`, `cfg_auto_store`, `cfg_gate_links`) are stored with the explicit **`"json"` type**; Force Join entries are **sanitized** to `{id, title, url}` at apply time; readers guard with `Array.isArray`; an `APPLY_VERSION` marker in the change-stamp forces a **one-time re-apply after import** that repairs a corrupted property left by older versions. |
| **Pending file delivery (V2.8 — gated, multi-path handoff)** | V2.2–V2.6 tried to gate unique-link file delivery by storing the file id in a user-scoped property (`u_pend_deliv`) and reading it back from `/fj_render` after the `getChatMember` callback chain. That property round-trip never worked reliably on BB's user-scoped storage. V2.7 reverted to the direct path (no gate) which worked but let anyone with a link bypass Force Join. | V2.8 re-enables the gate using **four independent mechanisms** to carry the file id through the chain, so the loss of any one doesn't break delivery: (1) `Bot.runCommand` options on synchronous hops (`/config→/fj_check`, `fj_checked→/fj_render`, `/fj_verify→/fj_check`) — proven by `phase` already passing through; (2) `bb_options` on `Api.getChatMember` for the async hop — confirmed forwarded to `on_result` by BB's MembershipChecker library docs; (3) `callback_data` payload on the Verify button (`/fj_verify <fileId>` → `params`) — confirmed by BB inline docs; (4) bot-level property `fs_deliv:<tid>` written with the EXACT `Bot.setProp(name, value)` / `Bot.getProp(name)` pattern that already works for `cfg_fj_channels`. `/fj_render` delivers via `/get_files` only when every channel is joined. Stale records are wiped on every `/start`. Force Join itself (json-typed `cfg_fj_channels`) is untouched. |

## CONFIG constants

| Constant | Type | Default | Meaning |
|---|---|---|---|
| `OWNER_ID` | number | `0` | Telegram numeric ID of the owner. Guards `/broadcast`. **Required.** |
| `STORAGE_CHANNEL` | string | `""` | `@username` or `-100…` ID of the private storage channel. Bot must be admin (post messages). **Required.** |
| `BOT_USERNAME` | string | `""` | Bot username without `@` — builds shareable links `https://t.me/<bot>?start=ID`. **Required.** |
| `FORCE_JOIN_CHANNELS` | array | 4 placeholder entries | Force Join targets: `{ id: "@chan" \| "-100…", title: "Label", url: "https://…" }`. Empty array = no gate. Bot must be admin in each. |
| `FJ_PHOTO` | string | `""` | Photo on the Force Join interface: direct image URL or Telegram file_id. `""` = none. |
| `FJ_TEXT` | HTML | built-in | Force Join text; the remaining-channel list is appended automatically. |
| `VERIFIED_TEXT` | HTML | built-in | The **separate** verification success message. |
| `WELCOME_PHOTO` | string | `""` | Photo of the Main Welcome: image URL or file_id. `""` = none. |
| `WELCOME_TEXT` | HTML | built-in | Main Welcome text (caption when a photo is set — keep ≤ 1000 chars). |
| `UPLOAD_TEXT` | HTML | built-in | Upload screen (caption of the same self-updating message). |
| `HELP_TEXT` | HTML | built-in | Help screen. |
| `OWNER_URL` | string | `"https://t.me/SpIcYxNeTwOrK"` | V2 NEW. URL the **Owner** button opens directly. `""` = hide the button. |
| `SUPPORT_URL` | string | `"https://t.me/SpIcYxNeTwOrK"` | V2 NEW. URL the **Support** button opens directly. `""` = hide the button. |
| `AUTO_STORE` | boolean | `true` | Media sent without pressing ⬆️ Upload Files is stored anyway. |
| `GATE_LINKS` | boolean | `true` | File links require the Force Join pass first (payload is stored as pending delivery). |
| `BROADCAST_BUTTONS` | array | `null` | Inline keyboard rows added to every broadcast copy, e.g. `[[{"text":"Visit","url":"https://example.com"}]]`. |

### Examples

```js
OWNER_ID: 123456789,
STORAGE_CHANNEL: "@my_vault",            // or "-1001234567890"
BOT_USERNAME: "MyFileVaultBot",

// V2 ships 4 placeholder entries — replace each with your own:
FORCE_JOIN_CHANNELS: [
  { id: "@news",    title: "📢 News",    url: "https://t.me/news" },
  { id: "@deals",   title: "🎯 Deals",   url: "https://t.me/deals" },
  { id: "@updates", title: "📣 Updates", url: "https://t.me/updates" },
  { id: "@chat",    title: "💬 Chat",    url: "https://t.me/chat" }
],

OWNER_URL:   "https://t.me/your_owner_contact",   // V2 NEW
SUPPORT_URL: "https://t.me/your_support_channel", // V2 NEW

FJ_PHOTO: "https://example.com/gate.jpg",   // or a Telegram file_id, or ""
WELCOME_TEXT: "<b>My Vault</b>\n\nSend files → get links.",
AUTO_STORE: false,                          // store only after Upload Files
GATE_LINKS: true,
BROADCAST_BUTTONS: [[{ text: "Visit", url: "https://example.com" }]]
```

### HTML text notes

- All text constants support Telegram **HTML** (`<b>`, `<i>`, `<a href>`, `<code>`).
- When an interface has a photo, its text is a **caption** — keep welcome/force-join texts **≤ 1000 characters** (Telegram caption limit). If an edit fails, the bot automatically falls back to a fresh text message (`/menu_fallback`, `/fj_fallback`).
- Keep user-generated or unknown content out of these texts; they are rendered with `parse_mode: "HTML"`.

## Text style — Unicode small caps

Every built-in interface text (menus, buttons, status and error messages) is written in **Unicode small caps**: ᴛʜɪs ɪs ᴛʜᴇ ʙᴏᴛ'ꜱ ꜰᴏɴᴛ ꜱᴛʏʟᴇ.

- Letters `a–z` / `A–Z` render as small capitals (ᴀ ʙ ᴄ … x ʏ ᴢ); emojis, numbers and punctuation are unchanged. The mapping lives in `SC_MAP` (see `commands/_fj_render.js`).
- **Functional data is never converted** and stays plain ASCII: share links and URLs, file IDs inside `<code>`, the `BBFS_META` records in the storage channel, and slash-commands (`/start`, `/cancel`, `/broadcast`) so they remain typeable and clickable.
- Force-Join channel `title` values from `CONFIG` and the broadcast task status are converted at **runtime** by a small `SC()` helper, so custom titles automatically match the style.
- Custom `*_TEXT` constants are sent exactly as written — write them in small caps yourself (any small-caps generator, or the `SC_MAP` mapping) if you want the same look.

## Derived bot properties (written automatically by /config)

| Property | Written from |
|---|---|
| `cfg_owner_id` | `OWNER_ID` |
| `cfg_storage_channel` | `STORAGE_CHANNEL` |
| `cfg_bot_username` | `BOT_USERNAME` (`@` stripped) |
| `cfg_fj_channels` | `FORCE_JOIN_CHANNELS` |
| `cfg_fj_photo` | `FJ_PHOTO` |
| `cfg_fj_text`, `cfg_verified_text`, `cfg_welcome_text`, `cfg_upload_text`, `cfg_help_text` | the matching `*_TEXT` constants (empty → removed, built-in default is used) |
| `cfg_owner_url` | `OWNER_URL` (V2 NEW) |
| `cfg_support_url` | `SUPPORT_URL` (V2 NEW) |
| `cfg_bcast_buttons` | `BROADCAST_BUTTONS` |
| `cfg_auto_store`, `cfg_gate_links` | `{enabled: …}` objects from the booleans |
| `cfg_config_stamp` | the applied CONFIG fingerprint — V2.4: short hash, plain string storage (replaces the json-typed `cfg_config_json`, which BB could not read back) |

V2 also clears any stale `cfg_owner_text` / `cfg_support_text` on a changed import, so old V1 values cannot be read back by mistake.

Never edit `cfg_*` properties by hand — they are overwritten from code on the next changed `/start`.

## User-scoped properties (managed automatically)

| Key | Meaning |
|---|---|
| `u_mode` | Current flow mode: `none` / `upload` / `bcast`. |
| `u_menu_msg` | The ONE self-updating main menu message `{chat_id, message_id, kind}`. |
| `u_fj_msg` | The Force Join message (edited on partial verification). |
| `u_pend_deliv` | (Defunct — kept only for stale-record cleanup.) V2.8 no longer writes this property; the file id now travels through the chain via `Bot.runCommand` options + `bb_options` + `callback_data` + the bot-level `fs_deliv:<tid>` safety net. `/config` still wipes `u_pend_deliv` on every `/start` to clear any leftover from V2.5/V2.6. |

## Bot-level data properties (managed automatically)

| Key | Meaning |
|---|---|
| `fs_idx:<ID>` | One entry per upload: `{t: "single"\|"batch", m: [storageMsgIds], n, by, ts, dl}` — attached to the `fs_index` List. |
| `fs_deliv:<tid>` | V2.8 — bot-level safety-net property holding the file id awaiting delivery for user `<tid>` (plain string, e.g. `"ABCXYZ"`). Written by `/config` when a unique link is clicked (`Bot.setProp("fs_deliv:<tid>", fileId)` — the EXACT pattern used for `cfg_owner_id` / `cfg_storage_channel`). Read by `fj_checked` and `/fj_render` as a fallback when the in-flight `pendId` (carried via `Bot.runCommand` options + `bb_options` + `callback_data`) is missing. Cleared by `/get_files` after delivery and wiped on every `/start`. |
| `fs_pend:<tid>:<mgid>` | Live album collection: `{msgs: [{s, c}], dest, tid, t0, updated, prog, fin_tries}` (deleted after finalize). |
| `fjs:<tid>:<i>` / `fjt:<tid>` | Temporary membership-check slots (deleted after render). |
| `bcast_src`, `bcast_task`, `bstat_ok`, `bstat_err` | Broadcast flow state. |
| `fs_dl` | Total retrievals counter. |

Lists: `fs_users` (registered users — the broadcast audience), `fs_index` (all `fs_idx:` properties).

## V2 bug fix — "😅 Something went wrong…" on unrecognized text

**V1 symptom.** Sending any text that did not match a registered command (e.g. a mistyped command, random words, or leftover V1 syntax like `/set fj_channels …`) produced the friendly error message:

> 😅 ꜱᴏᴍᴇᴛʜɪɴɢ ᴡᴇɴᴛ ᴡʀᴏɴɢ ᴏɴ ᴍʏ ꜱɪᴅᴇ. ᴘʟᴇᴀꜱᴇ ᴛʀʏ ᴀɢᴀɪɴ — ᴏʀ ꜱᴇɴᴅ /start ᴛᴏ ʀᴇᴏᴘᴇɴ ᴛʜᴇ ᴍᴇɴᴜ.

The app logbook reported `Scenario: Unknown command` with `Failed to open TCP connection to api.telegram.org 443 (execution expired)`.

**What was happening.**

1. The user sent unrecognized text.
2. Bots.Business routed it to the wildcard command `*` (BB's "Unknown command" scenario).
3. The wildcard ran `Api.sendMessage` to reply with a hint.
4. The platform's TCP connection to `api.telegram.org:443` timed out (a transient BB→Telegram network blip).
5. The platform then ran the special `!` error command, which sent the "😅 Something went wrong…" message — also via Telegram, which itself could time out.

**V2 fix.** The wildcard `*` (`commands/_media_in.js`) now:

- Still handles media → upload/broadcast as before.
- Still replies when the user is in an **active** flow (upload mode waiting for a file, owner broadcast session waiting for content).
- **Silently returns** for any other plain text. No `Api.sendMessage` is called, so there is nothing to time out, nothing to escalate, nothing to error out. The user can always press a button or send `/start` to re-open the menu.

The `!` error command is kept (still short, plain text, no parse_mode) for genuine runtime errors elsewhere in the bot — but it no longer fires on every unrecognized word.
