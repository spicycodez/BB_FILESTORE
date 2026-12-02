/*CMD
command: /bstat
help: Internal — broadcast delivery counters (ok / error)
need_reply: false
CMD*/

/**
 * /bstat — on_result/on_error handler of every broadcast copyMessage.
 * options.result present  -> success counter
 * options.error present   -> error counter
 *
 * Counters are approximate under concurrency (read-modify-write is not
 * atomic across parallel executions) — good enough for the completion
 * summary; exact delivery details live in the Broadcasts screen.
 */

if (!options) { return; }

var isErr = !!(options.error) || !(options.result);
var key = isErr ? "bstat_err" : "bstat_ok";

var c = Bot.getProp(key, { n: 0 });
c.n = (c.n || 0) + 1;
Bot.setProp(key, c, "json");
