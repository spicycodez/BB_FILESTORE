/*CMD
command: /fj_verify
help: Verify button — fresh re-check of all configured channels
need_reply: false
CMD*/

/**
 * /fj_verify — inline button callback (callback_data: "/fj_verify").
 *
 * PRD behaviour:
 *  - NEVER grants access by itself: it always starts a fresh membership
 *    check of ALL configured channels (/fj_check, phase "verify").
 *  - After the check, /fj_render:
 *      * removes joined channels from the Force Join interface and shows
 *        only the remaining ones, or
 *      * if everything is joined: sends a separate verification success
 *        message and opens the Main Welcome interface.
 */

if (!user || !chat || chat.chat_type !== "private") { return; }

// Acknowledge the click so Telegram stops the loading spinner.
if (request && request.id) {
  Api.answerCallbackQuery({ callback_query_id: request.id });
}

Bot.runCommand("/fj_check", { phase: "verify" });
