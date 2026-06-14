'use strict';

const { app, BrowserWindow, shell, ipcMain } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const os = require('os');

const DIST = path.join(__dirname, '..', 'dist', 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
  '.map': 'application/json',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url.split('?')[0];
      let filePath = path.join(DIST, url === '/' ? 'index.html' : url);

      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

      fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
          filePath = path.join(DIST, 'index.html');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
        } else {
          const ext = path.extname(filePath).toLowerCase();
          res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'max-age=3600');
        }
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => {
          res.statusCode = 404;
          res.end('Not found');
        });
        stream.pipe(res);
      });
    });

    server.listen(0, '127.0.0.1', () => {
      resolve(server.address().port);
    });
  });
}

// ─── Terminal Real via IPC ───────────────────────────────────────────────────
const sessions = new Map();
let sessionCounter = 0;

function getShell() {
  if (process.platform === 'win32') {
    return { cmd: process.env.ComSpec || 'cmd.exe', args: [] };
  }
  const sh = process.env.SHELL || '/bin/bash';
  return { cmd: sh, args: ['--norc', '--noprofile'] };
}

ipcMain.handle('terminal:spawn', (event) => {
  const id = ++sessionCounter;
  const { cmd, args } = getShell();

  const proc = spawn(cmd, args, {
    cwd: os.homedir(),
    env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  sessions.set(id, proc);

  const send = (data) => {
    try { event.sender.send(`terminal:data:${id}`, data); } catch {}
  };

  proc.stdout.on('data', d => send(d.toString('utf8')));
  proc.stderr.on('data', d => send(d.toString('utf8')));

  proc.on('exit', (code) => {
    try { event.sender.send(`terminal:exit:${id}`, code ?? 0); } catch {}
    sessions.delete(id);
  });

  proc.on('error', (err) => {
    send(`\r\n[Erro ao iniciar shell: ${err.message}]\r\n`);
    sessions.delete(id);
  });

  return { id, shell: cmd, home: os.homedir(), platform: process.platform };
});

ipcMain.on('terminal:write', (_event, { id, data }) => {
  const proc = sessions.get(id);
  if (proc && proc.stdin.writable) {
    proc.stdin.write(data);
  }
});

ipcMain.on('terminal:kill', (_event, { id }) => {
  const proc = sessions.get(id);
  if (proc) {
    try { proc.kill('SIGTERM'); } catch {}
  }
  sessions.delete(id);
});

ipcMain.handle('terminal:info', () => ({
  platform: process.platform,
  home: os.homedir(),
  shell: getShell().cmd,
  arch: process.arch,
  nodeVersion: process.version,
}));

// ─── Janela principal ────────────────────────────────────────────────────────
let mainWindow = null;

async function createWindow() {
  const port = await startServer();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Maikon Jurídico Pro',
    icon: path.join(__dirname, '..', 'public', 'icon-512.png'),
    backgroundColor: '#0d1117',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.cjs'),
      webSecurity: true,
    },
    show: false,
  });

  mainWindow.maximize();
  mainWindow.show();

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on('closed', () => {
    sessions.forEach((proc) => { try { proc.kill(); } catch {} });
    sessions.clear();
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});
