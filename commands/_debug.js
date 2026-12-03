/*CMD
command: /debug
help: Owner-only — dump every cfg_* property currently applied in the bot
need_reply: false
CMD*/

/**
 * /debug — owner-only diagnostic. Prints the current value of every
 * cfg_* bot property that /config writes, so you can see EXACTLY what
 * the bot is running with — not what the GitHub file says, but what
 * the bot actually stored after the last /start applied the config.
 *
 * Use this when:
 *   - /start misbehaves and you want to see if config was applied
 *   - You edited commands/_config.js and want to confirm it took effect
 *   - You suspect a stale cfg_* value from a previous V1/V2 install
 *
 * Requires OWNER_ID to be set and the sender to match it.
 */

if (!user) { return; }

var OWNER = String(Bot.getProp("cfg_owner_id", "") || "");
if (!OWNER) {
  // Config has not been applied yet (no /start since import).
  Bot.sendMessage(
    "⚠️ ᴄᴏɴꜰɪɢ ɴᴏᴛ ᴀᴘᴘʟɪᴇᴅ ʏᴇᴛ.\n\n" +
    "ᴛʜᴇ ᴏᴡɴᴇʀ ɪᴅ ʜᴀꜱ ɴᴏᴛ ʙᴇᴇɴ ᴡʀɪᴛᴛᴇɴ ᴛᴏ ᴛʜᴇ ʙᴏᴛ. " +
    "ᴛʜɪꜱ ᴍᴇᴀɴꜱ /ᴄᴏɴꜰɪɢ ʜᴀꜱ ɴᴇᴠᴇʀ ʀᴜɴ ꜱᴜᴄᴄᴇꜱꜱꜰᴜʟʟʏ.\n\n" +
    "ʟɪᴋᴇʟʏ ᴄᴀᴜꜱᴇꜱ:\n" +
    "• ᴠ2.4 ᴡᴀꜱ ɴᴏᴛ ɪᴍᴘᴏʀᴛᴇᴅ (ʀᴜɴ /ᴠᴇʀsɪᴏɴ ᴛᴏ ᴠᴇʀɪꜰʏ)\n" +
    "• ᴏʀ ᴛʜᴇ ᴄᴏɴꜰɪɢ ʙʟᴏᴄᴋ ɪɴ ᴄᴏᴍᴍᴀɴᴅs/_ᴄᴏɴꜰɪɢ.ᴊs ʜᴀꜱ ᴀ sʏɴᴛᴀx ᴇʀʀᴏʀ " +
    "ᴀɴᴅ /ᴄᴏɴꜰɪɢ ᴄᴀɴɴᴏᴛ ᴘᴀʀsᴇ.\n\n" +
    "ʏᴏᴜʀ ᴛᴇʟᴇɢʀᴀᴍ ɪᴅ: <code>" + user.telegramid + "</code>"
  );
  return;
}

if (String(user.telegramid) !== OWNER) {
  // Not the owner — silently ignore (do not reveal config to non-owners).
  return;
}

// ------------------------------------------------------------------
// Dump every cfg_* property
// ------------------------------------------------------------------
function show(name) {
  // V2.4: a poisoned record must not crash /debug — report it instead.
  try {
    var v = Bot.getProp(name, null);
    if (v === null || v === undefined || v === "") { return "(unset/empty)"; }
    if (typeof v === "object") { return JSON.stringify(v); }
    return String(v);
  } catch (eShow) {
    return "(unreadable record)";
  }
}

var chans = [];
try {
  var rawChans = Bot.getProp("cfg_fj_channels", []);
  if (Array.isArray(rawChans)) { chans = rawChans; }
} catch (eChans) { chans = null; } // unreadable/poisoned record
var chansLines = "";
if (chans === null) {
  chansLines = "⚠️ ᴜɴʀᴇᴀᴅᴀʙʟᴇ ʀᴇᴄᴏʀᴅ";
} else if (Array.isArray(chans)) {
  chansLines = chans.length + " entr" + (chans.length === 1 ? "y" : "ies");
  for (var i = 0; i < chans.length; i++) {
    var c = chans[i] || {};
    chansLines += "\n  [" + i + "] ɪᴅ=" + String(c.id) +
                  "  ᴛɪᴛʟᴇ=" + String(c.title) +
                  "  ᴜʀʟ=" + String(c.url);
  }
} else {
  chansLines = "⚠️ ɴᴏᴛ ᴀɴ ᴀʀʀᴀʏ: " + typeof chans;
}

