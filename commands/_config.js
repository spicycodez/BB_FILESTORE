/*CMD
command: /config
help: Internal — ALL bot configuration lives here. Edit the CONFIG block, Git Import, done. Auto-applies on every /start.
need_reply: false
CMD*/

/**
 * /config — THE configuration file. There is NO /set, /setphoto, /setup,
 * /admin or Properties-screen setup anywhere in this bot: everything is
 * configured HERE, in code.
 *
 * V2 CHANGES (vs V1):
 *   - 4 Force Join channels are PRE-SET as placeholders, all pointing to
 *     https://t.me/SpIcYxNeTwOrK — replace each entry with your own
 *     channel/group when ready.
 *   - OWNER_TEXT and SUPPORT_TEXT are GONE. The Owner and Support buttons
 *     on the /start menu are now DIRECT URL buttons (OWNER_URL / SUPPORT_URL),
 *     so tapping them opens the link immediately — no in-bot screen, no text.
 *
 * HOW TO CONFIGURE THE BOT
 *   1. Edit the CONFIG block below (your Telegram ID, storage channel,
 *      bot username, Force Join channels, photos, texts, OWNER_URL,
 *      SUPPORT_URL…).
 *   2. Commit + push to GitHub.
 *   3. In the Bots.Business app: Tools → Git Sync → Import from Git.
 *   4. Send /start — the new configuration is applied automatically.
 *
 * The CONFIG object is diffed against the last applied version on every
 * /start, so property writes only happen when something actually changed.
 *
 * After applying, this command continues the /start flow: it routes the
 * deep-link payload (file delivery or gated pending delivery) and
 * schedules /fj_check — which renders the Force Join interface or the
 * Main Welcome. A manual /config (typed by the owner) only re-applies
 * the configuration and does nothing else.
 */

// ==================================================================
// ==================  CONFIG — EDIT EVERYTHING HERE  ===============
// ==================================================================

var CONFIG = {

  // ---------------------------------------------------------------
  // REQUIRED — the bot will not fully work without these three.
  // ---------------------------------------------------------------

  // Your Telegram numeric ID (NOT your @username).
  // Message @userinfobot to see it. This ID owns the bot: only it can
  // use /broadcast. Example: 123456789
  OWNER_ID: 7581938684,

  // Private storage channel where uploaded files are copied.
  // The BOT must be an ADMIN (post messages) in this channel!
  // Public channel:  "@channelusername"   Private: "-1001234567890"
  STORAGE_CHANNEL: "-1005945434703",

  // Your bot's username WITHOUT @ (from @BotFather).
  // Used to build shareable links: https://t.me/ThisBot?start=ID
  BOT_USERNAME: "BOT_BUSINESS_DEMO_BOT",

  // ---------------------------------------------------------------
  // OPTIONAL — Force Join gate shown by /start until the user has
  // joined every channel listed here. Leave [] to disable the gate.
  // The BOT must be an ADMIN in every channel listed here!
  //   id    : "@username" or "-100…" id
  //   title : button label
  //   url   : optional custom join link — needed for PRIVATE channels
  //           (e.g. "https://t.me/+AbCdEf…"). Public channels may omit
  //           it; "https://t.me/username" is derived automatically.
  //
  // V2 ships 4 PLACEHOLDER entries — all pointing to the same channel
  // (https://t.me/SpIcYxNeTwOrK). Replace each one with your own
  // channel/group. The bot will verify membership for every entry, so
  // duplicates are fine as a starting point.
  // ---------------------------------------------------------------
  FORCE_JOIN_CHANNELS: [
    { id: "@SpIcYxNeTwOrK", title: "Channel 1", url: "https://t.me/SpIcYxNeTwOrK" }
  ],

  // Force Join interface photo: direct image URL ("https://…/pic.jpg")
  // or a Telegram file_id. Leave "" for no photo.
  FJ_PHOTO: "",

  // Force Join message (HTML). The remaining-channel list is appended
  // automatically. "" = built-in default.
  FJ_TEXT: "ᴊᴏɪɴ ɢʀᴏᴜᴘꜱ",

  // Verification success message — sent as a SEPARATE message when the
  // user has joined everything and presses Verify. "" = built-in default.
  VERIFIED_TEXT: "ᴠᴇʀɪꜰɪᴇᴅ",

  // ---------------------------------------------------------------
  // OPTIONAL — Main Welcome interface (shown after the gate passes).
  // ---------------------------------------------------------------

  // Welcome photo: image URL or Telegram file_id. "" = no photo.
  WELCOME_PHOTO: "",

  // Welcome message (HTML, caption if a photo is set — keep it under
  // 1000 characters when a photo is used). "" = built-in default.
  WELCOME_TEXT: "ʜᴇʏᴀᴀ ɪ ᴀᴍ ꜱᴛᴏʀɪɴɢ ʙᴏᴛ",

  // "Upload Files" screen text (HTML). "" = built-in default.
  UPLOAD_TEXT: "ꜱᴇɴᴛ ꜰɪʟᴇꜱ",

  // "Help" screen text (HTML). "" = built-in default.
  HELP_TEXT: "ᴛʜɪꜱ ɪꜱ ʜᴇʟᴘ",

  // ---------------------------------------------------------------
  // V2 NEW — Owner & Support are DIRECT URL buttons on the /start menu.
  // Tapping them opens the URL immediately — no in-bot text screen, no
  // OWNER_TEXT / SUPPORT_TEXT. Replace with your own contact / support
  // channel link. Leave "" to hide the button entirely.
  // ---------------------------------------------------------------
  OWNER_URL:   "https://t.me/FuckinRare",
  SUPPORT_URL: "https://t.me/SpIcYxNeTwOrK",

  // ---------------------------------------------------------------
  // OPTIONAL — behaviour switches.
  // ---------------------------------------------------------------

  // true  (default): media sent without pressing ⬆️ Upload Files is
  //                  stored anyway.  false: only after Upload Files.
  AUTO_STORE: true,

  // true  (default): file links require the Force Join pass first —
  //                  the file is delivered automatically after Verify.
  // false: links work for everyone immediately.
  GATE_LINKS: true,

  // Inline keyboard rows attached to EVERY broadcast copy, e.g.
  // [ [ { text: "Visit Site", url: "https://example.com" } ] ]
  // Leave null for no buttons.
  BROADCAST_BUTTONS: null
};

