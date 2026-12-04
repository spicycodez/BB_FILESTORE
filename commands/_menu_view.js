/*CMD
command: /menu_view
help: Internal — main menu sections, edited into ONE self-updating message
need_reply: false
CMD*/

/**
 * /menu_view — inline button callback. callback_data carries the section:
 *   /menu_view upload | help | home
 *
 * PRD: "Main menu navigation must operate through one self-updating
 * message." The welcome message (photo or text) is tracked in u_menu_msg;
 * every section is rendered by EDITING that same message — the photo
 * stays, only the caption/text and the keyboard change. The "home"
 * section restores the welcome content and main buttons.
 *
 * V2 CHANGE: there is NO "owner" or "support" section anymore. The Owner
 * and Support buttons on the main menu are DIRECT URL buttons (open the
 * link immediately). They never reach /menu_view. Any stray
 * /menu_view owner or /menu_view support callback is routed to "home".
 */

if (!user || !chat || chat.chat_type !== "private") { return; }

if (request && request.id) {
  Api.answerCallbackQuery({ callback_query_id: request.id });
}

var section = String(params || "home").trim().toLowerCase();
var tid = user.telegramid;

// ------------------------------------------------------------------
// Defaults (personalized texts are set in the CONFIG block of
// commands/_config.js — the only place this bot is configured)
// ------------------------------------------------------------------
var DEFAULT_WELCOME_TEXT =
  "👋 <b>ᴡᴇʟᴄᴏᴍᴇ ᴛᴏ ꜰɪʟᴇ ᴠᴀᴜʟᴛ!</b>\n\n" +
  "ɪ ꜱᴛᴏʀᴇ ʏᴏᴜʀ ꜰɪʟᴇꜱ ɪɴ ᴀ ᴘʀɪᴠᴀᴛᴇ ᴛᴇʟᴇɢʀᴀᴍ ꜱᴛᴏʀᴀɢᴇ ᴄʜᴀɴɴᴇʟ ᴀɴᴅ ɢɪᴠᴇ ʏᴏᴜ " +
  "ᴏɴᴇ ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ ꜰᴏʀ ᴇᴀᴄʜ ᴜᴘʟᴏᴀᴅ — ꜱɪɴɢʟᴇ ꜰɪʟᴇꜱ ᴏʀ ᴡʜᴏʟᴇ ᴀʟʙᴜᴍꜱ.\n\n" +
  "⬆️ ᴛᴀᴘ <b>ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ</b> ᴛᴏ ʙᴇɢɪɴ — ᴏʀ ꜱɪᴍᴘʟʏ ꜱᴇɴᴅ ᴍᴇ ᴀɴʏ ꜰɪʟᴇ.\n" +
  "🔗 ᴀɴʏᴏɴᴇ ᴡɪᴛʜ ʏᴏᴜʀ ʟɪɴᴋ ɢᴇᴛꜱ ᴛʜᴇ ᴏʀɪɢɪɴᴀʟ ꜰɪʟᴇꜱ ʙᴀᴄᴋ.";
var DEFAULT_UPLOAD_TEXT =
  "📤 <b>ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ</b>\n\n" +
  "ꜱᴇɴᴅ ᴍᴇ ᴀɴʏ ꜰɪʟᴇ ɴᴏᴡ:\n" +
  "• ᴅᴏᴄᴜᴍᴇɴᴛꜱ, ᴘʜᴏᴛᴏꜱ, ᴠɪᴅᴇᴏꜱ, ᴀᴜᴅɪᴏ, ᴠᴏɪᴄᴇ ɴᴏᴛᴇꜱ, ꜱᴛɪᴄᴋᴇʀꜱ\n" +
  "• ꜱᴇɴᴅ ꜱᴇᴠᴇʀᴀʟ ꜰɪʟᴇꜱ ᴛᴏɢᴇᴛʜᴇʀ ᴀꜱ ᴏɴᴇ ᴀʟʙᴜᴍ ᴛᴏ ɢᴇᴛ ᴀ ꜱɪɴɢʟᴇ ʟɪɴᴋ " +
  "ꜰᴏʀ ᴛʜᴇ ᴡʜᴏʟᴇ ʙᴀᴛᴄʜ\n\n" +
  "ʏᴏᴜʀ ꜰɪʟᴇꜱ ᴀʀᴇ ᴄᴏᴘɪᴇᴅ ᴛᴏ ᴀ ᴘʀɪᴠᴀᴛᴇ ꜱᴛᴏʀᴀɢᴇ ᴄʜᴀɴɴᴇʟ ᴀɴᴅ ᴀ ᴜɴɪǫᴜᴇ " +
  "ꜱʜᴀʀᴇᴀʙʟᴇ ʟɪɴᴋ ɪꜱ ɢᴇɴᴇʀᴀᴛᴇᴅ ɪɴꜱᴛᴀɴᴛʟʏ.\n\n" +
  "ᴘʀᴇꜱꜱ <b>ᴍᴀɪɴ ᴍᴇɴᴜ</b> ᴏʀ ꜱᴇɴᴅ /cancel ᴡʜᴇɴ ʏᴏᴜ ᴀʀᴇ ᴅᴏɴᴇ.";
