/*CMD
command: /up_single
help: Internal — copy one file into the storage channel and mint a link
need_reply: false
CMD*/

/**
 * /up_single — internal. Called by the wildcard for media WITHOUT
 * media_group_id. options: { src_chat_id, src_msg_id }.
 *
 * Pipeline (async on Bots.Business):
 *   1. Generate a unique 6-char file ID (collision-checked).
 *   2. Api.copyMessage -> private storage channel (no "Forwarded from"
 *      label). Result lands in /up_saved, failures in /send_fail.
 *   3. /up_saved writes the index property, posts a BBFS_META record
 *      into the storage channel and sends the shareable link card.
 */

if (!chat || chat.chat_type !== "private") { return; }
if (!user) { return; }

var o = options || {};
var srcChat = o.src_chat_id || chat.chatid;
var srcMsg  = o.src_msg_id || (request && request.message_id);
if (!srcMsg) { return; }

var storage = Bot.getProp("cfg_storage_channel", "");
if (!storage) {
  Api.sendMessage({
    chat_id: chat.chatid,
    text: "⚙️ ꜱᴛᴏʀᴀɢᴇ ɪꜱ ɴᴏᴛ ᴄᴏɴꜰɪɢᴜʀᴇᴅ ʏᴇᴛ — ᴛʜᴇ ᴏᴡɴᴇʀ ᴍᴜꜱᴛ ꜱᴇᴛ STORAGE_CHANNEL ɪɴ ᴛʜᴇ CONFIG ʙʟᴏᴄᴋ ᴏꜰ commands/_config.js.",
    on_error: "/sys_ignore"
  });
  return;
}

// ------------------------------------------------------------------
// Unique file ID: 6 chars from an unambiguous alphabet (no 0/O/1/I),
// collision-checked against the index.
// ------------------------------------------------------------------
function makeId(len) {
  var CH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var seed = "" + Date.now() + "|" + Math.random() + "|" +
             (user && user.telegramid ? user.telegramid : "") + "|" + Math.random();
  var hex = "";
  try {
    hex = CryptoJS.MD5(seed).toString();
  } catch (eNoCrypto) {
    for (var k = 0; k < 32; k++) {
      hex += Math.floor(Math.random() * 16).toString(16);
    }
  }
  var out = "";
  for (var i = 0; i < len; i++) {
    var v = parseInt(hex.substr(i * 2, 2), 16);
    if (isNaN(v)) { v = 0; }
    out += CH.charAt(v % CH.length);
  }
  return out;
}

var uid = "";
for (var attempt = 0; attempt < 10; attempt++) {
  uid = makeId(6);
  if (!Bot.getProp("fs_idx:" + uid, null)) { break; } // free -> use it
}

// ------------------------------------------------------------------
// Copy into the storage channel (async — continue in /up_saved)
// ------------------------------------------------------------------
Api.copyMessage({
  chat_id: storage,
  from_chat_id: srcChat,
  message_id: srcMsg,
  on_result: "/up_saved",
  on_error: "/send_fail",
  bb_options: {
    uid: uid,
    tid: user.telegramid,
    dest: chat.chatid,
    kind: "single",
    t0: Date.now()
  }
});
