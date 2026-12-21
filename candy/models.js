const mongoose = require("mongoose");
const { Schema } = mongoose;

// ==========================================
// 1. Player Schema (對應原本 server.js 的邏輯)
// 用途：同時儲存玩家身分與餘額
// ==========================================
const PlayerSchema = new Schema({
    player_id: { 
        type: String, 
        required: true, 
        unique: true,
        index: true 
    },
    balance: { 
        type: Number, 
        default: 0 
    },
    creatTime: { 
        type: Date, 
        default: Date.now 
    }
});

// ==========================================
// 2. GameHistory Schema (對應原本 server.js 的欄位命名)
// 用途：遊戲流水帳
// ==========================================
const GameHistorySchema = new Schema({
    game_id: { type: String }, 
    player_id: { 
        type: String, 
        required: true,
        index: true 
    },
    bet_amount: { type: Number, required: true },
    
    // 普通遊戲 (Main Game) 贏分
    MG_totalWinamount: { type: Number, default: 0 },
    
    // 免費遊戲 (Free Game) 贏分
    FG_totalWinAmount: { type: Number, default: 0 },

    // 變動前後餘額
    balance_before: { type: Number },
    balance_after: { type: Number },

    // 遊戲盤面細節 
    MGgrid: { type: Schema.Types.Mixed },
    FGgrids: { type: Schema.Types.Mixed },

    isFreeGame: { type: Boolean, default: false },

    timestamp: { type: Date, default: Date.now, index: true }
});

// 建立索引 (效能優化)
GameHistorySchema.index({ player_id: 1, timestamp: -1 });

// ==========================================
// 匯出模型
// ==========================================
const Player = mongoose.model("Player", PlayerSchema);
const GameHistory = mongoose.model("GameHistory", GameHistorySchema);

module.exports = { Player, GameHistory };