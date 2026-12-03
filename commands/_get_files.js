/*CMD
command: /get_files
help: Internal — deliver stored content for a unique ID (single or batch)
need_reply: false
CMD*/

/**
 * /get_files — internal. Two callers:
 *   - /start with a deep-link payload (gate off): Bot.runCommand
 *     ("/get_files", {id, dest})
 *   - /fj_render after a successful verification (pending delivery):
 *     Bot.run({command, user_telegramid, options: {id, dest}})
 *
 * options: { id, dest } (dest falls back to the current chat).
 *
 * Delivery is done with copyMessage — the user receives the ORIGINAL
 * media (photo/video/document/...) without any "Forwarded from" label.
 * Batches are delivered in the stored (original) order.
 */

var id = String((options && options.id) || params || "").trim().toUpperCase();
var dest = (options && options.dest) || (chat && chat.chatid) ||
           (user && user.telegramid);

if (!dest) { return; }

// ------------------------------------------------------------------
// Validate the ID (defense against crafted payloads)
// ------------------------------------------------------------------
if (!id || !/^[A-Z0-9]{5,8}$/.test(id)) {
  Api.sendMessage({
    chat_id: dest,
    text: "🔗 <b>ɪɴᴠᴀʟɪᴅ ꜰɪʟᴇ ʟɪɴᴋ.</b>\n\nᴛʜᴇ ɪᴅ ʟᴏᴏᴋꜱ ᴍᴀʟꜰᴏʀᴍᴇᴅ. ᴀꜱᴋ ꜰᴏʀ ᴀ ꜰʀᴇꜱʜ ʟɪɴᴋ.",
    parse_mode: "HTML",
    on_error: "/sys_ignore"
  });
  return;
}

// V2.4: guarded reads — a poisoned property record must never kill
// file delivery.
function safeGet(name, def) {
  try {
    var v = Bot.getProp(name, def);
    return (v === undefined || v === null) ? def : v;
  } catch (e) { return def; }
}

var storage = safeGet("cfg_storage_channel", "");
if (!storage) {
  Api.sendMessage({
    chat_id: dest,
    text: "⚙️ ꜱᴛᴏʀᴀɢᴇ ɪꜱ ɴᴏᴛ ᴄᴏɴꜰɪɢᴜʀᴇᴅ ʏᴇᴛ. ᴛʜᴇ ʙᴏᴛ ᴏᴡɴᴇʀ ᴍᴜꜱᴛ ᴄᴏᴍᴘʟᴇᴛᴇ ꜱᴇᴛᴜᴘ.",
    on_error: "/sys_ignore"
  });
  return;
}

var rec = safeGet("fs_idx:" + id, null);
if (!rec || !Array.isArray(rec.m) || !rec.m.length) {
  Api.sendMessage({
    chat_id: dest,
    text: "🔗 <b>ʟɪɴᴋ ɴᴏᴛ ꜰᴏᴜɴᴅ.</b>\n\nᴛʜɪꜱ ꜰɪʟᴇ ʟɪɴᴋ ɪꜱ ɪɴᴠᴀʟɪᴅ, ᴇxᴘɪʀᴇᴅ, ᴏʀ ᴡᴀꜱ ʀᴇᴍᴏᴠᴇᴅ ʙʏ ᴛʜᴇ ᴏᴡɴᴇʀ.",
    parse_mode: "HTML",
    on_error: "/sys_ignore"
  });
  return;
}

// ------------------------------------------------------------------
// Stats + bookkeeping (best effort)
// ------------------------------------------------------------------
rec.dl = (rec.dl || 0) + 1;
Bot.setProp({
  name: "fs_idx:" + id,
  value: rec,
  type: "json",
  list: "fs_index"
});

try {
  var dl = Bot.getProp("fs_dl", { n: 0 });
  dl.n = (dl.n || 0) + 1;
  Bot.setProp("fs_dl", dl, "json");
} catch (eStat) { /* ignore */ }

if (user) {
  // Delivery complete — clear ALL pending-delivery records so a later
  // plain /start can never re-deliver this file.
  // V2.10: u_fj_pend (user-scoped, same pattern as u_fj_phase),
  // fs_deliv (bot-level), u_pend_deliv (defunct V2.5 leftover).
  try { User.setProperty("u_fj_pend", "", "string"); } catch (eClr1) {}
  try { User.setProperty("u_pend_deliv", "", "string"); } catch (eClr2) {}
  try { Bot.setProp("fs_deliv:" + user.telegramid, ""); } catch (eClr3) {}
}

// ------------------------------------------------------------------
// Deliver
// ------------------------------------------------------------------
if (rec.t === "batch") {
  var total = Math.min(rec.m.length, 100); // safety cap
  Api.sendMessage({
    chat_id: dest,
    text: "📦 <b>ʙᴀᴛᴄʜ ᴏꜰ " + rec.n + " ꜰɪʟᴇ(ꜱ)</b>\n" +
          "🆔 ɪᴅ: <code>" + id + "</code>\n" +
          "⬇️ ᴅᴇʟɪᴠᴇʀɪɴɢ ɪɴ ᴛʜᴇ ᴏʀɪɢɪɴᴀʟ ᴏʀᴅᴇʀ…",
    parse_mode: "HTML",
    on_error: "/sys_ignore"
  });
  for (var i = 0; i < total; i++) {
    Api.copyMessage({
      chat_id: dest,
      from_chat_id: storage,
      message_id: rec.m[i],
      on_error: "/send_fail",
      bb_options: { dest: dest, what: "ꜰɪʟᴇ " + (i + 1) + "/" + rec.n }
    });
  }
} else {
  Api.copyMessage({
    chat_id: dest,
    from_chat_id: storage,
    message_id: rec.m[0],
    on_error: "/send_fail",
    bb_options: { dest: dest, what: "ᴛʜᴇ ꜰɪʟᴇ" }
  });
}
