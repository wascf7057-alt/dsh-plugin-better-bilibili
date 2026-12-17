/* BetterBilibili main hook: load an extra isolated-world preload without touching
 * Bilibili's hash-checked runtime preload. It is required by the wrapper
 * package entry point before the original index.js runs. */
const { app, session } = require('electron')
const path = require('node:path')

const BRIDGE_PRELOAD = path.join(__dirname, 'better-bilibili-preload.js')
const registeredSessions = new WeakSet()

function addBridgePreload(targetSession) {
  if (!targetSession || registeredSessions.has(targetSession)) return
  try {
    const preloads = typeof targetSession.getPreloads === 'function' ? targetSession.getPreloads() : []
    if (!preloads.includes(BRIDGE_PRELOAD)) {
      targetSession.setPreloads([...preloads, BRIDGE_PRELOAD])
    }
    registeredSessions.add(targetSession)
  } catch {
    // The next ready/session-created hook will retry once the session is ready.
  }
}

try {
  addBridgePreload(session.defaultSession)
} catch {}

// Register before loading the original entry script so our ready listeners run
// before Bilibili creates its windows.
try {
  app.once('ready', () => addBridgePreload(session.defaultSession))
  app.whenReady().then(() => addBridgePreload(session.defaultSession)).catch(() => {})
} catch {}
app.on('session-created', (createdSession) => addBridgePreload(createdSession))

require('./index.js')
