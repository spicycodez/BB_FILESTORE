/*CMD
command: /fj_render
help: Internal — renders Force Join interface or Main Welcome after a check
need_reply: false
CMD*/

/**
 * /fj_render — internal, runs scheduled (no user/chat context — all sends
 * use explicit chat_id). Called with options: { tid, chat_id, phase }.
 *   phase "start"  : fresh /start check  -> FJ interface OR Main Welcome
 *   phase "verify" : Verify button check -> partial FJ edit OR success +
 *                    separate welcome, then pending file delivery
 *   phase "new"    : force a fresh FJ message (used by /fj_fallback)
 *
 * PRD rules implemented here:
 *  - Only channels NOT joined are displayed, in two-column buttons.
 *  - The Verify button always sits on its own final row.
 *  - A user who joined everything NEVER sees the Force Join interface.
 *  - Verification success is a SEPARATE message, then the Main Welcome.
 *  - Main menu operates as one self-updating message (tracked in
 *    u_menu_msg; every navigation edits that same message).
 *
 * V2 CHANGE: the main menu's Owner and Support buttons are now DIRECT
 * URL buttons (cfg_owner_url / cfg_support_url). They open the link
 * immediately — no in-bot text screen. If a URL is empty, that button
 * is omitted from the row entirely.
 */

if (!options || !options.tid) { return; }

var tid     = options.tid;
var phase   = String(options.phase || "start");
var chatId  = options.chat_id;
var channels = Bot.getProp("cfg_fj_channels", []);

// V2.2: a corrupted (non-array) value must never crash the render —
// treat it as "no channels configured" (welcome path).
if (!Array.isArray(channels)) { channels = []; }

var fjt = Bot.getProp("fjt:" + tid, null);
if (!chatId && fjt) { chatId = fjt.chat_id; }
if (!chatId) { chatId = tid; } // private chat id == user telegram id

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

// V2: build the main keyboard dynamically. Owner and Support are URL
// buttons (open the link directly). Empty URL = omit that button.
// V2.1: wrapped in try/catch — if anything throws (e.g. Bot.getProp
// misbehaves), fall back to a minimal hardcoded keyboard so the menu
// still renders instead of triggering the "😅 Something went wrong…"
// error command.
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
function isJoined(slot) {
  if (!slot) { return false; }
  if (slot.s === "error") { return false; } // unknown -> force re-join (safe)
  if (slot.s === "creator" || slot.s === "administrator" || slot.s === "member") { return true; }
  if (slot.s === "restricted" && slot.im === true) { return true; }
  return false;
}

function clearCheckState() {
  for (var i = 0; i < channels.length; i++) {
    Bot.setProp("fjs:" + tid + ":" + i, null);
  }
  Bot.setProp("fjt:" + tid, null);
}

function deleteFjMessage() {
  var m = Bot.getProp({ name: "u_fj_msg", user_telegramid: tid, default_value: null });
  if (m && m.chat_id && m.message_id) {
    Api.deleteMessage({
      chat_id: m.chat_id,
      message_id: m.message_id,
      on_error: "/sys_ignore"
    });
  }
  Bot.setProp({ name: "u_fj_msg", value: null, type: "json", user_telegramid: tid });
}

function renderWelcome() {
  // One self-updating main menu message: delete the stale one, send fresh.
  var m = Bot.getProp({ name: "u_menu_msg", user_telegramid: tid, default_value: null });
  if (m && m.chat_id && m.message_id) {
    Api.deleteMessage({
      chat_id: m.chat_id,
      message_id: m.message_id,
      on_error: "/sys_ignore"
    });
    Bot.setProp({ name: "u_menu_msg", value: null, type: "json", user_telegramid: tid });
  }

  var photo = Bot.getProp("cfg_welcome_photo", "");
  var text  = Bot.getProp("cfg_welcome_text", DEFAULT_WELCOME_TEXT);
  var MAIN_KB = buildMainKb();

  if (photo) {
    Api.sendPhoto({
      chat_id: tid,
      photo: photo,
      caption: text,
      parse_mode: "HTML",
      reply_markup: MAIN_KB,
      on_result: "/sys_track",
      on_error: "/sys_ignore",
      bb_options: { kind: "menu", mkind: "photo", tid: tid }
    });
  } else {
    Api.sendMessage({
      chat_id: tid,
      text: text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: MAIN_KB,
      on_result: "/sys_track",
      on_error: "/sys_ignore",
      bb_options: { kind: "menu", mkind: "text", tid: tid }
    });
  }
}

function buildFjContent(unjoined, verifyNote) {
  var text = Bot.getProp("cfg_fj_text", DEFAULT_FJ_TEXT);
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
  var rows = [];
  for (var b = 0; b < buttons.length; b += 2) {
    var row = [buttons[b]];
    if (buttons[b + 1]) { row.push(buttons[b + 1]); }
    rows.push(row);
  }
  rows.push([{ text: "✅ ᴠᴇʀɪꜰʏ ᴍᴇᴍʙᴇʀꜱʜɪᴘ", callback_data: "/fj_verify" }]);

  return { text: text, markup: { inline_keyboard: rows } };
}

