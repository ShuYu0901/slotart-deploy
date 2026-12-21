const mongoose = require("mongoose");
const { Schema } = mongoose;

// ==========================================
// 1. PlayerSchema
// ==========================================
const PlayerSchema = new Schema({
    "token": { type: String, required: true, unique: true }, // 玩家連線識別碼 (對應 Socket ID)
    "data":{
        "balance": { type: Number, required: true, default: 1000.00 },
        "currentBet": { type: Number, default: 10.00 },
    },
    "unfinishedFeature": { // 用來存放未完成的特殊事件 (例如免費遊戲中途斷線)
        "mode": { type: String, default: null },
        "spinsLeft": { type: Number, default: null },
        "currentGrid": { type: Array, default: null },
        "currentWin": { type: Number, default: null },
        "currentBet": { type: Number, default: null },          // Feature 鎖定的下注
        "retriggerCount": { type: Number, default: 0 },         // FG 中已 Retrigger 次數
        "resumeState": { type: Schema.Types.Mixed, default: null } // HS 結束後要退回的狀態
    }
});


// ==========================================
// 2. GameHistory Schema (對應圖片 game_histories 資料夾)
// 用途：遊戲流水帳
//** MVP 階段先暫時不做
// ==========================================
const GameHistorySchema = new Schema({

});

// 建立索引 (效能優化)
// 複合索引：查「某玩家」在「時間倒序」的紀錄 (最常用的查詢)
GameHistorySchema.index({ user_id: 1, timestamp: -1 });

// ==========================================
// 匯出模型
// ==========================================
const Player = mongoose.model("Player", PlayerSchema);
const GameHistory = mongoose.model("GameHistory", GameHistorySchema);

// module.exports = { User, Wallet, GameHistory };

module.exports = { Player, GameHistory };