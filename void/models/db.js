const mongoose = require("mongoose");

const mongoURI = process.env.MONGODB_URI || "mongodb://localhost:27017/slotArt_CalloftheLamb";

// 更新 mongoose 連線方式（移除舊的選項）
mongoose.connect(mongoURI)
    .then(() => console.log("✅ MongoDB 連線成功！"))
    .catch(err => console.error("❌ MongoDB 連線失敗:", err));

module.exports = mongoose;
