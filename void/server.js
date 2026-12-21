const express = require('express');
const cors = require("cors");
const http = require('http');
const {Server} = require('socket.io');
const { initGameSocket } = require('./sockets/gameSocket');
const path = require('path');
const app = express();

//* 遊戲前端（同網域，socket.io 客戶端由 /socket.io/socket.io.js 提供）
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('OK'));
const server = http.createServer(app);
const mongoose = require('./models/db');

//* 等待資料庫連線
const waitForDB = () => {
    return new Promise((resolve) => {
        if (mongoose.connection.readyState === 1) {
            resolve();
        } else {
            mongoose.connection.once('connected', resolve);
        }
    });
};

//* 建立 Socket.io 伺服器
const io = new Server(server, {
    // 開啟向下相容模式！允許舊版 (EIO=3) 的前端連線
    allowEIO3: true, 
    
    cors: {
        // origin 設為 true，Socket.io 會自動把前端的網址反射回去，完美解決 CORS 萬用字元問題
        origin: true, 
        methods: ["GET", "POST"],
        credentials: true // 允許攜帶憑證
    }
});
initGameSocket(io);

//* 啟動伺服器
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`伺服器已啟動！正在監聽 Port: ${PORT}`);
});

