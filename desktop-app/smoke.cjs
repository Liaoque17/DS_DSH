'use strict'

/**
 * Smoke test for the server lifecycle (no Electron): start `pnpm dsh web` on a
 * free port, confirm it serves HTTP, then confirm `stop()` frees the port.
 *
 * Usage: `node smoke.cjs [port]` (default 3199).
 */

const { ensureServer, httpAnswers, portInUse } = require('./server.cjs')
const { dirname } = require('node:path')

const REPO_ROOT = dirname(__dirname)
const HOST = '127.0.0.1'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function main() {
  let port = Number(process.argv[2] || '3199')
  while (await portInUse(HOST, port)) port += 1
  console.log(`smoke: using free port ${port}`)

  const server = await ensureServer({ repoRoot: REPO_ROOT, host: HOST, port })
  if (!server.spawned) {
    throw new Error('smoke: expected ensureServer to spawn on a free port')
  }
  console.log(`smoke: server ready at ${server.url}`)

  if (!(await httpAnswers(server.url))) {
    throw new Error('smoke: server stopped answering after ready')
  }

  server.stop()
  // Give taskkill a moment to reap the tree, then confirm the port is free.
  for (let i = 0; i < 20 && (await portInUse(HOST, port)); i += 1) {
    await sleep(250)
  }
  if (await portInUse(HOST, port)) {
    throw new Error('smoke: port still in use after stop()')
  }
  console.log('smoke: PASS (spawned, served, stopped, port released)')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
