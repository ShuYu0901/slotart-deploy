// 檔案路徑：sockets/gameSocket.js
const { verifyToken } = require('../models/authService');
const { Player, GameHistory } = require("../models/db_models");
const { generateGrid, calculateWin, checkTrigger, calculateHSWin, splitGiantCoins, generateBuyGrid } = require("../engine/mathEngine");
const {betChoices, payTable, checkLine, lineScale} = require("../config/payTable")
const { featureConfig } = require("../config/featureConfig");
const { round2 } = require("../utils/money");

// 說明頁顯示「實際生效」的賠率 (payTable x BG 連線倍率)
const effectivePayTable = Object.fromEntries(Object.entries(payTable).map(([k, v]) => [k, v.map(x => round2(x * lineScale.BG))]));

function initGameSocket(io) {
    
    io.on('connection', async (socket) => {
        let player = null;

        //* 驗證token
        let socketId = verifyToken(socket.id);
        if (!socketId) {
            console.log(`❌ 驗證失敗，拒絕連線 Socket ID: ${socket.id}`);
            socket.disconnect();
            return;
        } else {
            console.log(`✅ 連線成功，玩家 Socket ID: ${socketId}`);
        }
        
        //* C2S_Init 初始化
        socket.on('C2S_Init', async (data) => {
            const playerToken = data.token || socketId;
            player = await Player.findOne({ "token": playerToken }).lean();

            if (!player) {
                player = await Player.create({
                    "token": playerToken,
                    "data": {
                        "balance": 1000.00,
                        "currentBet": betChoices[9]
                    },
                    "unfinishedFeature": {
                        "mode": "BG",
                        "spinsLeft": 0,
                        "currentGrid": [],
                        "currentWin": 0,
                        "resumeState": null // ⭐️ 用來記錄被中斷的 FG 狀態
                    }
                });
                console.log(`✅ 新玩家資料建立成功，玩家 ID: ${data.token}`);
            } else {
                console.log(`✅ 玩家資料載入成功，玩家 ID: ${data.token}`);
            }

            socket.emit('S2C_InitResult', {
                "success": true,
                "data": {
                    "balance": player.data.balance,
                    "currentBet": player.data.currentBet
                },
                "unfinishedFeature": player.unfinishedFeature,
                "betChoices": betChoices,
                "jackpots": featureConfig.JP_TABLE,  // JP 倍率，前端用 倍率 x 下注 顯示 JP 面板
                // 說明頁 / Buy Feature 用的遊戲資訊
                "gameInfo": {
                    "payTable": effectivePayTable,
                    "fgLineScale": round2(lineScale.FG / lineScale.BG),   // FG 連線贏分 = 賠率表 x 這個比例
                    "lines": checkLine,
                    "fgTriggerScatter": featureConfig.FG_TRIGGER_SCATTER,
                    "fgSpins": featureConfig.FG_INITIAL_SPINS,
                    "fgRetriggerSpins": featureConfig.FG_RETRIGGER_SPINS,
                    "hsTriggerCollect": featureConfig.HS_TRIGGER_COLLECT,
                    "hsRespins": featureConfig.HS_RESPINS,
                    "hsFullGridJP": featureConfig.HS_FULL_GRID_JP,
                    "buyCost": featureConfig.BUY_FEATURE_COST
                }
            });
        });

        //* C2S_Spin / C2S_BuyFeature 共用同一套流程
        socket.on('C2S_Spin', (data) => handleSpin(data, null));
        //* C2S_BuyFeature { type: "FG" | "HS", betAmount }
        socket.on('C2S_BuyFeature', (data) => handleSpin(data, data && data.type));

        async function handleSpin(data, buyType) {

            let gameMode = player.unfinishedFeature.mode || "BG";
            let buyCost = 0;
            let isFeature = (gameMode === "FG" || gameMode === "HS");
            let currentBet = Number(data.betAmount);
            console.log("下注金額:",currentBet)

            if (isFeature && buyType) {
                return socket.emit('S2C_SpinResult', { success: false, message: "Feature 進行中不能購買" });
            }
            if (isFeature) {
                // ⭐️ Feature 中鎖定下注：一律使用觸發當下的下注，忽略前端傳來的值
                currentBet = player.unfinishedFeature.currentBet || player.data.currentBet;
                if (player.unfinishedFeature.spinsLeft <= 0) return socket.emit('S2C_SpinResult', { success: false, message: "次數已盡" });
                player.unfinishedFeature.spinsLeft -= 1;
            } else if (buyType) {
                // ⭐️ Buy Feature：只能在 BG 買，扣「倍數 x 下注」，盤面保證觸發
                const costMul = featureConfig.BUY_FEATURE_COST[buyType];
                if (!costMul) return socket.emit('S2C_SpinResult', { success: false, message: "Invalid Feature Type" });
                if (!betChoices.includes(currentBet)) return socket.emit('S2C_SpinResult', { success: false, message: "Invalid Bet Amount" });
                buyCost = round2(currentBet * costMul);
                if (player.data.balance < buyCost) return socket.emit('S2C_SpinResult', { success: false, message: "餘額不足" });
                player.data.balance = round2(player.data.balance - buyCost);
                player.unfinishedFeature.currentWin = 0;
                console.log(`[Buy] 購買 ${buyType}，下注 ${currentBet}，花費 ${buyCost}`);
            } else {
                if (!betChoices.includes(currentBet)) { //驗證下注是否合法
                    console.error(`⚠️ 非法下注警告！玩家 ID: ${player.token}, 嘗試下注: ${currentBet}`);
                    return socket.emit('S2C_SpinResult', {
                        success: false,
                        message: "Invalid Bet Amount"
                    });
                }
                if (player.data.balance < currentBet) return socket.emit('S2C_SpinResult', { success: false, message: "餘額不足" });
                player.data.balance = round2(player.data.balance - currentBet);
                player.unfinishedFeature.currentWin = 0; // BG 每轉重新計算，避免一路累積到 Feature 總贏分
            }

            // 1. 生成盤面
            const grid = buyType
                ? await generateBuyGrid(buyType)
                : await generateGrid(gameMode, player.unfinishedFeature.spinsLeft, player.unfinishedFeature.currentGrid);

            let totalWin = 0;
            let winningLines = [];
            let addedSpins = 0;
            let jpWins = [];

            // ⭐️ 2. HS 專屬邏輯 (次數重置 & 滿盤判定 & 贏分結算)
            if (gameMode === "HS") {
                // 算一下舊盤面和新盤面各有幾個金幣
                let oldCoinCount = player.unfinishedFeature.currentGrid.flat(2).filter(s => s && s.startsWith("Collect")).length;
                let newCoinCount = grid.flat(2).filter(s => s && s.startsWith("Collect")).length;

                // 如果有新金幣掉落，次數重置
                if (newCoinCount > oldCoinCount) {
                    player.unfinishedFeature.spinsLeft = featureConfig.HS_RESPINS;
                    console.log(`[HS] 掉落新金幣！目前共 ${newCoinCount} 顆，次數重置為 ${featureConfig.HS_RESPINS}`);
                }

                // 業界進階防呆：如果盤面全滿了，強制結束 HS (通常還會給個 Grand 巨獎)
                if (newCoinCount >= featureConfig.HS_GRID_SIZE) {
                    player.unfinishedFeature.spinsLeft = 0;
                    console.log(`[HS] 盤面全滿！提前結束！`);
                }

                // HS 只有在「次數歸零」的最後一把，才會把所有金幣加總起來給錢
                if (player.unfinishedFeature.spinsLeft === 0) {
                    const hsResult = calculateHSWin(grid, currentBet);
                    totalWin = hsResult.totalWin;
                    jpWins = hsResult.jpWins;
                    console.log(`[HS] 結算完畢！金幣總贏分: ${totalWin}`);
                }
            }
            // 一般 BG / FG 算錢邏輯
            else {
                const calcResult = await calculateWin(grid, currentBet, gameMode);
                totalWin = calcResult.totalWin;
                winningLines = calcResult.winningLines;
            }

            // 3. 檢查觸發
            let triggerFeature = await checkTrigger(gameMode, grid);

            // 4. 更新狀態推疊
            player.unfinishedFeature.currentWin = round2(player.unfinishedFeature.currentWin + totalWin);
            player.data.balance = round2(player.data.balance + totalWin);
            player.unfinishedFeature.currentGrid = grid;
            player.unfinishedFeature.currentBet = currentBet;

            if (triggerFeature === "FG") {
                player.unfinishedFeature.mode = "FG";
                player.unfinishedFeature.spinsLeft = featureConfig.FG_INITIAL_SPINS;
                player.unfinishedFeature.currentWin = totalWin;
                player.unfinishedFeature.retriggerCount = 0;
                addedSpins = featureConfig.FG_INITIAL_SPINS;
            } else if (triggerFeature === "Retrigger") {
                const retriggerCount = player.unfinishedFeature.retriggerCount || 0;
                const max = featureConfig.FG_MAX_RETRIGGER;
                if (max === 0 || retriggerCount < max) {
                    player.unfinishedFeature.spinsLeft += featureConfig.FG_RETRIGGER_SPINS;
                    player.unfinishedFeature.retriggerCount = retriggerCount + 1;
                    addedSpins = featureConfig.FG_RETRIGGER_SPINS;
                    console.log(`[Retrigger] 第 ${retriggerCount + 1} 次，追加 ${addedSpins} 次，剩餘 ${player.unfinishedFeature.spinsLeft}`);
                } else {
                    console.log(`[Retrigger] 已達上限 ${max} 次，不再追加`);
                    triggerFeature = null;
                }
            } else if (triggerFeature === "HS") {
                player.unfinishedFeature.resumeState = {
                    mode: gameMode,
                    spinsLeft: player.unfinishedFeature.spinsLeft,
                    currentWin: player.unfinishedFeature.currentWin
                };
                player.unfinishedFeature.mode = "HS";
                // ⭐️ FG 的巨型金幣進 HS 時拆成 9 顆小金幣，數字 / 9
                if (gameMode === "FG") player.unfinishedFeature.currentGrid = splitGiantCoins(grid);
                player.unfinishedFeature.spinsLeft = featureConfig.HS_RESPINS;
                player.unfinishedFeature.currentWin = 0; // HS 自己重新累計，結束時再加回 resumeState.currentWin
                addedSpins = featureConfig.HS_RESPINS;
            }

            // 5. 結束 Feature，退回上一層
            let featureWin = player.unfinishedFeature.currentWin;
            if (player.unfinishedFeature.spinsLeft === 0 && isFeature) {
                const resume = player.unfinishedFeature.resumeState;
                // ⭐️ 只有「從 FG 進 HS 且 FG 還有剩餘次數」才退回 FG，其餘一律回 BG (避免退回 0 次的 FG 卡死)
                if (gameMode === "HS" && resume && resume.mode === "FG" && resume.spinsLeft > 0) {
                    console.log(`[切換] HS 結束，退回 FG (剩 ${resume.spinsLeft} 次)`);
                    player.unfinishedFeature.mode = "FG";
                    player.unfinishedFeature.spinsLeft = resume.spinsLeft;
                    player.unfinishedFeature.currentWin = round2(player.unfinishedFeature.currentWin + resume.currentWin);
                    player.unfinishedFeature.resumeState = null;
                } else {
                    // ⭐️ 從 FG 進來的 HS：總贏分要加回 FG 已累積的贏分
                    //    從 BG 進來的 HS：resume.currentWin 是觸發那一轉的連線贏分，觸發當下已經演出 + 入帳，不能再算進 HS 的總贏分 (否則 BIG WIN 宣告 ≠ 收到的金幣總和)
                    if (resume && resume.mode === "FG") featureWin = round2(featureWin + resume.currentWin);
                    console.log(`[結束] 特殊玩法徹底結束，回歸 BG`);
                    player.unfinishedFeature.mode = "BG";
                    player.unfinishedFeature.spinsLeft = 0;
                    player.unfinishedFeature.currentWin = 0;
                    player.unfinishedFeature.currentGrid = [];
                    player.unfinishedFeature.retriggerCount = 0;
                    player.unfinishedFeature.resumeState = null;
                }
            }

            // 6. 存入 DB 並回傳
            await Player.updateOne({ "token": player.token }, {
                $set: {
                    "data.balance": round2(player.data.balance),
                    "data.currentBet": currentBet,
                    "unfinishedFeature": player.unfinishedFeature
                }
            });

            socket.emit('S2C_SpinResult', {
                success: true,
                data: {
                    balance: player.data.balance,
                    grid: grid,
                    totalWin: totalWin,
                    winningLines: winningLines,
                    triggerFeature: triggerFeature,
                    playedMode: gameMode,     // 這一轉是在哪個模式下轉的
                    addedSpins: addedSpins,   // 這一轉增加的次數 (FG 觸發 / Retrigger / HS)
                    featureWin: featureWin,   // 本次 Feature 累積贏分
                    jpWins: jpWins,           // HS 結算中的 JP [{ type, amount, fullGrid? }]
                    bought: buyType,          // Buy Feature 的種類 (一般轉為 null)
                    buyCost: buyCost,
                    nextState: player.unfinishedFeature
                }
            });
        }

        //* C2S_Settle
        socket.on('C2S_Settle', async () => {
            console.log(`[結算] 收到結算請求`);
            socket.emit('S2C_SettleResult', {
                success: true,
                data: {
                    balance: player.data.balance,
                    settleWin: null
                }
            });
        });

        //* disconnect
        socket.on('disconnect', () => {
            const identifier = player ? player.token : socket.id;
            console.log(`[連線中斷] 實體: ${identifier}`);
        });
        
        //* error
        socket.on('error', (err) => {
            console.error(`[錯誤] 玩家 Socket ID: ${player ? player.token : socket.id}`, err);
        });
    });
}

module.exports = { initGameSocket };