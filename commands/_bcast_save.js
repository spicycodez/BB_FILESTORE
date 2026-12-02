/*CMD
command: /bcast_save
help: Owner — receive the broadcast content (Wait for answer)
need_reply: true
CMD*/

/**
 * /bcast_save — owner only, Wait for answer ON. Runs AFTER the owner
 * sends the broadcast content. The reply can be text (available as
 * `message`) or media (available through request / tgUpdate).
 *
 * Saves the source reference bcast_src = { chat_id, msg_id, kind } and
 * opens the confirmation card (/bcast_confirm).
 */

if (!chat || chat.chat_type !== "private") { return; }

var OWNER = String(Bot.getProp("cfg_owner_id", "") || "");
if (!OWNER || !user || String(user.telegramid) !== OWNER) { return; }

var msg = null;
if (request && request.message_id !== undefined) {
  msg = request;
} else if (tgUpdate && tgUpdate.message) {
  msg = tgUpdate.message;
}

var isMedia = !!(msg && (msg.photo || msg.video || msg.document || msg.audio ||
                         msg.animation || msg.voice || msg.video_note || msg.sticker));
var hasText = typeof message === "string" && message.length > 0;

if (!isMedia && !hasText) {
  Bot.sendMessage("⚠️ ꜱᴇɴᴅ ᴛʜᴇ ʙʀᴏᴀᴅᴄᴀꜱᴛ ᴄᴏɴᴛᴇɴᴛ ɴᴏᴡ — ᴀɴʏ ᴍᴇꜱꜱᴀɢᴇ. /cancel ᴛᴏ ᴀʙᴏʀᴛ.",
    { parse_mode: "HTML" });
  Bot.runCommand("/bcast_save"); // re-arm the wait
  return;
}

Bot.setProp("bcast_src", {
  chat_id: chat.chatid,
  msg_id: (msg && msg.message_id) ? msg.message_id : (request && request.message_id),
  kind: isMedia ? "media" : "text"
}, "json");

Bot.setProp({
  name: "u_mode",
  value: { m: "none" },
  type: "json",
  user_telegramid: user.telegramid
});

Bot.runCommand("/bcast_confirm");