// ==================================================================
// ===============  END OF CONFIG — DO NOT EDIT BELOW  ==============
// ==================================================================

// ------------------------------------------------------------------
// Apply configuration (only when it changed)
//
// V2.1 HARDENING: the entire apply block is wrapped in try/catch so
// that a single bad setProp call (or a malformed CONFIG value) cannot
// break the whole /start flow. If anything throws, we log it and still
// schedule /fj_check so the user sees SOMETHING instead of the
// "😅 Something went wrong…" cascade.
//
// V2.2 ROOT-CAUSE FIX (Force Join never worked): Bots.Business CANNOT
// store a plain array without an explicit "json" type — the docs say
// "Arrays: use 'json' … Do not depend on array type inference." V1/V2
// wrote cfg_fj_channels WITHOUT the type, so the array was corrupted
// at rest. /fj_check then read garbage (a string like "[object Object]"
// with length 15), entered the Force Join path with fake "channels",
// and Api.getChatMember threw on chat_id: undefined → the "😅 Something
// went wrong…" error — ALWAYS, whether the user had joined or not.
// With FORCE_JOIN_CHANNELS: [] the empty value happened to survive, so
// the welcome path still worked. All array/object writes below now use
// the explicit "json" type.
//
// ------------------------------------------------------------------
// Apply configuration (only when it changed)
//
// V2.3: the /start → Force Join handover now uses Bot.runCommand
// (immediate, keeps the user/chat context) instead of a scheduled
// Bot.run. The whole force-join chain was rewritten to follow the
// proven pattern of BB_TempMailBot — see commands/_fj_check.js.
// APPLY_VERSION is baked into the change-stamp: bumping it forces a
// one-time re-apply of every cfg_* property after a Git Import even
// when CONFIG itself did not change.
// ------------------------------------------------------------------
var APPLY_VERSION = "v2.4";

// ------------------------------------------------------------------
// V2.4 ROOT-CAUSE FIX — "Can not parse JSON property 'cfg_config_json'
// with undefined value: undefined".
//
// V2.0–V2.3 stored the change-stamp — a STRING like "v2.3|{…json…}"
// — with the explicit "json" type. Bots.Business expects an OBJECT
// for json-typed properties ("pass the object itself"), and the
// "v2.3|" prefix is not valid JSON anyway: the stored record turned
// UNREADABLE, and every /start after the first apply crashed on the
// read below — BEFORE the Force Join chain ever got to run. That
// single poisoned record is why every fix so far "still showed the
// same" error message.
//
// V2.4 therefore:
//   1. uses a NEW property name ("cfg_config_stamp") — a fresh, clean
//      record; the old cfg_config_json record is never read again;
//   2. stores a SHORT HASH STRING with NO explicit type (plain string
//      inference — the safest storage form there is);
//   3. wraps EVERY property read in try/catch, so no record — however
//      corrupted — can ever kill /start again.
// ------------------------------------------------------------------
function cfgStampHash(s) {
  var h = 5381;
  for (var i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) & 0xffffffff;
  }
  return (h >>> 0).toString(16);
}

