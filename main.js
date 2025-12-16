const { app, BrowserWindow, ipcMain, shell } = require('electron'); 
const path = require('path');

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      // For this project, we must enable nodeIntegration and disable contextIsolation 
      // to allow renderer.js to access Node.js modules like 'fs' and 'path'.
      nodeIntegration: true, 
      contextIsolation: false,     
    }
  });

  mainWindow.loadFile('index.html');
  
  // 🚨 CRITICAL: Uncommented for debugging your renderer.js file processing errors
  mainWindow.webContents.openDevTools(); 
}

// 1. App Initialization and IPC Setup
app.whenReady().then(() => {
    createWindow();

    // IPC Handler for opening a file path using the OS's default application
    // This allows the renderer process to safely interact with the file system outside its sandbox.
    ipcMain.handle('open-file', async (event, filePath) => {
        try {
            await shell.openPath(filePath);
            return { success: true, message: `Opened file: ${path.basename(filePath)}` };
        } catch (error) {
            return { success: false, message: `Could not open file: ${error.message}` };
        }
    });

    // IPC Handler for exiting the app
    ipcMain.on('exit-app', () => {
        app.quit();
    });
});

// 2. Standard Electron Quit/Activate Events
app.on('window-all-closed', () => {
  // Quit the application unless it's macOS (darwin)
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // Re-create the window when the app icon is clicked and no windows are open (macOS standard)
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});