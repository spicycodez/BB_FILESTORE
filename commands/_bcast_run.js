/*CMD
command: /bcast_run
help: Owner — create the Bot.runAll broadcast task
need_reply: false
CMD*/

/**
 * /bcast_run — owner only. Creates the platform broadcast task:
 * Bot.runAll({command: "/bcast_item", for_chats: "private-chats", ...}).
 *
 * The recipient command may NOT use Bot.run/Bot.runCommand/HTTP inside a
 * runAll task — /bcast_item only calls Api.copyMessage, which is allowed.
 * Progress is reported by /bcast_report (scheduled) using the task status
 * and the ok/error counters written by /bstat.
 */

if (!chat || chat.chat_type !== "private") { return; }

var OWNER = String(Bot.getProp("cfg_owner_id", "") || "");
if (!OWNER || !user || String(user.telegramid) !== OWNER) { return; }

var src = Bot.getProp("bcast_src", null);
if (!src || !src.chat_id || !src.msg_id) {
  Bot.sendMessage("ɴᴏᴛʜɪɴɢ ᴛᴏ ʙʀᴏᴀᴅᴄᴀꜱᴛ — ᴜꜱᴇ 📡 ʙʀᴏᴀᴅᴄᴀꜱᴛ ꜰɪʀꜱᴛ.", { parse_mode: "HTML" });
  return;
}

// Fresh counters for this run (JSON objects — avoids the 0/false default
// gotcha of property reads).
Bot.setProp("bstat_ok", { n: 0 }, "json");
Bot.setProp("bstat_err", { n: 0 }, "json");

var markup = Bot.getProp("cfg_bcast_buttons", null);

Bot.runAll({
  command: "/bcast_item",
  for_chats: "private-chats",
  options: {
    src_chat_id: src.chat_id,
    src_msg_id: src.msg_id,
    markup: markup || null
  },
  on_create: "/bcast_created"
});

Bot.setProp("bcast_src", null);
Bot.setProp({
  name: "u_mode",
  value: { m: "none" },
  type: "json",
  user_telegramid: user.telegramid
});

Bot.sendMessage(
  "🚀 <b>ʙʀᴏᴀᴅᴄᴀꜱᴛ ᴛᴀꜱᴋ ᴄʀᴇᴀᴛᴇᴅ.</b>\n\n" +
  "ᴅᴇʟɪᴠᴇʀʏ ɪꜱ ʀᴜɴɴɪɴɢ ɪɴ ᴛʜᴇ ʙᴀᴄᴋɢʀᴏᴜɴᴅ. ᴀ ꜱᴜᴍᴍᴀʀʏ ᴡɪʟʟ ꜰᴏʟʟᴏᴡ ᴡʜᴇɴ ᴛʜᴇ " +
  "ᴛᴀꜱᴋ ꜰɪɴɪꜱʜᴇꜱ (ᴄʜᴇᴄᴋ ᴛʜᴇ ʙʀᴏᴀᴅᴄᴀꜱᴛꜱ ꜱᴄʀᴇᴇɴ ꜰᴏʀ ʟɪᴠᴇ ᴘʀᴏɢʀᴇꜱꜱ).",
  { parse_mode: "HTML" }
);
