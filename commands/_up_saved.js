/*CMD
command: /up_saved
help: Internal — copy succeeded: write index, metadata record, send link card
need_reply: false
CMD*/

/**
 * /up_saved — Api on_result callback of the storage copyMessage for a
 * SINGLE file. options.result is the new storage message id, options
 * .bb_options carries { uid, tid, dest, kind, t0 }.
 *
 * Writes:
 *   - index property fs_idx:<uid> (attached to List "fs_index")
 *   - a BBFS_META v1 record into the storage channel (reply to the copy)
 *     -> the channel itself stays the source of truth, enabling manual
 *        recovery (see docs/RECOVERY.md)
 * Sends the shareable link card to the user.
 */

if (!options || !options.bb_options) { return; }
var bb = options.bb_options;

// Telegram copyMessage returns a plain MessageId (integer); be tolerant
// in case the backend ever wraps it.
var mid = 0;
if (typeof options.result === "number") {
  mid = options.result;
} else if (options.result && typeof options.result.message_id === "number") {
  mid = options.result.message_id;
}
if (!mid) {
  Bot.run({
    command: "/send_fail",
    user_telegramid: bb.tid,
    options: { dest: bb.dest, what: "ᴛʜᴇ ꜰɪʟᴇ (ꜱᴛᴏʀᴀɢᴇ ᴄᴏᴘʏ ꜰᴀɪʟᴇᴅ)" }
  });
  return;
}

var storage = Bot.getProp("cfg_storage_channel", "");

// ------------------------------------------------------------------
// Index entry (fast lookup cache) — attached to the fs_index list
// ------------------------------------------------------------------
var rec = {
  t: "single",
  m: [mid],
  n: 1,
  by: bb.tid,
  ts: bb.t0 || Date.now(),
  dl: 0
};
Bot.setProp({
  name: "fs_idx:" + bb.uid,
  value: rec,
  type: "json",
  list: "fs_index"
});

// ------------------------------------------------------------------
// Metadata record inside the storage channel (rebuildable source of truth)
// ------------------------------------------------------------------
if (storage) {
  var meta = "📦 BBFS_META v1\n" +
    "id: " + bb.uid + "\n" +
    "type: single\n" +
    "files: 1\n" +
    "msgs: " + mid + "\n" +
    "by: " + bb.tid + "\n" +
    "date: " + new Date().toISOString();
  Api.sendMessage({
    chat_id: storage,
    text: meta,
    reply_to_message_id: mid,
    on_error: "/sys_ignore"
  });
}

// ------------------------------------------------------------------
// Link card
// ------------------------------------------------------------------
var uname = String(Bot.getProp("cfg_bot_username", "") || "");
var link  = uname ? ("https://t.me/" + uname + "?start=" + bb.uid) : "";

var text =
  "✅ <b>ꜰɪʟᴇ ꜱᴛᴏʀᴇᴅ!</b>\n\n" +
  "🆔 ɪᴅ: <code>" + bb.uid + "</code>\n" +
  (link ? "🔗 ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ:\n" + link
        : "⚠️ ʙᴏᴛ ᴜꜱᴇʀɴᴀᴍᴇ ɴᴏᴛ ꜱᴇᴛ — ᴛʜᴇ ᴏᴡɴᴇʀ ᴍᴜꜱᴛ ꜱᴇᴛ BOT_USERNAME ɪɴ commands/_config.js.");

var rows = [];
if (link) {
  rows.push([{ text: "🔗 ᴏᴘᴇɴ ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ", url: link }]);
}
rows.push([
  { text: "⬆️ ᴜᴘʟᴏᴀᴅ ᴍᴏʀᴇ", callback_data: "/menu_view upload" },
  { text: "🏠 ᴍᴀɪɴ ᴍᴇɴᴜ",   callback_data: "/menu_view home" }
]);

Api.sendMessage({
  chat_id: bb.dest,
  text: text,
  parse_mode: "HTML",
  disable_web_page_preview: true,
  reply_markup: { inline_keyboard: rows },
  on_error: "/sys_ignore"
});