var cfgStr = "";
try {
  cfgStr = JSON.stringify(CONFIG);
} catch (eStamp) {
  // CONFIG is not serializable — most likely a syntax error in the
  // CONFIG block, or a value that has no JSON representation.
  cfgStr = "__unserializable__";
}
var stamp = APPLY_VERSION + "-" + cfgStampHash(APPLY_VERSION + "|" + cfgStr);

// Safe read of the applied stamp. An unreadable record counts as
// "not applied" -> one clean, idempotent re-apply.
function readAppliedStamp() {
  try {
    var applied = Bot.getProp("cfg_config_stamp", "");
    if (applied === undefined || applied === null) { return ""; }
    return String(applied);
  } catch (eRead) {
    return ""; // unreadable/poisoned record -> force re-apply
  }
}

if (readAppliedStamp() !== stamp) {

 try {
  Bot.setProp("cfg_owner_id", String(CONFIG.OWNER_ID || ""));

  var storageCh = String(CONFIG.STORAGE_CHANNEL || "").trim();
  if (storageCh && storageCh.charAt(0) !== "@" && storageCh.charAt(0) !== "-") {
    // Owner typo tolerance: accept a bare channel id and keep going.
    storageCh = "@" + storageCh;
  }
  Bot.setProp("cfg_storage_channel", storageCh);

  var botUname = String(CONFIG.BOT_USERNAME || "").trim().replace(/^@/, "");
  Bot.setProp("cfg_bot_username", botUname);

  // V2.2 FIX: sanitize every Force Join entry and store the array with
  // the explicit "json" type. Sanitizing here guarantees that
  // /fj_check and /fj_render only ever see well-formed {id, title, url}
  // objects — a malformed CONFIG entry can never crash the check loop.
  var fjRaw = Array.isArray(CONFIG.FORCE_JOIN_CHANNELS)
              ? CONFIG.FORCE_JOIN_CHANNELS : [];
  var fjClean = [];
  for (var f = 0; f < fjRaw.length; f++) {
    var e = fjRaw[f];
    if (e && e.id) {
      fjClean.push({
        id: e.id,
        title: e.title || String(e.id),
        url: e.url || ""
      });
    }
  }
  Bot.setProp("cfg_fj_channels", fjClean, "json");

  // V2.4: "empty" is written as "" (plain string), never as null —
  // null writes created records BB cannot read back. A saved "" is
  // false-like, so every reader's default kicks in automatically.
  Bot.setProp("cfg_fj_photo", String(CONFIG.FJ_PHOTO || "").trim());

  // V2.1 FIX: the welcome photo was never written in V1/V2 — the reader
  // in _fj_render.js always saw the default "". Write it now so the
  // WELCOME_PHOTO config value actually takes effect.
  Bot.setProp("cfg_welcome_photo", String(CONFIG.WELCOME_PHOTO || "").trim());

  // V2: text keys no longer include owner_text / support_text — those
  // sections are gone (Owner and Support are URL buttons now).
  var textKeys = [
    "fj_text", "verified_text", "welcome_text", "upload_text", "help_text"
  ];
  var textVals = {
    fj_text: CONFIG.FJ_TEXT,
    verified_text: CONFIG.VERIFIED_TEXT,
    welcome_text: CONFIG.WELCOME_TEXT,
    upload_text: CONFIG.UPLOAD_TEXT,
    help_text: CONFIG.HELP_TEXT
  };
  for (var t = 0; t < textKeys.length; t++) {
    var val = String(textVals[textKeys[t]] || "").trim();
    Bot.setProp("cfg_" + textKeys[t], val);
  }

  // V2 NEW: direct URL buttons on the main menu.
  Bot.setProp("cfg_owner_url",   String(CONFIG.OWNER_URL   || "").trim());
  Bot.setProp("cfg_support_url", String(CONFIG.SUPPORT_URL || "").trim());

  // V2: clear any stale owner_text / support_text from a V1 import so
  // nothing in the bot reads back the old values by mistake.
  Bot.setProp("cfg_owner_text",   "");
  Bot.setProp("cfg_support_text", "");

  // V2.2 FIX: arrays MUST be stored with the explicit "json" type
  // (BB docs: "Do not depend on array type inference").
  var bcBtns = (Array.isArray(CONFIG.BROADCAST_BUTTONS) && CONFIG.BROADCAST_BUTTONS.length)
    ? CONFIG.BROADCAST_BUTTONS : null;
  if (bcBtns) {
    Bot.setProp("cfg_bcast_buttons", bcBtns, "json");
  } else {
    Bot.setProp("cfg_bcast_buttons", ""); // no buttons ("" reads back falsy)
  }

  // V2.2 FIX: objects too get the explicit "json" type for safety.
  Bot.setProp("cfg_auto_store", { enabled: CONFIG.AUTO_STORE !== false }, "json");
  Bot.setProp("cfg_gate_links", { enabled: CONFIG.GATE_LINKS !== false }, "json");

  // V2.4: the stamp is a SHORT PLAIN STRING in a NEW property — never
  // store a string with the "json" type (that is exactly what poisoned
  // the old cfg_config_json record and crashed every /start).
  Bot.setProp("cfg_config_stamp", stamp);
 } catch (eApply) {
  // Something inside the apply block threw. Record the error message
  // on a debug property so the owner can inspect it with /debug, then
  // continue — the /start flow must not die here.
  try {
    Bot.setProp("cfg_last_apply_error",
      String((eApply && eApply.message) ? eApply.message : eApply));
  } catch (eSet) { /* ignore */ }
 }
}

