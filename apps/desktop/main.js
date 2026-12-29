const { app, BrowserWindow, shell } = require("electron");
const { URL } = require("node:url");

const serverUrl = process.env.BOUTIKA_SERVER_URL || "https://dtech-boutika.vercel.app";
const allowedOrigin = new URL(serverUrl).origin;

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 360,
    minHeight: 640,
    autoHideMenuBar: true,
    backgroundColor: "#00443d",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (new URL(url).origin !== allowedOrigin) shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== allowedOrigin) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });
  window.loadURL(serverUrl);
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
