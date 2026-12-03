/*CMD
command: fj_checked
help: Internal — sequential getChatMember result processor (one channel per call)
need_reply: false
CMD*/

/**
 * fj_checked — internal callback command. Declared WITHOUT a slash and
 * referenced without a slash in  on_result / on_error  — the exact form
 * used by the working force join in BB_TempMailBot:
 *
 *   Api.getChatMember({ chat_id: "@channel", user_id: id, on_result: "check" })
 *   → command "check" reads  options.result.status
 *
 * The callback keeps the ORIGINAL user + chat + request context (proven
 * by TempMailBot: its check callback uses request.id and routes to the
 * user's dashboard), so User.* properties work here directly.
 *
 * Chain: record the result of channel[u_fj_idx] into u_fj_res, then fire
 * the getChatMember for the next channel — or, after the LAST channel,
 * hand over to /fj_render which builds the Force Join screen / Welcome.
 *
 * Result digits in u_fj_res:  "1" joined · "0" not joined · "2" error ⚠️
 * An error result (on_error fired, or missing result) is recorded as "2"
 * and treated as NOT joined — the safe side for a gate.
 */

if (!user || !user.telegramid) { return; }

var tid = user.telegramid;

// ------------------------------------------------------------------
// V2.10: read the pending file id. Priority:
//   1. options.bb_options.pendId (forwarded by getChatMember)
//   2. User.getProperty("u_fj_pend") — the SAME User.setProperty pattern
//      as u_fj_phase / u_fj_idx / u_fj_res, which are PROVEN to survive
//      this exact callback chain (FJ check state works).
//   3. Bot.getProp("fs_deliv:<tid>") — bot-level safety net.
// The u_fj_pend property is written in /fj_check right before the first
// getChatMember fires, so it's committed at the same point as u_fj_phase.
// ------------------------------------------------------------------
var pendId = "";
try {
  if (options && options.bb_options && options.bb_options.pendId) {
    var pp = String(options.bb_options.pendId).trim();
    if (pp && /^[A-Za-z0-9_-]{1,64}$/.test(pp)) { pendId = pp.toUpperCase(); }
  }
} catch (ePend) { pendId = ""; }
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
// Read this callback's membership result (TempMailBot-proven shape:
// options.result.status — member / administrator / creator / left / …)
// ------------------------------------------------------------------
var joined = false;
var errored = false;

if (options && options.result && options.result.status) {
  var st = options.result.status;
  if (st === "member" || st === "administrator" || st === "creator") {
    joined = true;
  } else if (st === "restricted" && options.result.is_member === true) {
    joined = true; // restricted but still a member of the channel
  }
} else {
  // on_error fired, or the result is missing/unreadable.
  errored = true;
}

// ------------------------------------------------------------------
// Where are we in the chain?
// ------------------------------------------------------------------
// V2.4: guarded read — see /fj_check. Must never throw.
var channels = [];
try {
  var rawChannels = Bot.getProp("cfg_fj_channels", []);
  if (Array.isArray(rawChannels)) { channels = rawChannels; }
} catch (eChans) { channels = []; } // unreadable record = stop the chain cleanly

var idx = parseInt(User.getProperty("u_fj_idx") || "0", 10);
if (isNaN(idx) || idx < 0) { idx = 0; }

var resStr = String(User.getProperty("u_fj_res") || "");
var parts = (resStr === "") ? [] : resStr.split(",");

// Record this channel's result (pad any gaps defensively).
for (var p = 0; p < idx; p++) {
  if (parts[p] === undefined) { parts[p] = "2"; }
}
parts[idx] = errored ? "2" : (joined ? "1" : "0");

User.setProperty("u_fj_res", parts.join(","), "string");

// ------------------------------------------------------------------
// Find the next channel with a usable id (skip malformed entries by
// marking them "2" — never fire getChatMember on a broken chat_id).
// ------------------------------------------------------------------
var next = idx + 1;
while (next < channels.length && !(channels[next] && channels[next].id)) {
  parts[next] = "2";
  next++;
}

User.setProperty("u_fj_res", parts.join(","), "string");

if (next < channels.length) {
  // Continue the chain with the next channel.
  // V2.8: forward pendId via bb_options so the next fj_checked has it.
  User.setProperty("u_fj_idx", String(next), "string");
  Api.getChatMember({
    chat_id: channels[next].id,
    user_id: tid,
    on_result: "fj_checked",
    on_error: "fj_checked",
    bb_options: { pendId: pendId }
  });
  return;
}

// ------------------------------------------------------------------
// All channels checked — render the interface.
// V2.8: forward pendId to /fj_render so it can deliver the file when
// the user has joined everything.
// ------------------------------------------------------------------
var phase = String(User.getProperty("u_fj_phase") || "start");
Bot.runCommand("/fj_render", { phase: phase, pendId: pendId });
