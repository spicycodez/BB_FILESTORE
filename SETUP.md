# SETUP — from zero to a working File Vault bot (V2)

Estimated time: 10 minutes. **Nothing is configured inside the bot** — every setting lives in code, in the `CONFIG` block of [`commands/_config.js`](commands/_config.js).

## V2 highlights (vs V1)

- **4 Force Join channels are pre-set** as placeholders — all pointing to `https://t.me/SpIcYxNeTwOrK`. Replace each entry with your own channel/group when ready.
- **Owner & Support buttons are direct URL buttons** on the `/start` menu — tapping them opens the link immediately. No in-bot text screen. Set `OWNER_URL` and `SUPPORT_URL` in the config.
- **`OWNER_TEXT` and `SUPPORT_TEXT` are gone.**
- **TCP-timeout cascade fixed.** Sending unrecognized text no longer triggers a `Api.sendMessage` reply from the wildcard `*` handler, so a BB→Telegram network blip can no longer cascade into the `!` "😅 Something went wrong…" error command.

## 0. What you need

- A Bots.Business account (free plan works) with the mobile app or web app
- A Telegram bot token (create one with [@BotFather](https://t.me/BotFather) → `/newbot`)
- A private Telegram **storage channel** that you own
- Your Telegram numeric ID (message `@userinfobot` to see it)

---

## 1. Edit the config file (the only configuration step)

Open [`commands/_config.js`](commands/_config.js) and fill in the `CONFIG` block:

```js
OWNER_ID: 123456789,                    // your numeric Telegram ID
STORAGE_CHANNEL: "@my_vault_channel",   // private storage channel
BOT_USERNAME: "MyFileVaultBot",         // your bot, without @

// V2 ships 4 placeholder entries — replace each with your own:
FORCE_JOIN_CHANNELS: [
  { id: "@news",    title: "📢 News",    url: "https://t.me/news" },
  { id: "@deals",   title: "🎯 Deals",   url: "https://t.me/deals" },
  { id: "@updates", title: "📣 Updates", url: "https://t.me/updates" },
  { id: "@chat",    title: "💬 Chat",    url: "https://t.me/chat" }
],

// V2 NEW — direct URL buttons on the /start menu:
OWNER_URL:   "https://t.me/your_owner_contact",
SUPPORT_URL: "https://t.me/your_support_channel",
```

Everything else is optional — photos (`FJ_PHOTO`, `WELCOME_PHOTO` accept direct image URLs or Telegram `file_id`s), screen texts (HTML, `""` = built-in default) and the switches (`AUTO_STORE`, `GATE_LINKS`, `BROADCAST_BUTTONS`).

> **Style note:** all built-in texts render in Unicode small caps (ᴛʜɪs ꜱᴛʏʟᴇ). Share links, file IDs and slash-commands stay plain ASCII. Custom `*_TEXT` values are sent exactly as written — write them in small caps yourself for a consistent look (see docs/CONFIGURATION.md → "Text style").

Requirements to remember:

- The **bot must be an administrator** (post messages) in the storage channel.
- The **bot must be an administrator in every Force Join channel** — Telegram only returns `getChatMember` results for other users when the bot is admin there.
- Private channels have no `@username` — give each one an invite `url: "https://t.me/+AbCdEf…"` in its Force Join entry.
- The 4 placeholder entries ship with `id: "@SpIcYxNeTwOrK"`. The bot cannot verify membership in a channel it is not admin of, so **replace each entry** with a channel/group where the bot is admin (or set `FORCE_JOIN_CHANNELS: []` to disable the gate while you set things up).

Commit and push the change.

## 2. Connect the bot to Bots.Business

1. In the app: **+ (add bot) → paste the BotFather token**.
2. Make sure the bot is **running** (toggle on the bot screen).

## 3. Import this repository

> Import **replaces all commands** in the destination bot — use a fresh/test bot the first time.

1. Open the bot → **Tools → Git Sync → Configure Git**.
2. Repository URL: `https://github.com/spicycodez/BB_FILESTOREV2` (or your fork).
3. Tap **Import from Git**, confirm the replacement warning, wait for the job.
4. Verify: the Commands list now contains `/start`, `/broadcast`, `/config`, the wildcard `*` and the error command `!` — **no** `/set`, `/setup`, `/admin` or backup commands.

<details>
<summary>Manual alternative (no Git import)</summary>

Create each command in `commands/` manually: the file name maps to the command (`_start.js` → `/start`, `_media_in.js` has the header `command: *`, `_error_reply.js` has `command: !`). Copy the BJS body **without** the `/*CMD … CMD*/` header, keep **Answer** and **Keyboard** empty, set **Wait for answer** ON only for `/bcast_save`.
</details>

## 4. Send /start

The first `/start` applies the code configuration automatically (the `/config` engine diffs the `CONFIG` object and writes the derived properties), then shows the interface:

- Force Join channels configured and not joined → Force Join screen
- otherwise → Main Welcome with the menu buttons

V2 menu buttons:
- ⬆️ Upload Files (callback → upload screen)
- ❓ Help (callback → help screen)
- 👤 Owner (URL button → opens `OWNER_URL`)
- 💬 Support (URL button → opens `SUPPORT_URL`)

If `OWNER_URL` or `SUPPORT_URL` is empty, that button is hidden from the row entirely.

## 5. Test checklist

| # | Test | Expected |
|---|---|---|
| 1 | `/start` (no Force Join channels configured) | Main Welcome with Upload / Help / Owner / Support buttons |
| 2 | Fill `FORCE_JOIN_CHANNELS` in the config, push, re-import, `/start` | Force Join interface, only un-joined channels, 2-column buttons, Verify row |
| 3 | Join the channels → press **Verify** | Partial interface updates (joined ones disappear); when all joined → separate success message → Main Welcome |
| 4 | `/start` again | Straight to Main Welcome (no Force Join screen) |
| 5 | Leave a channel → `/start` | Force Join interface again (fresh check) |
| 6 | Send one file | "✅ File stored!" card with `t.me/bot?start=ID` |
| 7 | Send a 3-photo album | One "✅ Batch stored!" card; opening the link delivers 3 photos in the same order |
| 8 | Open the link from another account (joined everything) | Original file(s) delivered, no "Forwarded from" |
| 9 | Not-yet-joined account opens a link | Force Join first, file delivered automatically after Verify |
| 10 | Tap **👤 Owner** | Telegram opens `OWNER_URL` directly (no in-bot screen) |
| 11 | Tap **💬 Support** | Telegram opens `SUPPORT_URL` directly (no in-bot screen) |
| 12 | Owner: `/broadcast` → send text → 🚀 Send Now | Delivery + completion summary |
| 13 | User: `/broadcast` | No response (owner only — silently ignored) |
| 14 | Send random text like "hello" or "/set fj_channels …" | **No reply** (V2: silent return). No "😅 Something went wrong…" cascade. |

## 6. Recommended after setup

- Send `/start` once after **every** Git Import — it re-applies any config change (also automatic for every user's `/start`).
- Review `AUTO_STORE: false` in the config if you want uploads **only** after pressing ⬆️ Upload Files (default: media sent directly is stored too).
- Keep `GATE_LINKS: true` so file links respect the Force Join gate (set `false` if links must work for everyone).
- Do not delete the `BBFS_META` records in the storage channel — they keep it self-describing (see [docs/RECOVERY.md](docs/RECOVERY.md)).

## Troubleshooting

| Symptom | Fix |
|---|---|
| Bot does not reply at all | Bot running? Commands imported? See app **Errors** screen. |
| `/start` shows nothing after Verify | The bot is probably **not admin** in a checked channel → make it admin. |
| "Link not found" for a fresh link | `BOT_USERNAME` wrong/missing in the config → fix it, push, import, `/start`. |
| File stored but link broken | `STORAGE_CHANNEL` mis-set → fix in the config; check the BBFS_META record exists in the channel. |
| Force Join screen never appears | `FORCE_JOIN_CHANNELS` still the placeholder entries pointing at `https://t.me/SpIcYxNeTwOrK` (the bot is not admin there) → replace them with your own channels where the bot is admin. |
| "😅 Something went wrong…" still appears | Genuine runtime error — check the app **Errors** screen for the failed command. V2 eliminated the most common trigger (unrecognized plain text), but real errors in any command still surface here. |
| Broadcast sends nothing | Recipient command restrictions or empty audience — see [docs/BROADCAST.md](docs/BROADCAST.md). |
