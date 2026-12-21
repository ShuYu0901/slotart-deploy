// 特殊玩法次數設定 (企劃可調整)
const featureConfig = {
    FG_TRIGGER_SCATTER: 3,   // 幾顆 Scatter 觸發 FG / Retrigger
    FG_INITIAL_SPINS: 10,    // 進入 FG 給予的次數
    FG_RETRIGGER_SPINS: 5,   // FG 中 Retrigger 追加的次數
    FG_MAX_RETRIGGER: 0,     // Retrigger 上限次數 (0 = 不限)

    HS_TRIGGER_COLLECT: 6,   // 幾顆 Collect 觸發 Hold & Spin
    HS_RESPINS: 3,           // HS 次數 (有新金幣掉落時重置回這個數字)
    HS_GRID_SIZE: 15,        // 盤面全滿的格數

    // ---------- Jackpot (固定倍率 JP：金額 = 倍率 x 下注) ----------
    JP_TABLE: { MINI: 30, MAJOR: 100, MEGA: 1000 },   // JP 倍率
    JP_COIN_CHANCE: 2,                                 // 每顆金幣變成 JP 金幣的機率 (%)
    JP_WEIGHTS: { MINI: 80, MAJOR: 18, MEGA: 2 },      // 變成哪一種 JP 的權重
    HS_FULL_GRID_JP: "MEGA",                           // HS 滿盤額外加贈的 JP (null = 不加贈)

    // ---------- Buy Feature (價格 = 倍數 x 下注) ----------
    BUY_FEATURE_COST: { FG: 48, HS: 47 },   // 依 tools 模擬：FG 平均價值 49.2x、HS 48.2x → 購買回報約 102.5%
};

module.exports = { featureConfig };
