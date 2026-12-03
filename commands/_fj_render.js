/*CMD
command: /fj_render
help: Internal — renders Force Join interface or Main Welcome after a check
need_reply: false
CMD*/

/**
 * /fj_render — internal. ALWAYS invoked with full user context via
 * Bot.runCommand (never scheduled — no labels, no run_after):
 *   - from /fj_check   when no channels are configured
 *   - from "fj_checked" when every channel has been checked
 *   - from "fj_new"     when a Verify edit failed (phase "new" — the
 *                       fresh results are still in u_fj_res)
 *
 * PRD rules implemented here:
 *  - Only channels NOT joined are displayed, in two-column buttons.
 *  - The Verify button always sits on its own final row.
 *  - A user who joined everything NEVER sees the Force Join interface.
 *  - Verification success is a SEPARATE message, then the Main Welcome.
 *  - Main menu operates as one self-updating message (tracked in
 *    u_menu_msg; every navigation edits that same message).
 *
 * V2.3: results come from the user's STRING property u_fj_res
 * ("1" joined · "0" not joined · "2" error ⚠️) written sequentially by
 * the "fj_checked" callback chain. Interface sends are tracked through
 * the no-slash "fj_track" callback + the u_track_kind flag — no
 * bb_options anywhere (pattern copied from the working BB_TempMailBot
 * force join).
 */

if (!user || !user.telegramid) { return; }

var tid      = user.telegramid;
var phase    = (options && options.phase) ? String(options.phase) : "start";
var chatId   = (chat && chat.chatid) ? chat.chatid : tid; // private chat id == user id

// V2.10: pending file id. Read from (in priority order):
//   1. options.pendId — forwarded via Bot.runCommand from fj_checked
//   2. User.getProperty("u_fj_pend") — the SAME User.setProperty pattern
//      as u_fj_phase / u_fj_res, PROVEN to survive the getChatMember
//      callback chain (FJ check state works this way).
//   3. Bot.getProp("fs_deliv:<tid>") — bot-level safety net.
// The u_fj_pend property is the KEY fix: it uses the exact mechanism
// that already works for u_fj_phase in this chain.
var pendId = "";
if (options && options.pendId) {
  try {
    var pOpt = String(options.pendId).trim();
    if (pOpt && /^[A-Za-z0-9_-]{1,64}$/.test(pOpt)) { pendId = pOpt.toUpperCase(); }
  } catch (eOpt) { pendId = ""; }
}
if (!pendId) {
  try {
    var up = String(User.getProperty("u_fj_pend") || "").trim();
    if (up && /^[A-Za-z0-9_-]{1,64}$/.test(up)) { pendId = up.toUpperCase(); }
  } catch (eUp) { pendId = ""; }
}
if (!pendId) {
  try {
    var mp = Bot.getProp("fs_deliv:" + tid, "");
    if (mp) {
      var mps = String(mp).trim();
      if (mps && /^[A-Za-z0-9_-]{1,64}$/.test(mps)) { pendId = mps.toUpperCase(); }
    }
  } catch (eMp) { pendId = ""; }
}

// ------------------------------------------------------------------
// V2.4 guarded property reads. A poisoned/unreadable record (the
// cfg_config_json crash class) must degrade to its default — it can
// never crash the interface again.
// ------------------------------------------------------------------
function safeGet(name, def) {
  try {
    var v = Bot.getProp(name, def);
    return (v === undefined || v === null) ? def : v;
  } catch (e) { return def; }
}
function safeGetU(name, def) {
  try {
    var v = Bot.getProp({ name: name, user_telegramid: tid, default_value: def });
    return (v === undefined || v === null) ? def : v;
  } catch (e) { return def; }
}

var channels = [];
try {
  var rawChannels = Bot.getProp("cfg_fj_channels", []);
  if (Array.isArray(rawChannels)) { channels = rawChannels; }
} catch (eChans) { channels = []; } // unreadable record = no gate

