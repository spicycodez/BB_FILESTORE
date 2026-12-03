# Architecture

## Principles

1. **Telegram storage channel = source of truth.** Every upload is a real media message in a private channel, followed by a `BBFS_META v1` record (a reply to the media) that documents the entry.
2. **Bots.Business DB = fast cache.** One `fs_idx:<ID>` property per upload (attached to the `fs_index` list) makes link lookups instant; the channel copy keeps everything recoverable.
3. **Everything asynchronous.** Bots.Business Api calls never return results inline — every continuation lives in `on_result` / `on_error` callback commands with context passed through `bb_options`.

## Command map

```
                      ┌────────────── USER FLOW ──────────────┐
 /start ─┬─ register user, reset mode, capture payload
         └─▶ /config ── apply code config when changed
                 ├─ payload, gate off ──▶ /get_files (scheduled) ─▶ copyMessage back
                 ├─ payload, gate on  ──▶ u_pend_deliv ─┐
                 └─ no payload        ──▶ /fj_check (scheduled) ─▶ getChatMember × N
                                           │        │ on_result/on_error
                                           │   /fj_checked (slot write,
                                           │    re-arm 2s render)
                                           ▼
                                      /fj_render ──┬─ unjoined ─▶ Force Join UI
                                                   │              (2 cols + Verify row)
                                                   └─ all joined ─▶ (verify: success msg)
                                                                    Main Welcome
                                                                    + pending delivery

 * (wildcard) ─┬─ media + media_group_id ─▶ /up_batch ─▶ copyMessage ─▶ /up_bcopied
               │                                              (re-arm 3s /up_bfin)
               │                             /up_bfin ─▶ sort by source id ─▶ fs_idx:<ID>
               │                                       ─▶ BBFS_META ─▶ link card (edit progress)
               ├─ media solo ─▶ /up_single ─▶ copyMessage ─▶ /up_saved ─▶ fs_idx:<ID>
               │                                             ─▶ BBFS_META ─▶ link card
               ├─ media in bcast mode (owner) ─▶ bcast_src ─▶ /bcast_confirm
               └─ text ──▶ hints

 Menu buttons ─▶ /menu_view <section> ─▶ edit ONE message (caption/text + markup)
 Owner        ─▶ /broadcast ─▶ /bcast_save ─▶ /bcast_confirm ─▶ /bcast_run ─▶ /bcast_item
                                          (Bot.runAll)     + /bstat · /bcast_created ·
                                                           /bcast_report summary
 Config       ─▶ /config — the CONFIG block in commands/_config.js, diff-applied on /start
```

## Data model

| Store | Key | Value |
|---|---|---|
| Index (cache) | `fs_idx:<ID>` | `{t, m: [storage message ids], n, by, ts, dl}` |
| Pending album | `fs_pend:<tid>:<mgid>` | `{msgs: [{s: srcId, c: copiedId}], dest, tid, t0, updated, prog, fin_tries}` |
| Membership slots | `fjs:<tid>:<i>`, `fjt:<tid>` | short-lived check state |
| Lists | `fs_users`, `fs_index` | registered users; all index entries (enumerable) |
| Channel | media message + reply | media + `BBFS_META v1` text record |

### Unique ID

6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`). Entropy comes from `CryptoJS.MD5` over a mix of `Date.now()`, `Math.random()` and the user ID, with a collision check against the index (10 attempts). IDs are case-normalized on lookup and validated against `^[A-Z0-9]{5,8}$` before any property access.

## Album (media group) strategy

Telegram sends an album as several messages sharing one `media_group_id`; there is no “album complete” event, so the bot uses **labelled scheduling**:

1. Each item is copied to the storage channel immediately; the copy callback appends `{source id, copied id}` to the pending record.
2. Every callback re-arms the labelled finalizer: `Bot.clearRunAfter({label}) + Bot.run({run_after: 3, label})` — the batch is finalized exactly 3 seconds after the **last** item.
3. The finalizer sorts items by their **source message id** → original order is guaranteed even when copy results arrive out of order, then writes one index entry + one metadata record and edits the “Album received…” progress message into the link card (fallback: fresh card).

A bounded retry counter (`fin_tries ≤ 30`) stops pathological rescheduling.

## Membership check strategy

`getChatMember` is asynchronous, so `/fj_check` fires N checks in parallel; each result writes a slot property and re-arms the labelled render (`/fj_render`, 2 s after the last callback). A 6-second backstop covers lost callbacks; `/fj_render` itself waits (bounded) for missing slots. **Unknown/error states count as NOT joined** — a failing check can never grant access.

## Self-updating interfaces

Every interface message (Main Welcome, Force Join) is tracked in a user-scoped property (`u_menu_msg`, `u_fj_msg`). Navigation **edits** the tracked message (`editMessageCaption` for photo kinds, `editMessageText` for text kinds) and falls back to a fresh message on failure (`/menu_fallback`, `/fj_fallback`). A fresh `/start` deletes the stale menu and opens a new one.

## Configuration engine

`/config` holds the whole `CONFIG` block (owner ID, storage channel, bot username, Force Join channels, photos, texts, switches). It is invoked by `/start` as a chained command: by the time it routes the interface decision, all derived `cfg_*` properties are guaranteed applied — even on the very first `/start` after a Git Import. The diff (`cfg_config_stamp` fingerprint — V2.4: a plain string, never json-typed) makes re-application cost one property read when nothing changed. Interface decisions themselves are **scheduled** (`Bot.run` with `run_after`), so command chains stay shallow.

## Broadcast

`Bot.runAll({command: "/bcast_item", for_chats: "private-chats"})` — the platform-owned task copies the owner's saved message into every eligible private chat. Counters (`/bstat`) and a scheduled status reporter (`/bcast_report` reading `RunAllTask.status`) produce the completion summary. See [BROADCAST.md](BROADCAST.md).

## Error handling

- Every Api call that matters has an `on_error` route (`/send_fail`, `/fj_fallback`, `/menu_fallback`, `/up_bfin_new`, `/sys_ignore`).
- The special `!` command replaces raw private-chat errors with a friendly message.
- Failed deliveries tell the user what happened without exposing internals.
- Copy results are shape-tolerant (`options.result` may be a number or a message object).
