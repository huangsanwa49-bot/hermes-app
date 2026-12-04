// Hermes assistants desktop — Electron main process (ESM).
// Creates the window and hosts the remote (gated) password sign-in over IPC.
import { app, BrowserWindow, ipcMain, shell } from "electron";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV_SERVER = process.env.HERMES_DESKTOP_DEV_SERVER; // http://127.0.0.1:5173

/**
 * Native RFC 8252 password sign-in against a gated dashboard (bundled `basic`
 * provider): authorize → PKCE cookie → password-login → code → native/token.
 * Runs here (Node/undici) because the renderer's fetch can't do `redirect:
 * "manual"` / `getSetCookie()`.
 */
async function passwordLogin({ baseUrl, username, password, provider = "basic" }) {
  const base = baseUrl.replace(/\/+$/, "");
  const redirectUri = "http://127.0.0.1:8080/callback";

  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

  const authUrl = `${base}/auth/native/authorize?code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256&redirect_uri=${encodeURIComponent(redirectUri)}&provider=${encodeURIComponent(provider)}`;
  const authResp = await fetch(authUrl, { redirect: "manual" });
  const cookie = (authResp.headers.getSetCookie?.() ?? [])
    .map((s) => s.split(";")[0])
    .find((s) => s.startsWith("hermes_session_pkce="));
  if (!cookie) throw new Error("no PKCE cookie from authorize");

  const loginResp = await fetch(`${base}/auth/password-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Cookie": cookie },
    body: JSON.stringify({ provider, username, password }),
  });
  if (!loginResp.ok) throw new Error(`password-login failed: ${loginResp.status}`);
  const next = (await loginResp.json()).next ?? "";
  const code = new URL(next).searchParams.get("code");
  if (!code) throw new Error("no authorization code in password-login response");

  const tokenResp = await fetch(`${base}/auth/native/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, code_verifier: verifier }),
  });
  if (!tokenResp.ok) throw new Error(`native/token failed: ${tokenResp.status}`);
  return tokenResp.json();
}

ipcMain.handle("auth:password-login", async (_event, opts) => passwordLogin(opts));

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "Hermes Assistants",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  if (DEV_SERVER) {
    win.loadURL(DEV_SERVER);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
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