var lines = [
  "🛠 <b>ᴠ2.4 ᴅᴇʙᴜɢ — ᴄᴜʀʀᴇɴᴛ ᴄᴏɴꜰɪɢ</b>",
  "",
  "<b>ɪᴅᴇɴᴛɪᴛʏ</b>",
  "• ᴏᴡɴᴇʀ_ɪᴅ: <code>" + show("cfg_owner_id") + "</code>",
  "• ʏᴏᴜʀ ɪᴅ:   <code>" + user.telegramid + "</code>",
  "• sᴛᴏʀᴀɢᴇ:   <code>" + show("cfg_storage_channel") + "</code>",
  "• ʙᴏᴛ_ᴜsᴇʀ:  <code>" + show("cfg_bot_username") + "</code>",
  "",
  "<b>ᴍᴇɴᴜ ᴜʀʟ ʙᴜᴛᴛᴏɴs</b>",
  "• ᴏᴡɴᴇʀ_ᴜʀʟ:   <code>" + show("cfg_owner_url") + "</code>",
  "• sᴜᴘᴘᴏʀᴛ_ᴜʀʟ: <code>" + show("cfg_support_url") + "</code>",
  "",
  "<b>ꜰᴏʀᴄᴇ ᴊᴏɪɴ</b>",
  "• ꜰᴊ_ᴄʜᴀɴɴᴇʟs: " + chansLines,
  "• ꜰᴊ_ᴘʜᴏᴛᴏ: <code>" + show("cfg_fj_photo") + "</code>",
  "• ɢᴀᴛᴇ_ʟɪɴᴋs: <code>" + show("cfg_gate_links") + "</code>",
  "• ᴄʜᴇᴄᴋ ꜱᴛᴀᴛᴇ (ʏᴏᴜ): ᴘʜᴀꜱᴇ=<code>" + String(User.getProperty("u_fj_phase") || "-") +
    "</code> ɪᴅx=<code>" + String(User.getProperty("u_fj_idx") || "-") +
    "</code> ʀᴇꜱ=<code>" + String(User.getProperty("u_fj_res") || "-") +
    "</code> (1=ᴊᴏɪɴᴇᴅ 0=ɴᴏᴛ 2=ᴇʀʀᴏʀ)",
  "",
  "<b>ᴏᴛʜᴇʀ</b>",
  "• ᴀᴜᴛᴏ_sᴛᴏʀᴇ:  <code>" + show("cfg_auto_store") + "</code>",
  "• ʙᴄᴀsᴛ_ʙᴛɴs: <code>" + show("cfg_bcast_buttons") + "</code>",
  "• ᴄᴏɴꜰɪɢ ꜱᴛᴀᴍᴘ (ᴠ2.4, ᴘʟᴀɪɴ ꜱᴛʀɪɴɢ): <code>" +
    show("cfg_config_stamp") + "</code>",
  "",
  "<b>ᴅɪᴀɢɴᴏsᴛɪᴄs</b>",
  "• ʟᴀsᴛ_ᴀᴘᴘʟʏ_ᴇʀʀᴏʀ: <code>" + show("cfg_last_apply_error") + "</code>",
  "",
  "<b>ᴘᴇɴᴅɪɴɢ ᴅᴇʟɪᴠᴇʀʏ (ʏᴏᴜ)</b>",
  "• ᴜ_ꜰᴊ_ᴘᴇɴᴅ (ᴠ2.10): <code>" + (function () {
    try {
      var v = User.getProperty("u_fj_pend");
      if (v === undefined || v === null || v === "") { return "(empty — no pending file)"; }
      return "STRING: " + String(v);
    } catch (e) { return "(unreadable record)"; }
  })() + "</code>",
  "• ᴜ_ᴘᴇɴᴅ_ᴅᴇʟɪᴠ (ᴅᴇꜰᴜɴᴄᴛ): <code>" + (function () {
    try {
      var v = User.getProperty("u_pend_deliv");
      if (v === undefined || v === null || v === "") { return "(empty)"; }
      if (typeof v === "object") { return "OLD JSON: " + JSON.stringify(v); }
      return "STRING: " + String(v);
    } catch (e) { return "(unreadable record)"; }
  })() + "</code>",
  "• ꜰs_ᴅᴇʟɪᴠ ᴍɪʀʀᴏʀ: <code>" + (function () {
    try {
      var v = Bot.getProp("fs_deliv:" + user.telegramid, "");
      if (!v) { return "(empty — no pending file)"; }
      if (typeof v === "object") { return "OBJ: " + JSON.stringify(v); }
      return "STRING: " + String(v);
    } catch (e) { return "(unreadable record)"; }
  })() + "</code>"
];

Bot.sendMessage(lines.join("\n"), { parse_mode: "HTML" });
