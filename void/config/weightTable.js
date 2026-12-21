// ⭐️ 測試開關：true = H&S 測試用權重 (FG 很少進、HS 常進)；測完改回 false 即恢復正式權重
const TEST_HS = false;

// ==========================================
// 數值設定 (用 tools/rtp_sim.js 驗證，目前目標：RTP 102%、FG 約 1/150 轉、HS 約 1/300 轉)
// ==========================================

// BG 與 FG 兩側輪的 Symbol 權重
//   Scatter 6 / 總權重 192 → 每輪出現 Scatter ≈ 9.2% → 5 輪中 >= 3 輪 ≈ 1/150
//   Collect 21 / 192 ≈ 10.9% 每格 → 15 格中 >= 6 顆 ≈ 1/300
const weightTable = {
    "Scatter" : TEST_HS ? 4 : 6,
    "Collect" : TEST_HS ? 45 : 21,
    "Wild" : 8,
    "M1" : 10,
    "M2" : 12,
    "M3" : 14,
    "M4" : 16,
    "A" : 20,
    "K" : 25,
    "Q" : 30,
    "J" : 30
}

// FG 巨型輪 (中間 3x3 同一顆) 的權重：獨立一張表
//   巨型 Scatter = 9 顆 → 一定 Retrigger；巨型 Collect = 9 顆金幣 → 一定進 HS，所以這兩個要壓低
const giantWeightTable = {
    "Scatter" : 4,
    "Collect" : 3,
    "Wild" : 3,
    "M1" : 5,
    "M2" : 7,
    "M3" : 9,
    "M4" : 11,
    "A" : 16,
    "K" : 18,
    "Q" : 20,
    "J" : 20
}

// HS 每次重轉，每個空格掉落新金幣的機率 (%)
const lucky = 6;

// 金幣上的倍數 (倍數: 權重)
const coinMultiplierWeights = { 1: 30, 2: 25, 3: 16, 5: 12, 8: 8, 10: 5, 15: 3, 25: 1 };

//這邊要把權重表展開成chart
function expand(table) {
    const chart = [];
    for (const symbol in table) {
        for (let j = 0; j < table[symbol]; j++) chart.push(symbol);
    }
    return chart;
}
const weightChart = expand(weightTable);
const giantChart = expand(giantWeightTable);
const multipliers = expand(coinMultiplierWeights).map(Number);

module.exports = {weightChart , giantChart, lucky ,multipliers};
