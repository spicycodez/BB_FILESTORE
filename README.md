# BB_FILESTOREV2 — Permanent Telegram File Storage Bot (Bots.Business)

A complete **file storage bot** for [Bots.Business](https://bots.business): users upload single files or whole albums, the bot copies them into a **private Telegram storage channel** and returns **one unique shareable link** per upload. Anyone who opens the link receives the original content — single files instantly, albums in their **original order**.

The repository is a **native Bots.Business Git repository** (format `bot.json` + `commands/*.js`), so it can be imported into your bot in one step via **Tools → Git Sync → Import from Git**.

**Zero in-bot configuration.** There is no `/set`, no `/setphoto`, no `/setup`, no admin panel, no Properties-screen keys. The bot is configured entirely in code: edit the `CONFIG` block in [`commands/_config.js`](commands/_config.js), push, Git Import — done.

---

## V2 changes vs V1

| Area | V1 | V2 |
|---|---|---|
| Force Join channels | empty by default | **4 placeholder entries** all pointing to `https://t.me/SpIcYxNeTwOrK` — replace each with your own channel/group. |
| Owner button | callback button → in-bot text screen | **direct URL button** → opens `OWNER_URL` immediately. No text screen. |
| Support button | callback button → in-bot text screen | **direct URL button** → opens `SUPPORT_URL` immediately. No text screen. |
| `OWNER_TEXT` / `SUPPORT_TEXT` | CONFIG keys | **removed.** A V2 import also clears stale `cfg_owner_text` / `cfg_support_text` from a V1 install. |
| Wildcard `*` handler | replied to any unrecognized text with a "👋 send /start…" hint → could cascade into a Telegram TCP timeout → "😅 Something went wrong…" error command | **silently returns** for any plain text that is not part of an active flow. No Telegram API call → no timeout cascade. |
| Repo | `spicycodez/BB_FILESTORE` | `spicycodez/BB_FILESTOREV2` |

---

## Features

| Feature | How it works |
|---|---|
| **Config in code only** | One file: `commands/_config.js`. Diff-checked and auto-applied on every `/start` — nothing to configure in the app. |
| **Single `/start` entry** | One command controls everything. `/start pvt`, `/pvt` and all alternative start commands are removed. |
| **Conditional Force Join** | Every `/start` performs a fresh membership check. Not joined → Force Join interface. Joined → Main Welcome. Users who joined everything **never** see the Force Join screen. |
| **Smart partial verification** | The Verify button re-checks every channel; already-joined channels disappear; only remaining channels are shown (2-column buttons, Verify on its own row). |
| **Separate success message** | Verification success is sent as its own message, then the Main Welcome interface opens. |
| **One self-updating menu** | All navigation (Upload / Help / Back) edits the same message — the welcome photo stays, only caption + buttons change. **Owner** and **Support** are URL buttons that open links directly. |
| **Single-file storage** | Any document, photo, video, audio, voice, animation, video note or sticker is copied (no "Forwarded from" label) into the storage channel. |
| **Albums → one link** | Media groups are collected with a source-id-ordered, timer-based finalizer: one index entry, one metadata record, **one link** for the whole batch. |
| **Permanent shareable links** | `https://t.me/<bot>?start=<UNIQUE_ID>` — 6-char collision-checked IDs from an unambiguous alphabet. |
| **Retrieval** | Deep-link payload delivers the original content via `copyMessage` — albums in original order, no forward labels. |
| **Owner broadcast** | The **one** owner action in the bot: `/broadcast` → send content → confirm → `Bot.runAll` copies it to every user, completion summary to the owner. |
| **Small caps style** | Every interface text renders in Unicode small caps (ᴛʜɪs ꜱᴛʏʟᴇ) — emojis/numbers unchanged; share links, file IDs and slash-commands stay functional ASCII. |
| **Self-describing storage** | Every upload writes a `BBFS_META v1` record into the channel (reply to the media) — the channel stays the rebuildable source of truth. |
| **Robust error handling** | Every async path has `on_error` handlers; the special `!` command shows a friendly private-chat error. V2: the wildcard no longer triggers Telegram calls for plain text, so a TCP blip can't cascade into the error command. |

---

## Quick start (no bot-side setup at all)

1. **Edit the config** — open [`commands/_config.js`](commands/_config.js), fill in the `CONFIG` block:
   - `OWNER_ID` — your Telegram numeric ID (message `@userinfobot` to see it)
   - `STORAGE_CHANNEL` — your private storage channel (`@username` or `-100…` ID)
   - `BOT_USERNAME` — your bot's username without `@`
   - `FORCE_JOIN_CHANNELS` — replace the 4 placeholder entries (each points to `https://t.me/SpIcYxNeTwOrK`) with your own channels/groups. Set `[]` to disable the gate.
   - `OWNER_URL` / `SUPPORT_URL` — V2 NEW. Direct-URL targets for the menu's Owner and Support buttons.
   - optional: interface photos (URLs), texts, switches
2. **Make the bot an admin** in the storage channel — and in every Force Join channel (Telegram requirement for `getChatMember`).
3. **Import** — in the Bots.Business app open your bot → **Tools → Git Sync → Configure Git**, enter this repository URL, then **Import from Git**. (Import **replaces** all commands — use a fresh/test bot first.)
4. **Send `/start`** — the code configuration is applied automatically on this first start. Upload a file, open the generated link from another account.

Full walkthrough: [SETUP.md](SETUP.md).

---

## Commands

### User-facing
| Command | Purpose |
|---|---|
| `/start` | The single entry point: applies code config → fresh membership check → Force Join **or** Main Welcome; `?start=ID` payloads deliver files. |
| `/cancel` | Exits upload mode / cancels a pending broadcast (also auto-cancels "wait for answer" prompts). |

### Owner
| Command | Purpose |
|---|---|
| `/broadcast` | The only owner command. Starts the broadcast flow: send content → preview → 🚀 Send Now → completion summary. |

### Internal (buttons, callbacks, async results)
`/config` (code configuration engine), `/fj_check`, `/fj_checked`, `/fj_render`, `/fj_verify`, `/fj_fallback`, `/menu_view`, `/menu_fallback`, `/up_single`, `/up_saved`, `/up_batch`, `/up_bcopied`, `/up_bprog`, `/up_bfin`, `/up_bfin_new`, `/get_files`, `/send_fail`, `/bcast_save`, `/bcast_confirm`, `/bcast_run`, `/bcast_item`, `/bstat`, `/bcast_created`, `/bcast_report`, `/sys_track`, `/sys_ignore`, wildcard `*`, error command `!`.

---

## Configuration

Everything lives in the `CONFIG` block of [`commands/_config.js`](commands/_config.js):

| Constant | Required | Meaning |
|---|---|---|
| `OWNER_ID` | yes | Your Telegram numeric ID — only this ID can use `/broadcast`. |
| `STORAGE_CHANNEL` | yes | Private storage channel (`@username` or `-100…`); bot must be admin. |
| `BOT_USERNAME` | yes | Bot username without `@` — builds the shareable links. |
| `FORCE_JOIN_CHANNELS` | no | `[{id, title, url?}]` — the Force Join gate. V2 ships 4 placeholder entries pointing to `https://t.me/SpIcYxNeTwOrK`; replace each. Empty `[]` = no gate. |
| `FJ_PHOTO` / `FJ_TEXT` | no | Force Join photo (image URL or file_id) / text (HTML). `""` = default. |
| `VERIFIED_TEXT` | no | Separate verification-success message. `""` = default. |
| `WELCOME_PHOTO` / `WELCOME_TEXT` | no | Main Welcome photo / text (HTML caption ≤ 1000 chars). `""` = default. |
| `UPLOAD_TEXT`, `HELP_TEXT` | no | Menu screens (HTML). `""` = default. |
| `OWNER_URL` | no | V2 NEW. URL the **Owner** button opens directly. `""` = hide the button. |
| `SUPPORT_URL` | no | V2 NEW. URL the **Support** button opens directly. `""` = hide the button. |
| `AUTO_STORE` | no | `true` (default): media sent directly is stored too. `false`: only after ⬆️ Upload Files. |
| `GATE_LINKS` | no | `true` (default): file links require the Force Join pass first. |
| `BROADCAST_BUTTONS` | no | Inline keyboard rows attached to every broadcast copy, e.g. `[[{text:"Visit", url:"https://…"}]]`. `null` = none. |

The sync engine diffs the serialized `CONFIG` object on every `/start` and writes the derived `cfg_*` bot properties only when something changed — first `/start` after an import is always correct, with nothing to click.

Details: [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

---

## Documentation

- [SETUP.md](SETUP.md) — step-by-step installation and testing checklist
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — data model, async flows, album collection
- [docs/CONFIGURATION.md](docs/CONFIGURATION.md) — every config constant, defaults and examples; V2 change log; "😅 Something went wrong…" TCP-timeout fix explanation
- [docs/BROADCAST.md](docs/BROADCAST.md) — the broadcast pipeline and its summary
- [docs/RECOVERY.md](docs/RECOVERY.md) — storage-channel metadata format, honest limits

---

## Architecture in one picture

```
User                    Bot (Bots.Business)                     Storage channel (private)
 │  /start                      │                                      │
 │  ───────────────────────────▶│ /start stub ─▶ /config               │
 │                              │  (apply code config when changed)    │
 │                              │ fresh getChatMember per channel      │
 │      not joined              │ ── Force Join UI (2 cols + Verify)   │
 │      joined all              │ ── Main Welcome                      │
 │                              │   ⬆️ Upload Files  ❓ Help            │
 │                              │   👤 Owner (URL)  💬 Support (URL)   │
 │                              │                                      │
 │  sends file / album          │                                      │
 │  ───────────────────────────▶│ copyMessage ────────────────────────▶│ media stored
 │                              │ /up_saved or /up_bfin:               │
 │                              │  • fs_idx:<ID> index property        │
 │                              │  • BBFS_META v1 record ─────────────▶│ reply-to metadata
 │  ◀───────────────────────────│ link card: t.me/bot?start=<ID>       │
 │                              │                                      │
 │  opens link (any user)       │                                      │
 │  ───────────────────────────▶│ /get_files: copyMessage back ───────▶│ (read)
 │  ◀── original files ─────────│ (albums in original order)           │
```

---

## Security notes

- `/broadcast` re-checks `user.telegramid === cfg_owner_id`; button data is never trusted as authorization (BB security guidance).
- Payloads are validated (`^[A-Z0-9]{5,8}$` for file IDs, Telegram deep-link charset otherwise) before any lookup.
- The `!` error command hides internals from users; diagnostics live in the app's Errors screen.
- Membership "unknown" states (API error, missing slot) are treated as **not joined** — verification can never be bypassed by a failing check.
- Do **not** make this repository public with your real `OWNER_ID`/channel names if that matters to you — the config block is code-visible.

## Platform notes & limits

- Bots.Business Api calls are **asynchronous** — all flows are built on `on_result` / `on_error` callback commands; command chains are kept shallow (config applies, then interface logic runs as fresh scheduled executions).
- `getChatMember` for other users requires the bot to be an **administrator** in each checked channel.
- Broadcast counters are approximate (concurrent increments); exact delivery numbers live in the app's Broadcasts screen.
- Telegram gives bots **no channel-history access** — the metadata-in-channel design keeps the storage self-describing (see [docs/RECOVERY.md](docs/RECOVERY.md)).
- Interface photos given as Telegram `file_id`s are bot-token-bound; plain image URLs are not — prefer URLs.

## License

MIT — see [LICENSE](LICENSE).
