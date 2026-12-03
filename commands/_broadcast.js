/*CMD
command: /broadcast
help: Owner — broadcast a message to every user: /broadcast, then send the content
need_reply: false
CMD*/

/**
 * /broadcast — THE one owner command. There is no admin panel, no
 * /set, no /setup — the owner talks to the bot for exactly one thing:
 * sending a broadcast.
 *
 * Flow:
 *   1. Owner check (cfg_owner_id comes from the CONFIG block in
 *      commands/_config.js).
 *   2. Sets broadcast mode and explains what to send.
 *   3. Arms /bcast_save (Wait for answer): the owner's NEXT message —
 *      text, photo with caption, video, document, anything — becomes
 *      the broadcast content.
 *   4. /bcast_confirm shows a preview with 🚀 Send Now / Cancel.
 *   5. /bcast_run creates the Bot.runAll task; every user gets a clean
 *      copyMessage (no "Forwarded from" label); /bcast_report sends the
 *      completion summary to the owner.
 *
 * Send /cancel at any point before confirming to abort.
 */

if (!chat || chat.chat_type !== "private") { return; }
if (!user) { return; }

var OWNER = String(Bot.getProp("cfg_owner_id", "") || "");

if (!OWNER) {
  // Configuration from code has not been applied yet (no /start since
  // the last import). Apply it now, then ask the owner to retry once.
  Bot.runCommand("/config", {});
  Bot.sendMessage(
    "⚙️ ᴄᴏɴꜰɪɢᴜʀᴀᴛɪᴏɴ ʟᴏᴀᴅᴇᴅ ꜰʀᴏᴍ ᴄᴏᴅᴇ. ꜱᴇɴᴅ /broadcast ᴀɢᴀɪɴ.",
    { parse_mode: "HTML" }
  );
  return;
}

if (String(user.telegramid) !== OWNER) { return; } // owner only — silently

Bot.setProp({
  name: "u_mode",
  value: { m: "bcast" },
  type: "json",
  user_telegramid: user.telegramid
});

Bot.sendMessage(
  "📡 <b>ʙʀᴏᴀᴅᴄᴀꜱᴛ</b>\n\n" +
  "ꜱᴇɴᴅ ᴍᴇ ᴛʜᴇ ᴄᴏɴᴛᴇɴᴛ ᴛᴏ ʙʀᴏᴀᴅᴄᴀꜱᴛ ɴᴏᴡ — ᴛᴇxᴛ, ᴘʜᴏᴛᴏ ᴡɪᴛʜ ᴄᴀᴘᴛɪᴏɴ, " +
  "ᴠɪᴅᴇᴏ, ᴅᴏᴄᴜᴍᴇɴᴛ… ᴀɴʏᴛʜɪɴɢ.\n\n" +
  "• ɪᴛ ᴡɪʟʟ ʙᴇ <b>ᴄᴏᴘɪᴇᴅ</b> ᴛᴏ ᴇᴠᴇʀʏ ʀᴇɢɪꜱᴛᴇʀᴇᴅ ᴜꜱᴇʀ " +
  "(ɴᴏ \"ꜰᴏʀᴡᴀʀᴅᴇᴅ ꜰʀᴏᴍ\" ʟᴀʙᴇʟ)\n" +
  "• ʏᴏᴜ ᴡɪʟʟ ꜱᴇᴇ ᴀ ᴘʀᴇᴠɪᴇᴡ ᴡɪᴛʜ ᴛʜᴇ ᴜꜱᴇʀ ᴄᴏᴜɴᴛ ʙᴇꜰᴏʀᴇ ɪᴛ ɪꜱ ꜱᴇɴᴛ\n" +
  "• ꜱᴇɴᴅ /cancel ᴛᴏ ᴀʙᴏʀᴛ",
  { parse_mode: "HTML" }
);

// Wait for the owner's next message (any type).
Bot.runCommand("/bcast_save");
