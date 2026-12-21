// 檔案路徑：engine/mathEngine.js
const { getRandomInt } = require("./rng");
const { weightChart, giantChart, lucky ,multipliers } = require("../config/weightTable");
const { payTable, checkLine, lineScale } = require("../config/payTable");
const { featureConfig } = require("../config/featureConfig");
const { round2 } = require("../utils/money");

// ⭐️ 新增：抽出金幣上的隨機倍率 (1倍 ~ 100倍)
function getRandomCoinMultiplier() {
    return multipliers[getRandomInt(0, multipliers.length)];
}

// ⭐️ 抽一顆金幣：有機率是 JP 金幣 (Collect_MINI / Collect_MAJOR / Collect_MEGA)，否則是數字金幣 (Collect_5)
function getRandomCoin() {
    if (getRandomInt(0, 100) < featureConfig.JP_COIN_CHANCE) {
        const weights = featureConfig.JP_WEIGHTS;
        const total = Object.values(weights).reduce((a, b) => a + b, 0);
        let roll = getRandomInt(0, total);
        for (const type in weights) {
            if (roll < weights[type]) return `Collect_${type}`;
            roll -= weights[type];
        }
    }
    return `Collect_${getRandomCoinMultiplier()}`;
}

/** 金幣的倍率：數字金幣直接是數字，JP 金幣查 JP_TABLE */
function getCoinMultiplier(symbol) {
    const key = symbol.split("_")[1];
    if (featureConfig.JP_TABLE[key] !== undefined) return featureConfig.JP_TABLE[key];
    return parseFloat(key) || 0;   // FG 巨型金幣拆成 9 顆後可能是小數，不能用 parseInt
}

/**
 * FG 巨型金幣 (中間 3x3 每格都是 Collect_{m*9}) 要進 HS 時，拆成 9 顆小金幣，每顆數字 / 9
 * 這樣 9 顆加總剛好等於原本那顆大金幣
 */
function splitGiantCoins(grid) {
    const out = grid.map(row => [...row]);
    for (let r = 0; r < 3; r++) {
        for (let c = 1; c <= 3; c++) {
            const s = out[r][c];
            if (!s || !s.startsWith("Collect_")) continue;
            const key = s.split("_")[1];
            if (featureConfig.JP_TABLE[key] !== undefined) continue; // JP 金幣不拆
            out[r][c] = `Collect_${round2(parseFloat(key) / 9)}`;
        }
    }
    return out;
}

async function generateGrid(gameMode, spinLeft, currentGrid) {
    //! BaseGame模式
    if (gameMode == "BG") {
        let grid = [[" ", " ", " ", " ", " "], [" ", " ", " ", " ", " "], [" ", " ", " ", " ", " "]];
        for (let c = 0; c < 5; c++) {
            let hasScatter = false; 
            for (let r = 0; r < 3; r++) {
                let symbol = weightChart[getRandomInt(0, weightChart.length)];
                
                while (symbol === "Scatter" && hasScatter === true) {
                    symbol = weightChart[getRandomInt(0, weightChart.length)];
                }
                if (symbol === "Scatter") hasScatter = true;
                
                // ⭐️ 如果抽到金幣，賦予它一個隨機倍數！
                if (symbol === "Collect") {
                    symbol = getRandomCoin();
                }
                grid[r][c] = symbol;
            }
        }
        return grid; 
    }

    //! FG模式
    if (gameMode == "FG") {
        if (spinLeft == 0) return "NoMoreSpinsLeft"; 
        
        let grid = [[" ", " ", " ", " ", " "], [" ", " ", " ", " ", " "], [" ", " ", " ", " ", " "]];
        // 巨型輪用獨立權重表 (巨型 Scatter / Collect 壓低)
        let giantSymbol = giantChart[getRandomInt(0, giantChart.length)];
        
        // ⭐️ 巨型圖標如果是金幣，也要給它倍數 (這樣中間 9 格金額會一樣，非常壯觀！)
        if (giantSymbol === "Collect") {
            giantSymbol = `Collect_${getRandomCoinMultiplier()*9}`;
        }

        for (let c = 0; c < 5; c++) {
            let hasScatter = false; 
            for (let r = 0; r < 3; r++) {
                if (c >= 1 && c <= 3) {
                    grid[r][c] = giantSymbol;
                } else {
                    let symbol = weightChart[getRandomInt(0, weightChart.length)];
                    while (symbol === "Scatter" && hasScatter === true) {
                        symbol = weightChart[getRandomInt(0, weightChart.length)];
                    }
                    if (symbol === "Scatter") hasScatter = true;
                    
                    // ⭐️ 兩側抽到金幣一樣給予倍數
                    if (symbol === "Collect") {
                        symbol = getRandomCoin();
                    }
                    grid[r][c] = symbol;
                }
            }
        }
        return grid;
    }

    //! HS模式
    if (gameMode == "HS") { 
        let grid = currentGrid.map(row => [...row]); // 深拷貝
        for(let r = 0; r < 3; r++){
            for(let c = 0 ; c < 5 ; c++){
                // 如果這格不是金幣，就洗成空格
                if (!grid[r][c].startsWith("Collect")) {
                    grid[r][c] = " "; 
                    
                    // 抽機率掉落新金幣
                    if (getRandomInt(0, 100) < lucky) { 
                        grid[r][c] = getRandomCoin();
                    }
                }
            }
        }
        return grid;
    }
}

