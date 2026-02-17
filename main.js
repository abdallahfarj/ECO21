const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let serverProcess;
const PORT = 3000;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'Airport Maintenance System - نظام صيانة المطار',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#667eea',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    autoHideMenuBar: true,
    show: false
  });

  // إخفاء القائمة
  Menu.setApplicationMenu(null);

  // تشغيل السيرفر
  startServer();

  // الانتظار حتى يبدأ السيرفر
  setTimeout(() => {
    mainWindow.loadURL(`http://localhost:${PORT}`);
  }, 3000);

  // إظهار النافذة عند الجاهزية
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    console.log('✅ Application window ready');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // معالجة الأخطاء
  mainWindow.webContents.on('did-fail-load', () => {
    console.error('❌ Failed to load application');
    setTimeout(() => {
      mainWindow.loadURL(`http://localhost:${PORT}`);
    }, 2000);
  });
}

function startServer() {
  console.log('🚀 Starting Express server...');
  
  serverProcess = spawn('node', ['server.js'], {
    cwd: __dirname,
    stdio: 'inherit'
  });

  serverProcess.on('error', (err) => {
    console.error('❌ Server error:', err);
  });

  serverProcess.on('exit', (code) => {
    console.log(`Server exited with code ${code}`);
  });
}

function stopServer() {
  if (serverProcess) {
    console.log('🛑 Stopping server...');
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
}

app.on('ready', () => {
  createWindow();
  console.log('✅ Application started');
});

app.on('window-all-closed', () => {
  stopServer();
  app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

app.on('before-quit', () => {
  stopServer();
});

// معالجة الأخطاء غير المتوقعة
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
});
