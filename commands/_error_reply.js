/*CMD
command: !
help: Friendly error response for private-chat failures
need_reply: false
CMD*/

/**
 * ! — the special error command. Bots.Business shows this instead of a
 * raw error when a command fails in a private chat. Keep it short and
 * dependable — never repeat the original request here.
 *
 * V2: deliberately sent as PLAIN TEXT (no parse_mode, no entities) so a
 * malformed HTML string can never be the reason the `!` command itself
 * fails and disappears. The message is the same small-caps style as the
 * rest of the bot.
 */

try {
  Bot.sendMessage(
    "😅 ꜱᴏᴍᴇᴛʜɪɴɢ ᴡᴇɴᴛ ᴡʀᴏɴɢ ᴏɴ ᴍʏ ꜱɪᴅᴇ. ᴘʟᴇᴀꜱᴇ ᴛʀʏ ᴀɢᴀɪɴ — ᴏʀ ꜱᴇɴᴅ /start ᴛᴏ ʀᴇᴏᴘᴇɴ ᴛʜᴇ ᴍᴇɴᴜ."
  );
} catch (e) {
  // The backend avoids recursively showing another error response when
  // `!` itself fails, so a broken error command produces no useful chat
  // message. Do nothing — the user can always send /start.
}
