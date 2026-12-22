const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("path");

const DEFAULT_LIVE_URL = "https://survivor-the-game.online/";
const TARGET_URL = String(process.env.SURVIVOR_APP_URL || DEFAULT_LIVE_URL).trim() || DEFAULT_LIVE_URL;
const ALLOWED_HOSTS = new Set([
  "survivor-the-game.online",
  "www.survivor-the-game.online",
  "developing.survivor-the-game.online",
  "survivor-developing.onrender.com"
]);

function isInternalGameUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const target = new URL(TARGET_URL);
    return parsed.hostname === target.hostname || ALLOWED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function createOfflineHtml(targetUrl, reason) {
  const safeReason = String(reason || "Could not reach the Survivor servers.").replace(/[<>&"]/g, "");
  const safeUrl = String(targetUrl).replace(/[<>&"]/g, "");
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Survivor — Reconnecting</title>
<style>
  body{margin:0;height:100vh;display:grid;place-items:center;background:#0b1114;color:#e6f6ff;font-family:'Courier New',monospace;text-align:center}
  .card{max-width:440px;padding:28px;border:2px solid #355866;border-radius:10px;background:#121b22;box-shadow:0 12px 32px rgba(0,0,0,.5)}
  h1{margin:0 0 10px;color:#ff4444;letter-spacing:4px}
  p{color:#b6d2de;font-size:13px;line-height:1.5}
  button{margin-top:14px;padding:10px 22px;border:1px solid #7fffd4;border-radius:6px;background:#1a555b;color:#fff;font:bold 13px monospace;cursor:pointer}
  button:hover{filter:brightness(1.15)}
</style>
</head>
<body>
  <div class="card">
    <h1>SURVIVOR</h1>
    <p>${safeReason}</p>
    <p style="font-size:11px;color:#7fa3b2">Server: ${safeUrl}</p>
    <button onclick="location.href='${safeUrl}'">RETRY CONNECTION</button>
  </div>
</body>
</html>`)}`;
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "Survivor",
    backgroundColor: "#0b1114",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  Menu.setApplicationMenu(null);

  // Open external URLs (such as Stripe Checkout or GitHub) in the user's system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternalGameUrl(url)) {
      return { action: "allow" };
    }
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isInternalGameUrl(url) && !url.startsWith("data:")) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    if (errorCode === -3 || String(validatedURL || "").startsWith("data:")) return;
    mainWindow.loadURL(createOfflineHtml(TARGET_URL, `Connection error (${errorDescription || errorCode}). Check your internet or wait a few seconds for the live server to wake up.`));
  });

  // Always clear HTTP cache (keeps login cookies/localStorage) so the app auto-updates to latest main on every launch
  mainWindow.webContents.session.clearCache().catch(() => {}).finally(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL(TARGET_URL);
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
