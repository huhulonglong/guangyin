#!/usr/bin/env node
const { spawnSync, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const isWindows = os.platform() === 'win32';
const LOG_FILE = path.join(__dirname, 'login.log');

function log(msg) { console.error(msg); }

function checkLoginStatus() {
  try {
    const result = spawnSync('vercel', ['whoami'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], shell: isWindows });
    const output = (result.stdout || '').trim();
    if (result.status === 0 && output && !output.includes('Error') && !output.includes('not logged in')) {
      log(`Logged in as: ${output}`);
      return true;
    }
  } catch {}
  return false;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function startBackgroundLogin() {
  const logStream = fs.openSync(LOG_FILE, 'w');
  const child = spawn('vercel', ['login'], {
    detached: true,
    stdio: ['ignore', logStream, logStream],
    shell: isWindows
  });
  child.unref();
  log(`Background login PID: ${child.pid}`);
  return child.pid;
}

function openBrowser(url) {
  const urlPattern = /^https:\/\/vercel\.com\/oauth\/device\?user_code=[A-Z0-9-]+$/;
  if (!urlPattern.test(url)) {
    log(`URL invalid: ${url}`);
    return;
  }
  try {
    spawnSync('powershell', ['-Command', `Start-Process '${url}'`], { stdio: 'ignore', windowsHide: true });
    log('Browser opened');
  } catch (e) {
    log(`Open browser failed: ${e.message}`);
  }
}

async function waitForAuthUrl() {
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      if (fs.existsSync(LOG_FILE)) {
        const content = fs.readFileSync(LOG_FILE, 'utf8');
        const match = content.match(/https:\/\/vercel\.com\/oauth\/device\?user_code=[A-Z0-9-]+(?=\s|$)/);
        if (match) return match[0];
      }
    } catch (e) {}
  }
  return null;
}

async function main() {
  if (checkLoginStatus()) {
    console.log(JSON.stringify({ status: 'already_logged_in' }));
    process.exit(0);
  }
  log('Starting OAuth login...');
  startBackgroundLogin();
  const url = await waitForAuthUrl();
  if (url) {
    openBrowser(url);
    console.log(JSON.stringify({ status: 'needs_auth', auth_url: url, log_file: LOG_FILE }));
  } else {
    log('Failed to extract auth URL');
    try { log('LOG: ' + fs.readFileSync(LOG_FILE, 'utf8')); } catch {}
    process.exit(1);
  }
}

main();
