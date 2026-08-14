'use strict'

/**
 * Server lifecycle for the DeepSeek Harness desktop app.
 *
 * Starts `pnpm dsh web` in the harness checkout when nothing is listening on
 * the served port, waits until it answers HTTP, and exposes `stop()` to tear
 * the process tree down on exit. Pure Node (no Electron imports) so the logic
 * is testable with `node smoke.cjs`.
 */

const { spawn } = require('node:child_process')
const { createConnection } = require('node:net')
const http = require('node:http')

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Whether a TCP listener already answers on host:port.
 * @param {string} host - loopback host to probe.
 * @param {number} port - port to probe.
 * @returns {Promise<boolean>} true when a listener accepts the connection.
 */
function portInUse(host, port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port })
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => resolve(false))
  })
}

/**
 * Whether the URL answers HTTP. Any response status counts as "serving".
 * @param {string} url - absolute http URL.
 * @param {number} timeoutMs - per-attempt timeout.
 * @returns {Promise<boolean>} true when a response arrives before the timeout.
 */
function httpAnswers(url, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume()
      resolve(true)
    })
    req.setTimeout(timeoutMs, () => {
      req.destroy()
      resolve(false)
    })
    req.once('error', () => resolve(false))
  })
}

/**
 * Poll url until it answers HTTP, a timeout elapses, or the child exits.
 * @param {string} url - absolute http URL.
 * @param {number} timeoutMs - total budget.
 * @param {() => boolean} hasExited - reports whether the spawned child ended.
 * @returns {Promise<boolean>} true when the server answered in time.
 */
async function waitForHttp(url, timeoutMs, hasExited) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (hasExited()) return false
    if (await httpAnswers(url)) return true
    if (Date.now() >= deadline) return false
    await sleep(500)
  }
}

/**
 * Make sure a dsh web server answers at host:port, starting one when the port
 * is free.
 * @param {object} options
 * @param {string} options.repoRoot - harness checkout root (cwd for pnpm).
 * @param {string} options.host - loopback host to serve and probe.
 * @param {number} options.port - served port.
 * @param {number} [options.readyTimeoutMs=90000] - readiness budget.
 * @returns {Promise<{ url: string, spawned: boolean, stop: () => void }>}
 *   `spawned` is true only when this call started the process, so callers
 *   should only `stop()` (which kills the whole tree) in that case.
 */
async function ensureServer({ repoRoot, host, port, readyTimeoutMs = 90000 }) {
  const url = `http://${host}:${port}`
  if (await portInUse(host, port)) {
    if (await httpAnswers(url)) return { url, spawned: false, stop() {} }
    throw new Error(
      `desktop-app: port ${port} is in use but does not answer HTTP; stop the other process first`,
    )
  }

  // `ignore`, not `inherit`: the Electron window may be launched without a
  // console, so the child must not depend on inheriting stdio handles. A
  // failing spawn is still reported through the exit event below.
  const child = spawn('pnpm', ['dsh', 'web', '--port', String(port)], {
    cwd: repoRoot,
    shell: true,
    stdio: 'ignore',
    windowsHide: true,
    env: process.env,
  })
  let exited = false
  child.once('exit', () => {
    exited = true
  })

  const ready = await waitForHttp(url, readyTimeoutMs, () => exited)
  if (!ready) {
    if (exited) {
      throw new Error(
        `desktop-app: 'pnpm dsh web' exited before serving (code ${String(child.exitCode)}); run it in a terminal to see the error`,
      )
    }
    throw new Error(
      `desktop-app: server did not answer at ${url} within ${String(readyTimeoutMs)}ms`,
    )
  }

  const stop = () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    if (process.platform === 'win32') {
      // `pnpm` spawns the real server as a descendant; kill the whole tree.
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      })
    } else {
      child.kill('SIGTERM')
    }
  }

  return { url, spawned: true, stop }
}

module.exports = { ensureServer, portInUse, httpAnswers }
