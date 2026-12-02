/*CMD
command: /sys_ignore
help: Internal — no-op sink for ignored on_result/on_error callbacks
need_reply: false
CMD*/

/**
 * /sys_ignore — deliberate no-op. Used as on_result/on_error for calls
 * whose outcome does not matter (metadata posts, deletes, greetings).
 */

// no-op
