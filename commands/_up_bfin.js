/*CMD
command: /up_bfin
help: Internal — finalize an album: index + metadata + ONE link for the batch
need_reply: false
CMD*/

/**
 * /up_bfin — labelled scheduled finalizer for album batches.
 * options: { key } (the fs_pend:<tid>:<mgid> property name).
 *
 * Runs 3 seconds after the last album item. If new items keep arriving
 * (updated refreshed recently) it reschedules itself, up to a bounded
 * number of tries. On finalize:
 *   - items are sorted by their SOURCE message id -> original order kept
 *   - one index entry fs_idx:<uid> (List "fs_index")
 *   - one BBFS_META v1 record in the storage channel (reply to item 1)
 *   - the progress message is EDITED into the link card (one message UX)
 */

if (!options || !options.key) { return; }
var key = options.key;

var p = Bot.getProp(key, null);
if (!p) { return; } // nothing pending (already finalized / cleared)

// ------------------------------------------------------------------
// Still receiving? Re-arm.
// ------------------------------------------------------------------
var quietFor = Date.now() - (p.updated || p.t0 || Date.now());
if (quietFor < 2500 && (p.fin_tries || 0) < 30) {
  p.fin_tries = (p.fin_tries || 0) + 1;
  Bot.setProp(key, p, "json");
  Bot.clearRunAfter({ label: "bfin:" + key });
  Bot.run({
    command: "/up_bfin",
    run_after: 3,
    label: "bfin:" + key,
    options: { key: key }
  });
  return;
}

if (!p.msgs || !p.msgs.length) {
  Bot.setProp(key, null);
  return;
}

// ------------------------------------------------------------------
// Restore original order (sort by source message id)
// ------------------------------------------------------------------
p.msgs.sort(function (a, b) { return (a.s || 0) - (b.s || 0); });
var mids = [];
for (var i = 0; i < p.msgs.length; i++) {
  if (p.msgs[i] && p.msgs[i].c) { mids.push(p.msgs[i].c); }
}
if (!mids.length) {
  Bot.setProp(key, null);
  return;
}

// ------------------------------------------------------------------
// Unique ID + index entry
// ------------------------------------------------------------------
function makeId(len) {
  var CH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var seed = "" + Date.now() + "|" + Math.random() + "|" + key + "|" + Math.random();
  var hex = "";
  try {
    hex = CryptoJS.MD5(seed).toString();
  } catch (eNoCrypto) {
    for (var k = 0; k < 32; k++) {
      hex += Math.floor(Math.random() * 16).toString(16);
    }
  }
  var out = "";
  for (var j = 0; j < len; j++) {
    var v = parseInt(hex.substr(j * 2, 2), 16);
    if (isNaN(v)) { v = 0; }
    out += CH.charAt(v % CH.length);
  }
  return out;
}

var uid = "";
for (var attempt = 0; attempt < 10; attempt++) {
  uid = makeId(6);
  if (!Bot.getProp("fs_idx:" + uid, null)) { break; }
}

var rec = {
  t: "batch",
  m: mids,
  n: mids.length,
  by: p.tid,
  ts: p.t0 || Date.now(),
  dl: 0
};
Bot.setProp({
  name: "fs_idx:" + uid,
  value: rec,
  type: "json",
  list: "fs_index"
});

// ------------------------------------------------------------------
// Metadata record (source of truth in the storage channel)
// ------------------------------------------------------------------
var storage = Bot.getProp("cfg_storage_channel", "");
if (storage) {
  var meta = "📦 BBFS_META v1\n" +
    "id: " + uid + "\n" +
    "type: batch\n" +
    "files: " + mids.length + "\n" +
    "msgs: " + mids.join(",") + "\n" +
    "by: " + p.tid + "\n" +
    "date: " + new Date().toISOString();
  Api.sendMessage({
    chat_id: storage,
    text: meta,
    reply_to_message_id: mids[0],
    on_error: "/sys_ignore"
  });
}

// ------------------------------------------------------------------
// Link card — edit the progress message, fallback: new message
// ------------------------------------------------------------------
var uname = String(Bot.getProp("cfg_bot_username", "") || "");
var link  = uname ? ("https://t.me/" + uname + "?start=" + uid) : "";

var text =
  "✅ <b>ʙᴀᴛᴄʜ ꜱᴛᴏʀᴇᴅ!</b>\n\n" +
  "🗂 ꜰɪʟᴇꜱ: <b>" + mids.length + "</b> (ᴅᴇʟɪᴠᴇʀᴇᴅ ɪɴ ᴛʜᴇ ᴏʀɪɢɪɴᴀʟ ᴏʀᴅᴇʀ)\n" +
  "🆔 ɪᴅ: <code>" + uid + "</code>\n" +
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
var markup = { inline_keyboard: rows };

if (p.prog) {
  Api.editMessageText({
    chat_id: p.dest,
    message_id: p.prog,
    text: text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: markup,
    on_error: "/up_bfin_new",
    bb_options: { dest: p.dest, text: text, markup: markup }
  });
} else {
  Api.sendMessage({
    chat_id: p.dest,
    text: text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: markup,
    on_error: "/sys_ignore"
  });
}

// Release the pending record.
Bot.setProp(key, null);