async function calculateWin(grid, currentBet, gameMode = "BG") {
    // BG / FG 各自的連線賠付倍率 (數值調整用，見 config/payTable.js)
    const scale = lineScale[gameMode] !== undefined ? lineScale[gameMode] : 1;
    let totalWin = 0;
    let winningLines = [];
    
    checkLine.forEach((linePattern, index) => {
        let firstSymbol = grid[linePattern[0]][0];
        let targetSymbol = firstSymbol;
        let matchCount = 1;

        for (let col = 1; col < 5; col++) {
            let currentSymbol = grid[linePattern[col]][col];

            if (targetSymbol === "Wild" && currentSymbol !== "Wild" && currentSymbol !== "Scatter") {
                targetSymbol = currentSymbol;
            }

            if (currentSymbol === targetSymbol || (currentSymbol === "Wild" && targetSymbol !== "Scatter")) {
                matchCount++;
            } else {
                break;
            }
        }

        if (payTable[targetSymbol] && matchCount >= 3) {
            let multiplier = payTable[targetSymbol][matchCount - 3]; 
            
            if (multiplier > 0) {
                let winAmount = round2(multiplier * scale * currentBet);
                totalWin = round2(totalWin + winAmount);
                
                winningLines.push({
                    lineId: index + 1,        
                    symbol: targetSymbol,     
                    count: matchCount,        
                    winAmount: winAmount,     
                    pattern: linePattern      
                });
            }
        }
    });

    totalWin = round2(totalWin);

    if (totalWin > 0) {
        console.log(`🎉 贏錢啦！總贏分: ${totalWin}`);
    }

    
    return { totalWin, winningLines };
}

async function checkTrigger(gameMode, grid) {
    if (gameMode === "HS") {
        return null;
    }

    let collectCount = 0;
    let scatterCount = 0;

    // ⭐️ 使用雙層迴圈手動計算，取代 grid.flat(2)
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            const symbol = grid[r][c];
            if (!symbol) continue;

            if (symbol.startsWith("Collect")) {
                collectCount++;
            } else if (symbol === "Scatter") {
                scatterCount++;
            }
        }
    }

    // 1. 檢查 HS
    if (collectCount >= featureConfig.HS_TRIGGER_COLLECT) {
        console.log(`[觸發] 盤面有 ${collectCount} 個 Collect，進入 Hold & Spin！`);
        return "HS"; 
    }

    // 2. 檢查 FG
    if (scatterCount >= featureConfig.FG_TRIGGER_SCATTER) {
        if (gameMode === "BG") {
            console.log(`[觸發] 抽中 ${scatterCount} 個 Scatter，進入 Free Game！`);
            return "FG"; 
        } 
        else if (gameMode === "FG") {
            console.log(`[觸發] 抽中 ${scatterCount} 個 Scatter，觸發 Retrigger！`);
            return "Retrigger"; 
        }
    }

    return null; 
}