function sendFjMessage(content) {
  var photo = Bot.getProp("cfg_fj_photo", "");
  if (photo) {
    Api.sendPhoto({
      chat_id: chatId,
      photo: photo,
      caption: content.text,
      parse_mode: "HTML",
      reply_markup: content.markup,
      on_result: "/sys_track",
      on_error: "/sys_ignore",
      bb_options: { kind: "fj", mkind: "photo", tid: tid }
    });
  } else {
    Api.sendMessage({
      chat_id: chatId,
      text: content.text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: content.markup,
      on_result: "/sys_track",
      on_error: "/sys_ignore",
      bb_options: { kind: "fj", mkind: "text", tid: tid }
    });
  }
}

function editFjMessage(content) {
  var m = Bot.getProp({ name: "u_fj_msg", user_telegramid: tid, default_value: null });
  if (!m || !m.chat_id || !m.message_id) { sendFjMessage(content); return; }
  if (m.kind === "photo") {
    Api.editMessageCaption({
      chat_id: m.chat_id,
      message_id: m.message_id,
      caption: content.text,
      parse_mode: "HTML",
      reply_markup: content.markup,
      on_error: "/fj_fallback",
      bb_options: { tid: tid, chat_id: chatId }
    });
  } else {
    Api.editMessageText({
      chat_id: m.chat_id,
      message_id: m.message_id,
      text: content.text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: content.markup,
      on_error: "/fj_fallback",
      bb_options: { tid: tid, chat_id: chatId }
    });
  }
}

// ------------------------------------------------------------------
// Collect slots (with a bounded wait for late callbacks)
// ------------------------------------------------------------------
var found = 0;
for (var i = 0; i < channels.length; i++) {
  var slot = Bot.getProp("fjs:" + tid + ":" + i, null);
  if (slot) { found++; }
}

if (channels.length > 0 && found < channels.length) {
  var started = fjt ? (fjt.t || Date.now()) : Date.now();
  var tries   = fjt && fjt.tries ? fjt.tries : 0;
  if (Date.now() - started < 5000 && tries < 4) {
    // Some membership results have not arrived yet — wait a bit more.
    Bot.setProp("fjt:" + tid, {
      t: started, tries: tries + 1, chat_id: chatId
    }, "json");
    Bot.clearRunAfter({ label: "fjr:" + tid });
    Bot.run({
      command: "/fj_render",
      run_after: 2,
      label: "fjr:" + tid,
      options: { tid: tid, chat_id: chatId, phase: phase }
    });
    return;
  }
  // Proceed anyway: missing slots behave like "not joined" (safe side).
}

// ------------------------------------------------------------------
// Evaluate membership
// ------------------------------------------------------------------
var unjoined = [];
var joinedCount = 0;
for (var j = 0; j < channels.length; j++) {
  var ch = channels[j] || {};
  var st = Bot.getProp("fjs:" + tid + ":" + j, null);
  if (isJoined(st)) {
    joinedCount++;
  } else {
    unjoined.push({
      id: ch.id,
      title: ch.title,
      url: ch.url,
      _err: st && st.s === "error"
    });
  }
}

clearCheckState();

// ------------------------------------------------------------------
// All joined -> Main Welcome (+ success message on verify)
// ------------------------------------------------------------------
if (channels.length === 0 || unjoined.length === 0) {

  // Remove a stale Force Join interface (user joined everything, or the
  // bot has no force-join channels configured).
  deleteFjMessage();

  if (phase === "verify") {
    var okText = Bot.getProp("cfg_verified_text",
      "✅ <b>ᴠᴇʀɪꜰɪᴄᴀᴛɪᴏɴ ꜱᴜᴄᴄᴇꜱꜱꜰᴜʟ!</b>\n\nᴛʜᴀɴᴋꜱ ꜰᴏʀ ᴊᴏɪɴɪɴɢ — ʏᴏᴜ ɴᴏᴡ ʜᴀᴠᴇ ꜰᴜʟʟ ᴀᴄᴄᴇꜱꜱ.");
    Api.sendMessage({
      chat_id: chatId,
      text: okText,
      parse_mode: "HTML",
      on_error: "/sys_ignore"
    });
  }

  renderWelcome();

  // Pending file delivery (deep link opened before verification).
  var pd = Bot.getProp({ name: "u_pend_deliv", user_telegramid: tid, default_value: null });
  if (pd && pd.id) {
    Bot.setProp({ name: "u_pend_deliv", value: null, type: "json", user_telegramid: tid });
    Bot.run({
      command: "/get_files",
      run_after: 2,
      user_telegramid: tid,
      options: { id: pd.id, dest: chatId }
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
