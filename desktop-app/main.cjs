'use strict'

/**
 * Electron main process for the DeepSeek Harness desktop window.
 *
 * On launch it ensures a `dsh web` server is answering (starting one if the
 * port is free), then opens a native window at that URL. Quitting closes only
 * the server this process started.
 */

const { app, BrowserWindow, dialog, shell } = require('electron')
const { dirname } = require('node:path')
const { ensureServer } = require('./server.cjs')

const REPO_ROOT = dirname(__dirname)
const HOST = '127.0.0.1'
const PORT = Number(process.env.DSH_DESKTOP_PORT || '3080')
// Hidden-window smoke run: load once, report, and quit (DSH_DESKTOP_SMOKE=1).
const SMOKE = process.env.DSH_DESKTOP_SMOKE === '1'

/** @type {{ url: string, spawned: boolean, stop: () => void } | null} */
let server = null
/** @type {BrowserWindow | null} */
let mainWindow = null

if (SMOKE) app.disableHardwareAcceleration()

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(boot, onBootError)
}

async function boot() {
  server = await ensureServer({ repoRoot: REPO_ROOT, host: HOST, port: PORT })
  createWindow(server.url)
  if (SMOKE) {
    const timeout = setTimeout(() => {
      console.error('DSH_DESKTOP_SMOKE: window did not load in time')
      app.exit(1)
    }, 30000)
    mainWindow.webContents.once('did-finish-load', () => {
      clearTimeout(timeout)
      console.log(`DSH_DESKTOP_SMOKE: loaded ${server.url}`)
      app.quit()
    })
  }
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    show: !SMOKE,
    title: 'DeepSeek Harness',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // Open external links in the default browser instead of a second window.
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith('http://') || target.startsWith('https://')) {
      shell.openExternal(target)
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('did-fail-load', (_event, code, description) => {
    dialog.showErrorBox(
      'DeepSeek Harness 无法加载页面',
      `加载 ${url} 失败 (${code}): ${description}`,
    )
  })

  mainWindow.loadURL(url)
  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function onBootError(error) {
  dialog.showErrorBox(
    'DeepSeek Harness 启动失败',
    String(error && error.message ? error.message : error),
  )
  app.quit()
}

app.on('window-all-closed', () => {
  app.quit()
})

app.on('will-quit', () => {
  if (server && server.spawned) server.stop()
})