// ⭐️ HS 專屬的結算引擎：將盤面上所有金幣加總 (JP 金幣用 JP 倍率)，滿盤再加贈 JP
// 回傳 { totalWin, jpWins: [{ type, amount, fullGrid? }] }
function calculateHSWin(grid, currentBet) {
    let hsTotalWin = 0;
    const jpWins = [];
    let coinCount = 0;

    // 將 2D 陣列攤平，方便一次跑完所有格子
    grid.flat(2).forEach(symbol => {
        // 確保這格有東西，而且字串是以 "Collect_" 開頭
        if (symbol && symbol.startsWith("Collect_")) {
            
            // symbol 的長相會是 "Collect_5", "Collect_50" 等等
            // 使用 split("_") 會把它切成陣列 ["Collect", "50"]
            // 取 index [1] 就能拿到後面的數字字串 "50"，再用 parseInt 轉成整數
            let multiplier = getCoinMultiplier(symbol);
            coinCount++;

            // 贏分 = 金幣上的倍數 * 玩家的總押注
            const amount = round2(multiplier * currentBet);
            hsTotalWin = round2(hsTotalWin + amount);

            const type = symbol.split("_")[1];
            if (featureConfig.JP_TABLE[type] !== undefined) jpWins.push({ type, amount });
        }
    });

    // 滿盤加贈 JP
    const fullJP = featureConfig.HS_FULL_GRID_JP;
    if (fullJP && coinCount >= featureConfig.HS_GRID_SIZE) {
        const amount = round2(featureConfig.JP_TABLE[fullJP] * currentBet);
        hsTotalWin = round2(hsTotalWin + amount);
        jpWins.push({ type: fullJP, amount, fullGrid: true });
    }

    console.log(`[HS 結算] 畫面金幣加總完畢，贏得: ${hsTotalWin}`, jpWins.length ? jpWins : "");
    
    // 解決 JavaScript 的浮點數誤差問題 (例如 0.1 + 0.2 = 0.30000000000000004)
    return { totalWin: round2(hsTotalWin), jpWins };
}

// 記得要把新函數匯出！
/**
 * Buy Feature：產生「保證觸發」的 BG 盤面
 * - FG：隨機 3 輪各放 1 顆 Scatter，並把 Collect 壓到觸發門檻以下 (避免變成 HS)
 * - HS：隨機 6 格放金幣 (可能是 JP 金幣)
 */
async function generateBuyGrid(type) {
    const grid = await generateGrid("BG");
    const normals = weightChart.filter(s => s !== "Scatter" && s !== "Collect");
    const randomNormal = () => normals[getRandomInt(0, normals.length)];
    const shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = getRandomInt(0, i + 1);
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };

    if (type === "FG") {
        // 先清掉所有 Scatter，再挑 3 輪各放一顆 (維持一輪最多一顆的規則)
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if (grid[r][c] === "Scatter") grid[r][c] = randomNormal();
        const reels = shuffle([0, 1, 2, 3, 4]).slice(0, featureConfig.FG_TRIGGER_SCATTER);
        for (const c of reels) grid[getRandomInt(0, 3)][c] = "Scatter";
        // Collect 不能多到觸發 HS
        const coins = [];
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if (grid[r][c].startsWith("Collect")) coins.push([r, c]);
        shuffle(coins).slice(featureConfig.HS_TRIGGER_COLLECT - 1).forEach(([r, c]) => grid[r][c] = randomNormal());
    } else if (type === "HS") {
        const cells = [];
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) cells.push([r, c]);
        const already = cells.filter(([r, c]) => grid[r][c].startsWith("Collect")).length;
        const need = Math.max(0, featureConfig.HS_TRIGGER_COLLECT - already);
        shuffle(cells.filter(([r, c]) => !grid[r][c].startsWith("Collect"))).slice(0, need)
            .forEach(([r, c]) => grid[r][c] = getRandomCoin());
    }
    return grid;
}

module.exports = { generateGrid, calculateWin, checkTrigger, calculateHSWin, splitGiantCoins, generateBuyGrid };