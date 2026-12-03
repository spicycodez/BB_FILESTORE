/*CMD
command: fj_new
help: Internal — Force Join edit failed, re-send a fresh Force Join message
need_reply: false
CMD*/

/**
 * fj_new — internal on_error callback for Force Join message edits
 * (editMessageText / editMessageCaption fired by /fj_render in the
 * verify phase). Declared and referenced WITHOUT a slash — the exact
 * callback form used by the working force join in BB_TempMailBot.
 *
 * The old message was deleted or is not editable anymore, so render a
 * brand new Force Join interface instead. No bb_options: the callback
 * keeps the sender's user context (TempMailBot-proven), which is all
 * /fj_render needs. Phase "new" re-uses the fresh results still stored
 * in u_fj_res, so only the channels that are actually still un-joined
 * are listed.
 */

if (!user || !user.telegramid) { return; }

Bot.runCommand("/fj_render", { phase: "new" });