// ------------------------------------------------------------------
// Unicode small caps — the bot-wide text style. Applied at runtime to
// dynamic labels (Force Join channel titles) so custom CONFIG values
// automatically match the look of the built-in texts.
// ------------------------------------------------------------------
var SC_MAP = { a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ꜰ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",
               k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",
               u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ" };

function SC(s) {
  var txt = String(s == null ? "" : s);
  var out = "";
  for (var i = 0; i < txt.length; i++) {
    var lo = txt.charAt(i).toLowerCase();
    out += SC_MAP[lo] || txt.charAt(i);
  }
  return out;
}

// ------------------------------------------------------------------
// Defaults (personalized texts/photos are set in the CONFIG block of
// commands/_config.js — the only place this bot is configured)
// ------------------------------------------------------------------
var DEFAULT_FJ_TEXT =
  "🔐 <b>ᴀᴄᴄᴇꜱꜱ ʀᴇǫᴜɪʀᴇᴅ</b>\n\n" +
  "ᴘʟᴇᴀꜱᴇ ᴊᴏɪɴ ᴛʜᴇ ᴄʜᴀɴɴᴇʟ(ꜱ) ʙᴇʟᴏᴡ ᴛᴏ ᴜꜱᴇ ᴛʜɪꜱ ʙᴏᴛ, " +
  "ᴛʜᴇɴ ᴘʀᴇꜱꜱ <b>ᴠᴇʀɪꜰʏ ᴍᴇᴍʙᴇʀꜱʜɪᴘ</b>.\n";
var DEFAULT_WELCOME_TEXT =
  "👋 <b>ᴡᴇʟᴄᴏᴍᴇ ᴛᴏ ꜰɪʟᴇ ᴠᴀᴜʟᴛ!</b>\n\n" +
  "ɪ ꜱᴛᴏʀᴇ ʏᴏᴜʀ ꜰɪʟᴇꜱ ɪɴ ᴀ ᴘʀɪᴠᴀᴛᴇ ᴛᴇʟᴇɢʀᴀᴍ ꜱᴛᴏʀᴀɢᴇ ᴄʜᴀɴɴᴇʟ ᴀɴᴅ ɢɪᴠᴇ ʏᴏᴜ " +
  "ᴏɴᴇ ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ ꜰᴏʀ ᴇᴀᴄʜ ᴜᴘʟᴏᴀᴅ — ꜱɪɴɢʟᴇ ꜰɪʟᴇꜱ ᴏʀ ᴡʜᴏʟᴇ ᴀʟʙᴜᴍꜱ.\n\n" +
  "⬆️ ᴛᴀᴘ <b>ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ</b> ᴛᴏ ʙᴇɢɪɴ — ᴏʀ ꜱɪᴍᴘʟʏ ꜱᴇɴᴅ ᴍᴇ ᴀɴʏ ꜰɪʟᴇ.\n" +
  "🔗 ᴀɴʏᴏɴᴇ ᴡɪᴛʜ ʏᴏᴜʀ ʟɪɴᴋ ɢᴇᴛꜱ ᴛʜᴇ ᴏʀɪɢɪɴᴀʟ ꜰɪʟᴇꜱ ʙᴀᴄᴋ.";

// V2: Owner and Support are DIRECT URL buttons on the main keyboard.
// Empty URL = omit that button. Wrapped in try/catch so a bad getProp
// can never kill the menu — fall back to the minimal hardcoded keyboard.
function buildMainKb() {
  try {
    var row1 = [
      { text: "⬆️ ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ", callback_data: "/menu_view upload" },
      { text: "❓ ʜᴇʟᴘ",          callback_data: "/menu_view help" }
    ];
    var row2 = [];
    var ownerUrl   = String(Bot.getProp("cfg_owner_url",   "") || "").trim();
    var supportUrl = String(Bot.getProp("cfg_support_url", "") || "").trim();
    if (ownerUrl)   { row2.push({ text: "👤 ᴏᴡɴᴇʀ",   url: ownerUrl }); }
    if (supportUrl) { row2.push({ text: "💬 ꜱᴜᴘᴘᴏʀᴛ", url: supportUrl }); }
    var kb = { inline_keyboard: [row1] };
    if (row2.length) { kb.inline_keyboard.push(row2); }
    return kb;
  } catch (e) {
    return { inline_keyboard: [
      [
        { text: "⬆️ ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ", callback_data: "/menu_view upload" },
        { text: "❓ ʜᴇʟᴘ",          callback_data: "/menu_view help" }
      ]
    ]};
  }
}

// ------------------------------------------------------------------
// Local helpers
// ------------------------------------------------------------------

// One result digit → { joined, err }. Missing digit = not joined.
function slotAt(parts, i) {
  var v = parts[i];
  if (v === "1") { return { joined: true,  err: false }; }
  if (v === "2") { return { joined: false, err: true  }; }
  return { joined: false, err: false }; // "0", stale or missing
}

function deleteFjMessage() {
  var m = safeGetU("u_fj_msg", null);
  if (m && m.chat_id && m.message_id) {
    Api.deleteMessage({
      chat_id: m.chat_id,
      message_id: m.message_id,
      on_error: "/sys_ignore"
    });
  }
  // V2.4: clear with "" (plain string), never a null value.
  Bot.setProp({ name: "u_fj_msg", value: "", user_telegramid: tid });
}

function renderWelcome() {
  // One self-updating main menu message: delete the stale one, send fresh.
  var m = safeGetU("u_menu_msg", null);
  if (m && m.chat_id && m.message_id) {
    Api.deleteMessage({
      chat_id: m.chat_id,
      message_id: m.message_id,
      on_error: "/sys_ignore"
    });
    // V2.4: clear with "" (plain string), never a null value.
    Bot.setProp({ name: "u_menu_msg", value: "", user_telegramid: tid });
  }

  var photo = safeGet("cfg_welcome_photo", "");
  var text  = safeGet("cfg_welcome_text", DEFAULT_WELCOME_TEXT);
  var MAIN_KB = buildMainKb();

  // Track the sent menu through the "fj_track" callback (no bb_options).
  User.setProperty("u_track_kind",
    photo ? "menu_photo" : "menu_text", "string");

  if (photo) {
    Api.sendPhoto({
      chat_id: tid,
      photo: photo,
      caption: text,
      parse_mode: "HTML",
      reply_markup: MAIN_KB,
      on_result: "fj_track",
      on_error: "/sys_ignore"
    });
  } else {
    Api.sendMessage({
      chat_id: tid,
      text: text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: MAIN_KB,
      on_result: "fj_track",
      on_error: "/sys_ignore"
    });
  }
}

function buildFjContent(unjoined, verifyNote) {
  var text = safeGet("cfg_fj_text", DEFAULT_FJ_TEXT);
  var lines = [];
  var buttons = [];

  for (var i = 0; i < unjoined.length; i++) {
    var c = unjoined[i];
    var title = SC(c.title || String(c.id));
    var err = c._err ? " ⚠️" : "";
    lines.push("• " + title + err);
    var url = c.url;
    if (!url && typeof c.id === "string" && c.id.charAt(0) === "@") {
      url = "https://t.me/" + c.id.substring(1);
    }
    if (url) {
      buttons.push({ text: "📢 " + title, url: url });
    }
  }

  if (verifyNote) { text = text + "\n" + verifyNote + "\n"; }
  text = text + "\n<b>ᴊᴏɪɴ ᴛᴏ ᴄᴏɴᴛɪɴᴜᴇ:</b>\n" + lines.join("\n");

  // PRD: channel buttons in two columns, Verify button on a separate row.
  // V2.8: if this FJ screen was triggered by a unique-link click, embed
  // the pending file id in the Verify button's callback_data so it
  // survives the Verify press and reaches /fj_render again after the
  // re-check. callback_data: "/fj_verify <fileId>" -> /fj_verify reads
  // it from `params`. Plain /start (no pendId) uses callback_data
  // "/fj_verify" with no payload, exactly as before.
  var rows = [];
  for (var b = 0; b < buttons.length; b += 2) {
    var row = [buttons[b]];
    if (buttons[b + 1]) { row.push(buttons[b + 1]); }
    rows.push(row);
  }
  var verifyCb = "/fj_verify" + (pendId ? (" " + pendId) : "");
  rows.push([{ text: "✅ ᴠᴇʀɪꜰʏ ᴍᴇᴍʙᴇʀꜱʜɪᴘ", callback_data: verifyCb }]);

  return { text: text, markup: { inline_keyboard: rows } };
}

function sendFjMessage(content) {
  var photo = safeGet("cfg_fj_photo", "");

  // Track the sent Force Join message via "fj_track" (no bb_options).
  User.setProperty("u_track_kind",
    photo ? "fj_photo" : "fj_text", "string");

  if (photo) {
    Api.sendPhoto({
      chat_id: chatId,
      photo: photo,
      caption: content.text,
      parse_mode: "HTML",
      reply_markup: content.markup,
      on_result: "fj_track",
      on_error: "/sys_ignore"
    });
  } else {
    Api.sendMessage({
      chat_id: chatId,
      text: content.text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: content.markup,
      on_result: "fj_track",
      on_error: "/sys_ignore"
    });
  }
}

function editFjMessage(content) {
  var m = safeGetU("u_fj_msg", null);
  if (!m || !m.chat_id || !m.message_id) { sendFjMessage(content); return; }
  if (m.kind === "photo") {
    Api.editMessageCaption({
      chat_id: m.chat_id,
      message_id: m.message_id,
      caption: content.text,
      parse_mode: "HTML",
      reply_markup: content.markup,
      on_error: "fj_new"
    });
  } else {
    Api.editMessageText({
      chat_id: m.chat_id,
      message_id: m.message_id,
      text: content.text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: content.markup,
      on_error: "fj_new"
    });
  }
}

// ------------------------------------------------------------------
// Evaluate membership from u_fj_res (the sequential check chain has
// already finished — no waiting, no retries, no scheduled renders).
// ------------------------------------------------------------------
var unjoined = [];
var joinedCount = 0;
var resStr  = String(User.getProperty("u_fj_res") || "");
var resPart = (resStr === "") ? [] : resStr.split(",");
for (var j = 0; j < channels.length; j++) {
  var ch = channels[j] || {};
  var sl = slotAt(resPart, j);
  if (sl.joined) {
    joinedCount++;
  } else {
    unjoined.push({
      id: ch.id,
      title: ch.title,
      url: ch.url,
      _err: sl.err
    });
  }
}

// ------------------------------------------------------------------
// All joined -> Main Welcome (+ success message on verify)
// ------------------------------------------------------------------
if (channels.length === 0 || unjoined.length === 0) {

  // Remove a stale Force Join interface (user joined everything, or the
  // bot has no force-join channels configured).
  deleteFjMessage();

  if (phase === "verify") {
    var okText = safeGet("cfg_verified_text",
      "✅ <b>ᴠᴇʀɪꜰɪᴄᴀᴛɪᴏɴ ꜱᴜᴄᴄᴇꜱꜱꜰᴜʟ!</b>\n\nᴛʜᴀɴᴋꜱ ꜰᴏʀ ᴊᴏɪɴɪɴɢ — ʏᴏᴜ ɴᴏᴡ ʜᴀᴠᴇ ꜰᴜʟʟ ᴀᴄᴄᴇꜱꜱ.");
    Api.sendMessage({
      chat_id: chatId,
      text: okText,
      parse_mode: "HTML",
      on_error: "/sys_ignore"
    });
  }

  renderWelcome();

  // V2.10/V2.11: deliver the pending file (the unique-link payload) now
  // that the user has joined every channel. pendId was read at the top
  // of this command from (in priority order):
  //   1. options.pendId — forwarded via Bot.runCommand from fj_checked
  //   2. User.getProperty("u_fj_pend") — SAME User.setProperty pattern
  //      as u_fj_phase (PROVEN to survive the getChatMember chain)
  //   3. Bot.getProp("fs_deliv:<tid>") — bot-level safety net
  if (pendId) {
    // Clear ALL pending-delivery records so a later plain /start can
    // never re-deliver this file.
    try { User.setProperty("u_fj_pend", "", "string"); } catch (eClr1) {}
    try { User.setProperty("u_pend_deliv", "", "string"); } catch (eClr2) {}
    try { Bot.setProp("fs_deliv:" + tid, ""); } catch (eClr3) {}
    Bot.runCommand("/get_files", { id: pendId, dest: chatId });
  } else {
    // V2.11 DIAGNOSTIC: pendId is empty even though the user reached the
    // all-joined branch. This should NOT happen if /start received a
    // payload. If the user sees this message, it means the file id was
    // lost somewhere in the chain — send /debug to inspect the state.
    Api.sendMessage({
      chat_id: chatId,
      text: "ℹ️ ᴍᴇᴍʙᴇʀsʜɪᴘ ᴠᴇʀɪꜰɪᴇᴅ. ɴᴏ ꜰɪʟᴇ ʟɪɴᴋ ᴡᴀs ᴄʟɪᴄᴋᴇᴅ — " +
            "sᴇɴᴅ /sᴛᴀʀᴛ ᴛᴏ ᴏᴘᴇɴ ᴛʜᴇ ᴍᴇɴᴜ, ᴏʀ ᴄʟɪᴄᴋ ᴀ sʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ " +
            "ᴛᴏ ɢᴇᴛ ʏᴏᴜʀ ꜰɪʟᴇs.",
      on_error: "/sys_ignore"
    });
  }
  return;
}

// ------------------------------------------------------------------
// Not all joined -> Force Join interface
// ------------------------------------------------------------------
var note = "";
if (phase === "verify" && joinedCount > 0) {
  note = "✅ ᴊᴏɪɴᴇᴅ " + joinedCount + " of " + channels.length +
         " — ᴏɴʟʏ ᴛʜᴇ ʀᴇᴍᴀɪɴɪɴɢ ᴄʜᴀɴɴᴇʟ(ꜱ) ᴀʀᴇ ꜱʜᴏᴡɴ ʙᴇʟᴏᴡ.";
}

var content = buildFjContent(unjoined, note);

if (phase === "verify") {
  editFjMessage(content); // PRD: show only the remaining channels
} else {
  deleteFjMessage();
  sendFjMessage(content);
}
