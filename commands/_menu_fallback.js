/*CMD
command: /menu_fallback
help: Internal — menu edit failed, send the section as a fresh message
need_reply: false
CMD*/

/**
 * /menu_fallback — on_error handler for menu edits.
 * The tracked menu message was deleted or the caption was too long, so
 * the section is sent as a fresh text message instead. The "home"
 * section re-creates the full welcome interface.
 *
 * V2 CHANGE: there is no "owner" or "support" section text fallback
 * anymore — those buttons are URL buttons (they open the link directly
 * and never reach /menu_view / /menu_fallback). A stray owner/support
 * fallback is routed to the home path.
 */

if (!options || !options.bb_options) { return; }
var bb      = options.bb_options;
var tid     = bb.tid;
var section = String(bb.section || "home");
var dest    = tid; // private chat id == telegram user id

// V2: build the main keyboard dynamically. Owner and Support are URL
// buttons (open the link directly). Empty URL = omit that button.
// V2.1: wrapped in try/catch — fallback to a minimal hardcoded keyboard.
function buildMainKb() {
  try {
    var row1 = [
      { text: "⬆️ ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ", callback_data: "/menu_view upload" , style: "primary"},
      { text: "❓ ʜᴇʟᴘ",          callback_data: "/menu_view help", style: "primary" }
    ];
    var row2 = [];
    var ownerUrl   = String(Bot.getProp("cfg_owner_url",   "") || "").trim();
    var supportUrl = String(Bot.getProp("cfg_support_url", "") || "").trim();
    if (ownerUrl)   { row2.push({ text: "👤 ᴏᴡɴᴇʀ",   url: ownerUrl , style: "primary"}); }
    if (supportUrl) { row2.push({ text: "💬 ꜱᴜᴘᴘᴏʀᴛ", url: supportUrl , style: "primary"}); }
    var kb = { inline_keyboard: [row1] };
    if (row2.length) { kb.inline_keyboard.push(row2); }
    return kb;
  } catch (e) {
    return { inline_keyboard: [
      [
        { text: "⬆️ ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ", callback_data: "/menu_view upload", style: "primary" },
        { text: "❓ ʜᴇʟᴘ",          callback_data: "/menu_view help", style: "primary" }
      ]
    ]};
  }
}
var BACK_KB = { inline_keyboard: [
  [{ text: "🏠 ᴍᴀɪɴ ᴍᴇɴᴜ", callback_data: "/menu_view home" }, style: "primary"]
]};

// Old tracking is invalid now.
Bot.setProp({ name: "u_menu_msg", value: null, type: "json", user_telegramid: tid });

if (section === "home" || section === "owner" || section === "support") {
  // Full welcome, freshly tracked. owner/support are URL buttons now,
  // so any leftover fallback goes to the home path.
  //
  // V2.15: always send TEXT-ONLY here. This is already a FALLBACK (the
  // menu edit failed), and sending a photo here with on_error:
  // "/sys_ignore" would silently drop the whole message if the photo
  // URL is broken. Text-only is reliable and the user still gets the
  // menu + buttons. The photo is retried on the next /start via
  // renderWelcome().
  var text  = Bot.getProp("cfg_welcome_text",
    "👋 <b>ᴡᴇʟᴄᴏᴍᴇ ᴛᴏ ꜰɪʟᴇ ᴠᴀᴜʟᴛ!</b>\n\nꜱᴇɴᴅ ᴍᴇ ᴀɴʏ ꜰɪʟᴇ ᴛᴏ ꜱᴛᴏʀᴇ ɪᴛ ᴀɴᴅ ɢᴇᴛ ᴀ ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ.");
  Api.sendMessage({
    chat_id: dest,
    text: text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: buildMainKb(),
    on_result: "/sys_track",
    on_error: "/sys_ignore",
    bb_options: { kind: "menu", mkind: "text", tid: tid }
  });
  return;
}

// Any other section: send as a plain text message with a Back button.
var sectionText = {
  upload: "📤 ᴜᴘʟᴏᴀᴅ ᴍᴏᴅᴇ ɪꜱ ᴀᴄᴛɪᴠᴇ — ꜱᴇɴᴅ ᴍᴇ ᴀ ꜰɪʟᴇ ɴᴏᴡ.",
  help:   "❓ ʜᴇʟᴘ: ꜱᴇɴᴅ ᴀ ꜰɪʟᴇ ᴛᴏ ꜱᴛᴏʀᴇ ɪᴛ ᴀɴᴅ ɢᴇᴛ ᴀ ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ."
};
Api.sendMessage({
  chat_id: dest,
  text: sectionText[section] || "ᴍᴀɪɴ ᴍᴇɴᴜ.",
  parse_mode: "HTML",
  reply_markup: BACK_KB,
  on_error: "/sys_ignore"
});
