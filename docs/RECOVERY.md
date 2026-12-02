# Recovery — the storage channel is the source of truth

## Model

| Layer | Role | Loss impact |
|---|---|---|
| Storage channel | Source of truth: media + `BBFS_META v1` record per entry | Files themselves are gone |
| Bots.Business DB | Fast lookup cache (`fs_idx:<ID>` properties + `fs_index` list) | Links stop resolving |

The bot writes every upload into a **private Telegram channel** and keeps a per-file index property in the Bots.Business database for instant link lookups. The channel copy is permanent and self-describing; the index is a rebuildable cache.

> Note: the previous owner maintenance commands (`/backup`, `/restore_start`, `/rebuild`, `/admin`) were removed on purpose — this build has zero in-bot configuration and only one owner command (`/broadcast`). The recovery knowledge below stays valid; the old tool code remains in the repository's git history if a rebuild tool is ever wanted again.

## BBFS_META v1 — metadata in the channel

Every upload writes a text record into the storage channel as a **reply to the copied media**:

```
📦 BBFS_META v1
id: X7K92P
type: batch
files: 3
msgs: 101,102,103
by: 555000111
date: 2026-12-02T05:00:00.000Z
```

This keeps the channel self-describing: even with a lost BB database, the metadata documents every entry (ID, type, file count, storage message ids, uploader, date).

## What is automatically safe

- **Files** live in the Telegram channel — deleting the bot, the BB database or re-importing the repo never touches them.
- **New uploads** after any incident are indexed normally again as soon as the bot runs.

## What can break

The `fs_idx:<ID>` properties are the only place that maps a shareable link ID to storage message ids. If the BB database is wiped (bot deleted, platform data reset), old `t.me/bot?start=ID` links stop resolving while the media stays safe in the channel.

## Honest limitation (documented by design)

The Telegram **Bot API does not give bots channel-history access** — a bot cannot enumerate past channel posts, so a fully automated one-click index rebuild is impossible on Bots.Business. What works:

- **Live capture**: once the bot is admin in the channel it sees new posts going forward, so any entry created after the bot became admin is already indexed normally.
- **Assisted rebuild**: export the channel (e.g. with a desktop client, chat export, or by scrolling manually), collect the `BBFS_META` records, convert them to index properties `fs_idx:<id> = {t, m, n, by, ts, dl}` (the record format above maps 1:1) and write them back — e.g. by temporarily re-adding the old restore command from the repository's git history.

## Recommendations

1. Do not delete old `BBFS_META` records from the storage channel.
2. Keep the storage channel private and the bot's admin list minimal.
3. If the index is precious to you, export the `fs_index` list periodically from the app (or re-add the historical `/backup` command from git history) — the format is plain JSON and stable.
