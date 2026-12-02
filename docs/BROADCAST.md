# Broadcast

The owner broadcast sends **one message** (text, photo+caption, video, document — anything) to all users as a **copy**, without the “Forwarded from” label. It is the **only** owner action available inside the bot — there is no admin panel.

Entry points for the owner:

- `/broadcast` — the owner command
- menu → **Owner** section → **📡 Broadcast** button (visible to the owner only)

## Flow

```
/broadcast  (or the 📡 Broadcast button)
             │  owner check (cfg_owner_id ← CONFIG.OWNER_ID)
             │  mode = bcast, prompt
             ▼
        owner sends content
             │  /bcast_save (Wait for answer; wildcard route covers media)
             ▼
        bcast_src = {chat_id, msg_id, kind}
             ▼
        /bcast_confirm  — recipients preview + [🚀 Send Now] [✖ Cancel]
             ▼ /bcast_run
        Bot.runAll({command: "/bcast_item", for_chats: "private-chats",
                    options: {src_chat_id, src_msg_id, markup}, on_create})
             ▼                     ▼
   /bcast_item (per chat)     /bcast_created — task id stored,
   Api.copyMessage(...)       /bcast_report scheduled (+60 s, labelled)
             │
        /bstat counters (ok / error)
             ▼
   /bcast_report — polls RunAllTask status every 60 s (max 20 tries)
             ▼
   "📡 Broadcast completed — ✅ ~delivered · ❌ ~failed · status" to the owner
```

## Content rules

- The content message is saved by **reference** (`chat_id` + `message_id`) and copied per user — captions, media and formatting survive; no forward attribution.
- Attach shared inline buttons to every copy via the `BROADCAST_BUTTONS` constant in [`commands/_config.js`](../commands/_config.js), e.g. `[[{"text":"Visit","url":"https://example.com"}]]`.
- The owner can attach buttons directly to the content message only if they control a bot that sends it — for normal usage configure `BROADCAST_BUTTONS`.

## Platform restrictions honored

- The `Bot.runAll` recipient command (`/bcast_item`) contains **no** `Bot.run` / `Bot.runCommand` / `HTTP` calls — the backend rejects those inside broadcast tasks.
- Task creation is guarded twice: the entry commands check the owner, and `/bcast_run` re-checks the owner.
- `on_create` stores the task id; the summary comes from `/bcast_report`, never from recursive broadcasting (no task creates another task).

## Accuracy of the summary

Delivery counters are incremented per copy result (`/bstat`). Because many copies run in parallel, read-modify-write increments are **approximate**. The completion message states this explicitly; the app's **Broadcasts** screen shows the exact processed/delivered/excluded numbers. Blocked chats and other ineligible destinations are excluded by the platform's eligibility rules before `/bcast_item` runs.

## Cancel

- Before sending: `✖️ Cancel` on the preview (or `/cancel`) clears the saved source and the broadcast mode.
- After the task is created it cannot be aborted from BJS — it finishes on its own and the summary still arrives.
- `/cancel` exits the content-collection wait at any time.
