/*CMD
command: /bcast_confirm
help: Owner — confirm the saved broadcast content before sending
need_reply: false
CMD*/

/**
 * /bcast_confirm — owner only. Shows what will be sent and to how many
 * users, with Send Now / Cancel buttons. Cancel routes to /cancel, which
 * clears the saved broadcast source and the broadcast mode.
 */

if (!chat || chat.chat_type !== "private") { return; }

var OWNER = String(Bot.getProp("cfg_owner_id", "") || "");
if (!OWNER || !user || String(user.telegramid) !== OWNER) { return; }

var src = Bot.getProp("bcast_src", null);
if (!src || !src.chat_id || !src.msg_id) {
  Bot.sendMessage("ɴᴏᴛʜɪɴɢ ᴛᴏ ʙʀᴏᴀᴅᴄᴀꜱᴛ — ꜱᴇɴᴅ /broadcast ꜰɪʀꜱᴛ.",
    { parse_mode: "HTML" });
  return;
}

var usersCount = 0;
try {
  var users = new List({ name: "fs_users" });
  if (users.exist) { usersCount = users.count || 0; }
} catch (eU) { }

var kindLabel = src.kind === "media" ? "ᴍᴇᴅɪᴀ ᴍᴇꜱꜱᴀɢᴇ (ᴄᴀᴘᴛɪᴏɴ ᴘʀᴇꜱᴇʀᴠᴇᴅ)" : "ᴛᴇxᴛ ᴍᴇꜱꜱᴀɢᴇ";

Api.sendMessage({
  chat_id: chat.chatid,
  text:
    "📡 <b>ʙʀᴏᴀᴅᴄᴀꜱᴛ ʀᴇᴀᴅʏ</b>\n\n" +
    "• ᴄᴏɴᴛᴇɴᴛ: <b>" + kindLabel + "</b>\n" +
    "• ʀᴇɢɪꜱᴛᴇʀᴇᴅ ᴜꜱᴇʀꜱ: <b>~" + usersCount + "</b>\n" +
    "• ᴅᴇʟɪᴠᴇʀʏ: ᴇᴠᴇʀʏ ᴋɴᴏᴡɴ ᴘʀɪᴠᴀᴛᴇ ᴄʜᴀᴛ (Bot.runAll ᴛᴀꜱᴋ)\n" +
    "• ᴍᴏᴅᴇ: copyMessage — ɴᴏ \"ꜰᴏʀᴡᴀʀᴅᴇᴅ ꜰʀᴏᴍ\" ʟᴀʙᴇʟ\n\n" +
    "ʀᴇᴀᴅʏ ᴛᴏ ꜱᴇɴᴅ?",
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: [
    [
      { text: "🚀 ꜱᴇɴᴅ ɴᴏᴡ",  callback_data: "/bcast_run" , style: "primary"},
      { text: "✖️ ᴄᴀɴᴄᴇʟ",    callback_data: "/cancel" , style: "primary"}
    ]
  ]},
  on_error: "/sys_ignore"
});
