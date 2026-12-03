/*CMD
command: /up_batch
help: Internal — album (media group) collector: copy each item, track order
need_reply: false
CMD*/

/**
 * /up_batch — internal. Called by the wildcard for media WITH
 * media_group_id. options: { mgid, src_chat_id, src_msg_id }.
 *
 * Telegram delivers an album as several separate messages sharing one
 * media_group_id. Strategy:
 *   - Each item is copied into the storage channel immediately.
 *   - The copy result (storage message id + SOURCE message id) is appended
 *     to a pending record fs_pend:<tid>:<mgid>. Storing the source id lets
 *     the finalizer restore the ORIGINAL order even if copy results arrive
 *     out of order.
 *   - Every copy re-arms a 3-second finalizer (/up_bfin, labelled). When no
 *     new item arrives within the grace window, the batch is finalized:
 *     one index entry, one metadata record, ONE shareable link.
 */

if (!chat || chat.chat_type !== "private") { return; }
if (!user) { return; }

var o = options || {};
if (!o.mgid || !o.src_msg_id) { return; }

var storage = Bot.getProp("cfg_storage_channel", "");
if (!storage) {
  Api.sendMessage({
    chat_id: chat.chatid,
    text: "⚙️ ꜱᴛᴏʀᴀɢᴇ ɪꜱ ɴᴏᴛ ᴄᴏɴꜰɪɢᴜʀᴇᴅ ʏᴇᴛ — ᴛʜᴇ ᴏᴡɴᴇʀ ᴍᴜꜱᴛ ꜱᴇᴛ STORAGE_CHANNEL ɪɴ ᴛʜᴇ CONFIG ʙʟᴏᴄᴋ ᴏꜰ commands/_config.js.",
    on_error: "/sys_ignore"
  });
  return;
}

var key = "fs_pend:" + user.telegramid + ":" + o.mgid;
var p = Bot.getProp(key, null);

if (!p) {
  // First item of this album -> create the pending record + progress note.
  p = {
    msgs: [],
    dest: chat.chatid,
    tid: user.telegramid,
    t0: Date.now(),
    updated: Date.now(),
    prog: 0,
    fin_tries: 0
  };
  Bot.setProp(key, p, "json");

  Api.sendMessage({
    chat_id: chat.chatid,
    text: "⏳ <b>ᴀʟʙᴜᴍ ʀᴇᴄᴇɪᴠᴇᴅ</b> — ᴄᴏᴘʏɪɴɢ ꜰɪʟᴇꜱ, ᴏɴᴇ ᴍᴏᴍᴇɴᴛ…",
    parse_mode: "HTML",
    on_result: "/up_bprog",
    on_error: "/sys_ignore",
    bb_options: { key: key }
  });
}

// Copy this item into the storage channel; both success and error keep
// the finalizer alive so a partially failed album still finalizes.
Api.copyMessage({
  chat_id: storage,
  from_chat_id: o.src_chat_id || chat.chatid,
  message_id: o.src_msg_id,
  on_result: "/up_bcopied",
  on_error: "/up_bcopied",
  bb_options: { key: key, s: o.src_msg_id, ok: true }
});
