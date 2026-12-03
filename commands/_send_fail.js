/*CMD
command: /send_fail
help: Internal — friendly message when a storage copy/delivery fails
need_reply: false
CMD*/

/**
 * /send_fail — shared on_error handler for storage copies and deliveries.
 * bb_options: { dest, what }
 */

if (!options || !options.bb_options) { return; }
var bb = options.bb_options;

Api.sendMessage({
  chat_id: bb.dest,
  text: "⚠️ ᴛʜᴇʀᴇ ᴡᴀꜱ ᴀ ᴘʀᴏʙʟᴇᴍ ᴅᴇʟɪᴠᴇʀɪɴɢ " + (bb.what || "ʏᴏᴜʀ ꜰɪʟᴇ") +
        ". ɪᴛ ᴍᴀʏ ʜᴀᴠᴇ ʙᴇᴇɴ ʀᴇᴍᴏᴠᴇᴅ ꜰʀᴏᴍ ꜱᴛᴏʀᴀɢᴇ.",
  on_error: "/sys_ignore"
});