// ------------------------------------------------------------------
// Continue the /start flow (only when invoked from the /start stub)
// ------------------------------------------------------------------
var o = options || {};

if (!o.tid) { return; } // manual /config — configuration applied, done

var payload = String(o.payload || "").trim();

// Legacy "pvt" payload and malformed payloads are ignored (PRD: the
// only entry command is /start; there are no alternative start paths).
if (payload && payload.toLowerCase() !== "pvt" &&
    /^[A-Za-z0-9_-]{1,64}$/.test(payload)) {

  var fileId = payload.toUpperCase();

  var chans = [];
  try {
    var rawChans = Bot.getProp("cfg_fj_channels", []);
    if (Array.isArray(rawChans)) { chans = rawChans; }
  } catch (eChans) { chans = []; } // unreadable record = no gate
  var gate = { enabled: true };
  try {
    var rawGate = Bot.getProp("cfg_gate_links", { enabled: true });
    if (rawGate && rawGate.enabled !== undefined) { gate = rawGate; }
  } catch (eGate) { gate = { enabled: true }; } // unreadable = default ON

  if (chans.length > 0 && gate.enabled !== false) {
    // Gate applies: remember the file and deliver it automatically
    // right after a successful verification (/fj_render does it).
    //
    // V2.5 ROOT-CAUSE FIX — "files are not delivered when the unique
    // link is clicked". The previous json-typed Bot.setProp write was
    // unreadable from /fj_render via Bot.getProp({name,user_telegramid})
    // — BB silently returned undefined for json-typed user-scoped
    // properties read through that object form, so pd.id was always
    // falsy and /get_files was NEVER invoked. The welcome menu showed
    // up, the file did not.
    //
    // TempMailBot's proven pattern: store user-scoped JSON as a STRING
    // via User.setProperty(...,"string") + JSON.stringify, and read it
    // back with User.getProperty + JSON.parse.
    //
    // V2.6 BELT-AND-SUSPENDERS — the pending file is ALSO mirrored into
    // a BOT-level property keyed by the user's telegram id
    // ("fs_deliv:<tid>", plain string). /fj_render reads it with a plain
    // Bot.getProp(name) — the exact read form already proven to work in
    // this very callback chain (cfg_fj_channels / cfg_welcome_text are
    // read that way in /fj_render and the interface renders fine). If
    // the user-scoped record ever comes back empty, the mirror still
    // delivers the file. Two independent storage paths, one delivery.
    var pendStr = JSON.stringify({ id: fileId });
    try {
      if (user && user.telegramid) {
        User.setProperty("u_pend_deliv", pendStr, "string");
      } else {
        // Defensive fallback if /config ever runs without a current user
        // (shouldn't happen — /start guards it — but never crash /start).
        Bot.setProp({
          name: "u_pend_deliv",
          value: pendStr,
          type: "string",
          user_telegramid: o.tid
        });
      }
    } catch (ePend) {
      // Last-resort fallback: keep going — verification still runs,
      // the user simply re-clicks the link if delivery was missed.
    }
    try {
      Bot.setProp("fs_deliv:" + o.tid, pendStr, "string");
    } catch (eMirror) {
      // Mirror write failed — the primary user-scoped record still stands.
    }
  } else {
    // No gate: deliver immediately. Direct runCommand — the delivery
    // keeps this chain's user context (V2.3).
    Bot.runCommand("/get_files", { id: fileId, dest: o.chat_id });
    return;
  }
}

// Plain /start (or gated payload) — fresh membership check. /fj_render
// decides: Force Join interface (only un-joined channels) or Main Welcome.
// V2.3: direct runCommand keeps the user context — /fj_check fires the
// getChatMember chain for the user pressing /start.
Bot.runCommand("/fj_check", { phase: "start" });
