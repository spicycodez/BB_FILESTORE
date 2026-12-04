/*CMD
command: fj_photo_fb
help: Internal — sendPhoto failed (bad URL / not an image / Telegram can't fetch), re-render as text-only
need_reply: false
CMD*/

/**
 * fj_photo_fb — internal on_error callback for Api.sendPhoto calls in
 * /fj_render (welcome photo AND force-join photo).
 *
 * V2.15 FIX — "When I paste Welcome Image URL or Force Join URL it's
 * not working, not sending messages."
 *
 * Root cause: /fj_render used Api.sendPhoto with on_error: "/sys_ignore".
 * When the photo URL was invalid, not a direct image, or Telegram couldn't
 * fetch it, sendPhoto FAILED and the error was silently ignored — the
 * user saw NOTHING (no message, no buttons, no feedback). The bot
 * appeared completely broken.
 *
 * Fix: sendPhoto now uses on_error: "fj_photo_fb" (this command). When
 * sendPhoto fails, this callback:
 *   1. Sets the user flag u_skip_photo = "1"
 *   2. Re-runs /fj_render with the same phase
 * /fj_render sees the flag and sends the TEXT-ONLY version (Api.sendMessage
 * with the same text + buttons, no photo). The user always sees the
 * message and buttons, even if the photo URL is broken.
 *
 * The flag is cleared by /fj_track after a successful send (photo or
 * text), so the NEXT render tries the photo again (in case the URL was
 * temporarily unavailable).
 */

if (!user || !user.telegramid) { return; }

// Set the skip-photo flag so /fj_render sends text-only on re-render.
try { User.setProperty("u_skip_photo", "1", "string"); } catch (eFlag) {}

// Re-render with the same phase. /fj_render reads u_fj_phase to know
// whether this is a "start" or "verify" render. The membership results
// in u_fj_res are still valid (the check already completed), so
// /fj_render renders the correct interface — just without the photo.
var phase = "start";
try { phase = String(User.getProperty("u_fj_phase") || "start"); } catch (ePh) {}

Bot.runCommand("/fj_render", { phase: phase });
