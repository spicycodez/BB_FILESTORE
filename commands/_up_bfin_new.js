/*CMD
command: /up_bfin_new
help: Internal — album link card fallback when the progress edit fails
need_reply: false
CMD*/

/**
 * /up_bfin_new — on_error fallback for the album link card edit. The
 * progress message is gone (user deleted it), so send the card fresh.
 * bb_options: { dest, text, markup }
 */

if (!options || !options.bb_options) { return; }
var bb = options.bb_options;

Api.sendMessage({
  chat_id: bb.dest,
  text: bb.text || "✅ ʙᴀᴛᴄʜ ꜱᴛᴏʀᴇᴅ.",
  parse_mode: "HTML",
  disable_web_page_preview: true,
  reply_markup: bb.markup || undefined,
  on_error: "/sys_ignore"
});
