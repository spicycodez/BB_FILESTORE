/*CMD
command: *
help: Wildcard — receives all unmatched input: media (store), owner flows
need_reply: false
CMD*/

/**
 * * (wildcard) — receives every update not handled by a specific command,
 * including messages without text (photos, videos, documents, albums).
 *
 * Routing rules:
 *  1. Media while the OWNER is in broadcast mode  -> broadcast source save.
 *  2. Any media (upload mode OR auto-store on)    -> /up_single or
 *     /up_batch (albums detected via media_group_id).
 *  3. Auto-store disabled and not in upload mode  -> one short hint.
 *  4. Plain text in an active flow (upload / bcast) -> one short hint.
 *  5. ANY OTHER PLAIN TEXT                         -> SILENT RETURN.
 *
 * V2 CHANGE (the TCP-timeout fix):
 *   In V1, ANY unrecognized text (random words, mistyped commands, the
 *   old "/set fj_channels …" V1 syntax, etc.) was answered with a
 *   "👋 send /start…" hint via Api.sendMessage. If the BB→Telegram TCP
 *   connection was having a bad moment, that sendMessage timed out, the
 *   platform escalated to the "Unknown command" scenario, the friendly
 *   "😅 Something went wrong…" `!` error command ran, and that ALSO
 *   called Telegram — another timeout — and the user saw the cascade.
 *
 *   In V2 the wildcard SILENTLY RETURNS for any plain text that is not
 *   part of an active flow. No Api call is made, so no timeout, no
 *   "Unknown command" escalation, no error command. Media and active
 *   flows still work exactly as before — they are the only cases that
 *   actually need a Telegram reply.
 *
 * Private chats only — this bot is a file storage assistant, not a group bot.
 */

if (!chat || chat.chat_type !== "private") { return; }
if (!user) { return; }

// Raw Telegram message of this update (request exposes message fields;
// tgUpdate.message is the fallback).
var msg = null;
if (request && (request.message_id !== undefined || request.photo || request.document)) {
  msg = request;
} else if (tgUpdate && tgUpdate.message) {
  msg = tgUpdate.message;
}
if (!msg) { return; }

// V2.4: guarded reads — the wildcard runs for EVERY unmatched update
// (BB's "Unknown command" scenario); it must be the last command that
// can ever crash.
function safeGet(name, def) {
  try {
    var v = Bot.getProp(name, def);
    return (v === undefined || v === null) ? def : v;
  } catch (e) { return def; }
}

var owner   = String(safeGet("cfg_owner_id", "") || "");
var isOwner = owner !== "" && String(user.telegramid) === owner;
var mode    = { m: "none" };
try {
  var rawMode = Bot.getProp({ name: "u_mode", user_telegramid: user.telegramid, default_value: { m: "none" } });
  if (rawMode && rawMode.m) { mode = rawMode; }
} catch (eMode) { mode = { m: "none" }; }

// ------------------------------------------------------------------
// Media?
// ------------------------------------------------------------------
var isMedia = !!(msg.photo || msg.video || msg.document || msg.audio ||
                 msg.animation || msg.voice || msg.video_note || msg.sticker);

if (isMedia) {
  // 1. Owner broadcast content
  if (mode.m === "bcast" && isOwner) {
    Bot.setProp("bcast_src", {
      chat_id: chat.chatid,
      msg_id: msg.message_id,
      kind: "media"
    }, "json");
    Bot.setProp({ name: "u_mode", value: { m: "none" }, type: "json", user_telegramid: user.telegramid });
    Bot.runCommand("/bcast_confirm");
    return;
  }

  // 2. Storage upload (upload mode or auto-store enabled)
  var auto = safeGet("cfg_auto_store", { enabled: true });
  if (mode.m === "upload" || auto.enabled !== false) {
    var mgid = msg.media_group_id ? String(msg.media_group_id) : "";
    if (mgid) {
      // Album (media group): one link for the whole batch.
      Bot.runCommand("/up_batch", {
        mgid: mgid,
        src_chat_id: chat.chatid,
        src_msg_id: msg.message_id
      });
    } else {
      Bot.runCommand("/up_single", {
        src_chat_id: chat.chatid,
        src_msg_id: msg.message_id
      });
    }
    return;
  }

  // 3. Auto-store disabled and not in upload mode — one short hint.
  Api.sendMessage({
    chat_id: chat.chatid,
    text: "📤 ᴘʀᴇꜱꜱ ⬆️ ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ ɪɴ ᴛʜᴇ ᴍᴇɴᴜ ꜰɪʀꜱᴛ, ᴛʜᴇɴ ꜱᴇɴᴅ ʏᴏᴜʀ ꜰɪʟᴇ.",
    on_error: "/sys_ignore"
  });
  return;
}

// ------------------------------------------------------------------
// Plain text (a real command would not reach the wildcard)
//
// V2: only reply when the user is in an active flow. Otherwise SILENT
// RETURN — no Telegram API call, so no chance of a TCP-timeout cascade
// into the `!` error command.
// ------------------------------------------------------------------
if (mode.m === "bcast" && isOwner) {
  Api.sendMessage({
    chat_id: chat.chatid,
    text: "📡 ʏᴏᴜʀ ʙʀᴏᴀᴅᴄᴀꜱᴛ ꜱᴇꜱꜱɪᴏɴ ᴇxᴘɪʀᴇᴅ. ꜱᴇɴᴅ /broadcast ᴀɴᴅ ᴛʜᴇ ᴄᴏɴᴛᴇɴᴛ ᴀɢᴀɪɴ.",
    on_error: "/sys_ignore"
  });
  return;
}

if (mode.m === "upload") {
  Api.sendMessage({
    chat_id: chat.chatid,
    text: "📎 ᴡᴀɪᴛɪɴɢ ꜰᴏʀ ʏᴏᴜʀ ꜰɪʟᴇ — ꜱᴇɴᴅ ɪᴛ ɴᴏᴡ. ᴘʀᴇꜱꜱ 🏠 ᴍᴀɪɴ ᴍᴇɴᴜ ᴏʀ ꜱᴇɴᴅ /cancel ᴛᴏ ꜱᴛᴏᴘ.",
    on_error: "/sys_ignore"
  });
  return;
}

// V2: any other plain text (random words, mistyped commands, leftover
// V1 syntax like "/set fj_channels …") -> silently ignore. The user
// can always press a button or send /start to re-open the menu.
return;