var DEFAULT_HELP_TEXT =
  "❓ <b>ʜᴇʟᴘ — ʜᴏᴡ ᴛʜɪꜱ ʙᴏᴛ ᴡᴏʀᴋꜱ</b>\n\n" +
  "📤 <b>ᴜᴘʟᴏᴀᴅ</b>\nꜱᴇɴᴅ ᴀɴʏ ꜰɪʟᴇ. ꜱᴇɴᴅ ꜱᴇᴠᴇʀᴀʟ ꜰɪʟᴇꜱ ᴛᴏɢᴇᴛʜᴇʀ ᴀꜱ ᴀɴ " +
  "ᴀʟʙᴜᴍ ᴛᴏ ʀᴇᴄᴇɪᴠᴇ ᴏɴᴇ ʟɪɴᴋ ꜰᴏʀ ᴛʜᴇ ᴡʜᴏʟᴇ ʙᴀᴛᴄʜ.\n\n" +
  "🔗 <b>ꜱʜᴀʀᴇ</b>\nᴇᴠᴇʀʏ ᴜᴘʟᴏᴀᴅ ɢᴇᴛꜱ ᴀ ᴜɴɪǫᴜᴇ ʟɪɴᴋ. ᴀɴʏᴏɴᴇ ᴡʜᴏ ᴏᴘᴇɴꜱ ɪᴛ " +
  "ʀᴇᴄᴇɪᴠᴇꜱ ᴛʜᴇ ᴏʀɪɢɪɴᴀʟ ꜰɪʟᴇꜱ — ᴀʟʙᴜᴍꜱ ᴄᴏᴍᴇ ʙᴀᴄᴋ ɪɴ ᴛʜᴇɪʀ ᴏʀɪɢɪɴᴀʟ " +
  "ᴏʀᴅᴇʀ.\n\n" +
  "🔒 <b>ᴘʀɪᴠᴀᴛᴇ ꜱᴛᴏʀᴀɢᴇ</b>\nꜰɪʟᴇꜱ ʟɪᴠᴇ ɪɴ ᴛʜᴇ ᴏᴡɴᴇʀ'ꜱ ᴘʀɪᴠᴀᴛᴇ ꜱᴛᴏʀᴀɢᴇ " +
  "ᴄʜᴀɴɴᴇʟ. ʟɪɴᴋꜱ ᴋᴇᴇᴘ ᴡᴏʀᴋɪɴɢ ᴜɴᴛɪʟ ᴛʜᴇ ᴏᴡɴᴇʀ ʀᴇᴍᴏᴠᴇꜱ ᴛʜᴇᴍ.";

// V2: build the main keyboard dynamically. Owner and Support are URL
// buttons (open the link directly). Empty URL = omit that button.
// V2.1: wrapped in try/catch — fallback to a minimal hardcoded keyboard.
function buildMainKb() {
  try {
    var row1 = [
      { text: "⬆️ ᴜᴘʟᴏᴀᴅ ꜰɪʟᴇꜱ", callback_data: "/menu_view upload" , style: "primary" },
      { text: "❓ ʜᴇʟᴘ",          callback_data: "/menu_view help" , style: "primary" }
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

// ------------------------------------------------------------------
// Resolve section content (V2: only upload / help / home — owner and
// support are URL buttons, not callbacks. A stray /menu_view owner or
// /menu_view support is treated as "home" so nothing breaks.)
// ------------------------------------------------------------------
var text = "";
var markup = BACK_KB;
var newMode = "none";

if (section === "upload") {
  text = Bot.getProp("cfg_upload_text", DEFAULT_UPLOAD_TEXT);
  newMode = "upload";
} else if (section === "help") {
  text = Bot.getProp("cfg_help_text", DEFAULT_HELP_TEXT);
} else {
  section = "home";
  text = Bot.getProp("cfg_welcome_text", DEFAULT_WELCOME_TEXT);
  markup = buildMainKb();
}

// Upload mode stays active only while the user is on the upload screen.
Bot.setProp({
  name: "u_mode",
  value: { m: newMode },
  type: "json",
  user_telegramid: tid
});

// ------------------------------------------------------------------
// Edit the ONE self-updating menu message
// ------------------------------------------------------------------
var msg = Bot.getProp({ name: "u_menu_msg", user_telegramid: tid, default_value: null });

if (!msg || !msg.chat_id || !msg.message_id) {
  // Menu message unknown (e.g. user deleted it) -> send a fresh welcome.
  Api.sendMessage({
    chat_id: chat.chatid,
    text: Bot.getProp("cfg_welcome_text", DEFAULT_WELCOME_TEXT),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: buildMainKb(),
    on_result: "/sys_track",
    on_error: "/sys_ignore",
    bb_options: { kind: "menu", mkind: "text", tid: tid }
  });
  return;
}

if (msg.kind === "photo") {
  Api.editMessageCaption({
    chat_id: msg.chat_id,
    message_id: msg.message_id,
    caption: text,
    parse_mode: "HTML",
    reply_markup: markup,
    on_error: "/menu_fallback",
    bb_options: { tid: tid, section: section }
  });
} else {
  Api.editMessageText({
    chat_id: msg.chat_id,
    message_id: msg.message_id,
    text: text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: markup,
    on_error: "/menu_fallback",
    bb_options: { tid: tid, section: section }
  });
}
