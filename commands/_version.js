/*CMD
command: /version
help: Print the deployed bot version — use to verify V2.5 was imported
need_reply: false
CMD*/

/**
 * /version — simplest possible diagnostic. Sends one short message with
 * the deployed version string. Use this RIGHT AFTER a Git Import to
 * confirm V2.5 actually reached the bot:
 *
 *   • If you see "ᴠ2.5 — ʙʙ_ꜰɪʟᴇꜱᴛᴏʀᴇᴠ2"  →  V2.5 is deployed.
 *   • If you see nothing, an old error, or a V2.4-style reply       →  V2.5
 *     is NOT deployed; redo Tools → Git Sync → Import from Git.
 *
 * This command makes NO Api calls, reads NO properties, and has NO
 * dependencies on any other command — if it fails to reply, the problem
 * is platform-level (bot not running, token invalid, BB→Telegram down),
 * not a code bug.
 */

Bot.sendMessage("ᴠ2.5 — ʙʙ_ꜰɪʟᴇꜱᴛᴏʀᴇᴠ2");
