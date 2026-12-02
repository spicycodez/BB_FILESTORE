/*CMD
command: /bcast_created
help: Internal — broadcast task created: store id and schedule the reporter
need_reply: false
CMD*/

/**
 * /bcast_created — on_create callback of Bot.runAll. Saves the task id
 * and schedules the first status report (/bcast_report) after 60 seconds.
 */

var t = options && options.run_all_task ? options.run_all_task : null;

Bot.setProp("bcast_task", {
  id: t && t.id ? t.id : 0,
  t0: Date.now(),
  tries: 0
}, "json");

Bot.clearRunAfter({ label: "brep" });
Bot.run({
  command: "/bcast_report",
  run_after: 60,
  label: "brep"
});
