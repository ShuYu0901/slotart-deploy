const express = require("express");
const cors = require("cors");
const { Player, GameHistory } = require("./models"); // ✅ 正確引入 Player
const fs = require('fs');
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");

// 加入資料庫連線
mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/slotArt")
  .then(() => console.log("✅ MongoDB 連線成功"))
  .catch(err => console.error("❌ MongoDB 連線失敗:", err));

  
//* 允許名單
const allowedOrigins = [
  "https://candy0109-0901.web.app",
  "https://candy0109-0901.firebaseapp.com",
  "http://localhost:7456", // 加入本地端 Cocos 預覽網址
  ...(process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean)
];

const path = require("path");
const app = express();
app.set("trust proxy", 1); // 雲端平台在反向代理後面，限速要看真實 IP
app.use((req, res, next) =>
  cors({
    origin: function (origin, callback) {
      // Postman / server 呼叫 等沒有 origin 的情況
      if (!origin) return callback(null, true);

      // 同網域（遊戲前端就由這台伺服器提供）一律允許
      if (origin === `${req.protocol}://${req.get("host")}`) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      } else {
        console.log("❌ CORS 不允許的 origin:", origin);
        return callback(null, false); // 不加 CORS 標頭即可擋跨網域，不要丟 500
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })(req, res, next)
);

// 每個 IP 10 秒最多 10 次請求
const limiter = rateLimit({
  windowMs: 10 * 1000, // 10 秒
  max: 60,             // 最多 60 次（Auto Spin 也夠用）
  message: { error: "Too many requests, please try again later." }
});

app.use(express.json());
app.use("/api", limiter); //* 使用速率限制中介軟體（只限 API）

//* 遊戲前端（同網域，不需要 CORS）
app.use(express.static(path.join(__dirname, "public")));

//* 遊戲設定

let symbols = {
  "M1": 10,
  "M2": 12,
  "M3": 14,
  "M4": 16,
  "A": 20,
  "K": 25,
  "Q": 30,
  "J": 30,
  "Scatter": 4
};
let FGSymbols = {
  "M1": 10,
  "M2": 12,
  "M3": 14,
  "M4": 16,
  "A": 20,
  "K": 25,
  "Q": 30,
  "J": 30,
  "Scatter": 2
};
let payTable = {
  "M1": 0.8,
  "M2": 0.4,
  "M3": 0.2,
  "M4": 0.1,
  "A": 0.08,
  "K": 0.05,
  "Q": 0.02,
  "J": 0.01
};

let buyBonusMultiplier = 30; // 購買獎金的倍數
let buyRandomBonusMultiplier = 60; // 購買隨機獎金的倍數
let betGrid = [10, 20, 50, 80, 100, 200, 500, 800, 1000]; // 下注金額選項
let maxWildCap = 1000; // Wild的最大賠率上限

//* 驗證token
function verifyToken(token){ //!正式上線前需要修改為合理的驗證方式
  console.log(token)

  if (!token) {
    console.error("❌ 無效的token");
    return;
  }else{
    let player_id = "player_" + token;
    return player_id;
  }

}

app.post("/api/buyBonusMultiplier", async (req, res) => {
    res.json({"buyBonusMultiplier": buyBonusMultiplier,"buyRandomBonusMultiplier": buyRandomBonusMultiplier});
});

app.post("/api/paytable", async (req, res) => {
    res.json(payTable);
});

//  *存檔
async function saveDB(saveData) {
  try {
      const gameHistory = new GameHistory({
          game_id:"",
          player_id:saveData.player_id,
          bet_amount:saveData.bet_amount,
          MG_totalWinamount:saveData.MG_totalWinamount,
          FG_totalWinAmount:saveData.FG_totalWinAmount,
          balance_before:saveData.balance_before,
          balance_after:saveData.balance_after,
          MGgrid:saveData.MGgrid,
          FGgrids:saveData.FGgrids,
          isFreeGame: saveData.isFreeGame,
          timestamp: new Date()
      });

      await gameHistory.save();

  } catch (error) {
      console.error("❌ 存檔時發生錯誤:", error);
  }
}

//  *獲得餘額
app.post("/api/player/getBalance", async (req, res) => { //! 正式上線前需要修改

  let player_token = req.body.player_token;
  let player_id = verifyToken(player_token);
  if (!player_id) {
    console.error("❌ 無效的玩家ID");
    return res.status(400).json({
      error: "無效的玩家ID"
    });
  }

  try {

    let msg = "";
    const player = await Player.findOne({ player_id: player_id }).lean(); // lean() 使返回的物件為普通 JS 物件

    if (!player) {

      //!這邊先暫時註解掉
      //   console.log("⚠️ 玩家不存在");
      //   return res.status(404).json({
      //     error: "玩家不存在"
      //   });

      //! 以下測試用
      console.log("⚠️ 玩家不存在，創建新玩家...");
      const newPlayer = new Player({
        player_id,
        balance: 10000,
        creatTime: new Date().toISOString()
      });
      await newPlayer.save();
      res.json({
        player_id,
        balance: 10000,
        msg: "新玩家已創建並儲值成功"
      });
      //!測試用結束

    }else if(player){
      console.log("✅ 玩家",player_id,"登入成功，餘額:", player.balance);
      msg = "登入成功";
      res.json({
        player_id,
        balance: player.balance,
        msg
      });
    }

  } catch (error) {
    console.error("❌ 查詢餘額時發生錯誤:", error);
    res.status(500).json({
      error: "內部伺服器錯誤"
    });
  }
});

//* 進行Spin
app.post("/api/game/spin", async (req, res) => {
  // 確認玩家資訊
  const label = `spin-${Date.now()}-${Math.random()}`;
  console.time(label);
  // ...
  console.log("進行Spin");
  let {
    player_token,
    bet_amount
  } = req.body;

  
  
  let player_id = verifyToken(player_token);
  if (!player_id) {
    console.error("❌ 無效的玩家ID");
    return res.status(400).json({
      error: "無效的玩家ID"
    });
  }

  let player = await Player.findOne({
    player_id: {
      $eq: player_id
    }
  }).lean();

  if (!player) {
    console.log("⚠️ 玩家不存在");
    return res.status(400).json({
      error: "玩家不存在"
    });
  }

  const betAmount = Number(bet_amount); // 確保是數字型別
  if (isNaN(betAmount) || !betGrid.includes(betAmount)) {
    console.warn(`[風控] 玩家 ${player_id} 嘗試下注非法金額: ${betAmount}`);
    return res.json({
      error: "INVALID_BET_AMOUNT",
      message: "下注金額錯誤"
    });
  }


  if (player.balance < betAmount) {
    return res.json({
      error: "餘額不足"
    });
  }

  // 遊戲設定

  let totalWinAmount =0;
  let roundPanel = [];

  // FG設定區
  let FGResults = [];
  let FGroundWinAmount = 0;
  let FGallWinAmount = 0;
  let FG_index = 0;

  let grid = [
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "]];

  //FG設定區

  let symbolWeightsChart = Object.entries(symbols).flatMap(([symbol, weight]) =>
      Array(weight).fill(symbol));
      let allCharts = [];
      for(let i = 0; i< grid[0].length; i++){
        let chart = [...symbolWeightsChart];
        allCharts.push(chart);
      }
  let ScatterCount = 0;

  ScatterCount = generateGrid( grid , allCharts ,ScatterCount);

    

  // 判定迴圈

  let chainRound = 0;
  let ifChain = true;

  while (ifChain){
    chainRound++
    // 判斷中獎 / 是否break

    let firstGrid = grid.map(row => [...row]);
    let { winGrid , win ,Wildwin, winSet} = findWinningMatches( grid );
    // console.log("wildWin!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!:",Wildwin)

    // 合併成Wild & 計算 Wild 賠率並記錄

    let { wildGrid, wild } = mergeAndConvertToWild( grid , winGrid );

    // 計算當前獎金

    let winAmount = calculateWinAmount( win , bet_amount);
    totalWinAmount = totalWinAmount+ winAmount;

    //  紀錄這Round
    
    let roundResult = {
      "round" : chainRound,
      "grid" : firstGrid.map(row => [...row]),
      "winGrid" : winGrid,
      "wild": wild,
      "win" : win,
      "Explode" : Wildwin,
      "winSet" : winSet,
      "roundWinAmount" : winAmount
    }
    roundPanel.push(roundResult);
    // console.log("RoundResult:",roundResult)
    

    // 盤面掉落 & 生成新盤面

    let newGrid = dropSymbols(wildGrid);
    ScatterCount = generateGrid(newGrid , allCharts , ScatterCount);
    grid = newGrid;

    
    // 如果沒有win就break
    if (win.length === 0) {

      totalWinAmount = parseFloat(totalWinAmount.toFixed(2)); 

      if(ScatterCount>=3){

        let roundCount = Math.round(0.5 * ScatterCount ** 2 - 1.5 * ScatterCount + 7)
        //清空stickwildgrid
        let StickyWildGrid =  [
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "]];

        while(roundCount>0){
          FG_index++;
          roundCount--
          
          let FGroundPanel = FreeGame(FG_index , bet_amount , FGroundWinAmount , StickyWildGrid);

          StickyWildGrid = FGroundPanel.StickyWildGrid;


          FGallWinAmount += FGroundPanel.FGroundWinAmount;
          FGallWinAmount = parseFloat(FGallWinAmount.toFixed(2));
          FGResults.push(JSON.parse(JSON.stringify(FGroundPanel)));

          if(FGroundPanel.ScatterCount>=2){
            roundCount = roundCount + FGroundPanel.ScatterCount - 1 ;
          }

        }
        
      }

      ifChain = false;

  }

  }

  // DB存檔

  let newBalance = parseFloat((player.balance + totalWinAmount + FGallWinAmount - bet_amount).toFixed(2));
  let originalBalance = player.balance;
  await Player.updateOne({ player_id: player_id }, { $set: { balance: newBalance } });

  let saveData = {
    "game_id":"",
    "player_id":player_id,
    "bet_amount":bet_amount,
    "MG_totalWinamount":totalWinAmount,
    "FG_totalWinAmount":FGallWinAmount,
    "balance_before":originalBalance,
    "balance_after":newBalance,
    "MGgrid":roundPanel,
    "FGgrids":FGResults,
    "isFreeGame": FGResults.length > 0
  }

  console.log(`玩家:${player_id.replace(/^player_token=/, "")} $$贏分$$`, parseFloat((totalWinAmount + FGallWinAmount).toFixed(2)));

  saveDB(saveData);
  
  res.json({

        MG_roundPanel: roundPanel,
        MG_totalWinAmount : totalWinAmount,
        MG_ScatterCount: ScatterCount,

        FG_FreeSpin: FGResults,
        FG_totalWinAmount: FGallWinAmount,
        new_balance: parseFloat((player.balance + totalWinAmount + FGallWinAmount - bet_amount).toFixed(2)),

      });

  console.timeEnd(label);
})

//* 進行BuyBounus
app.post("/api/game/buyBonus", async (req, res) => { 
  // 確認玩家資訊
  console.log("買7免費遊戲")

  const label = `spin-${Date.now()}-${Math.random()}`;
  console.time(label);

  let {
    player_token,
    bet_amount
  } = req.body;

  let player_id = verifyToken(player_token);
  if (!player_id) {
    console.error("❌ 無效的玩家ID");
    return res.status(400).json({
      error: "無效的玩家ID"
    });
  }

  let player = await Player.findOne({
    player_id: {
      $eq: player_id
    }
  }).lean();

  if (!player) {
    return res.status(400).json({
      error: "玩家不存在"
    });
  }

  //! 風險控制防前端竄改
  const betAmount = Number(bet_amount); // 確保是數字型別
  if (isNaN(betAmount) || !betGrid.includes(betAmount)) {
    console.warn(`[風控] 玩家 ${player_id} 嘗試下注非法金額: ${bet_amount}`);
    return res.json({
      error: "INVALID_BET_AMOUNT",
      message: "下注金額錯誤"
    });
  }

  if (player.balance < bet_amount * buyBonusMultiplier) {
    return res.json({
      error: "餘額不足"
    });
  }

  // 遊戲設定

  let totalWinAmount =0;
  let roundPanel = [];

  // FG設定區
  let FGResults = [];
  let FGroundWinAmount = 0;
  let FGallWinAmount = 0;
  let FG_index = 0;

  let grid = [
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "]];

  //FG設定區

  let symbolWeightsChart = Object.entries(symbols).flatMap(([symbol, weight]) =>
      Array(weight).fill(symbol));
      let allCharts = [];
      for(let i = 0; i< grid[0].length; i++){
        let chart = [...symbolWeightsChart];
        allCharts.push(chart);
      }


  let ScatterCount = 3;
  
  grid = [
    ["A","K","A","K","A"],
    ["K","Scatter","A","A","K"],
    ["A","A","Scatter","A","A"],
    ["K","A","A","Scatter","K"],
    ["A","K","A","K","A"]];

    

  // 判定迴圈

  let chainRound = 0;
  let ifChain = true;

  while (ifChain){
    chainRound++
    // 判斷中獎 / 是否break

    let firstGrid = grid.map(row => [...row]);
    let { winGrid , win ,Wildwin ,winSet} = findWinningMatches( grid );
    // console.log("wildWin!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!:",Wildwin)

    // 合併成Wild & 計算 Wild 賠率並記錄

    let { wildGrid, wild } = mergeAndConvertToWild( grid , winGrid );

    // 計算當前獎金

    let winAmount = calculateWinAmount( win , bet_amount);
    totalWinAmount = totalWinAmount+ winAmount;

    //  紀錄這Round
    
    let roundResult = {
      "round" : chainRound,
      "grid" : firstGrid.map(row => [...row]),
      "winGrid" : winGrid,
      "wild": wild,
      "win" : win,
      "Explode" : Wildwin,
      "winSet" : winSet,
      "roundWinAmount" : winAmount
    }
    roundPanel.push(roundResult);
    // console.log("RoundResult:",roundResult)
    

    // 盤面掉落 & 生成新盤面

    let newGrid = dropSymbols(wildGrid);
    ScatterCount = generateGrid(newGrid , allCharts , ScatterCount);
    grid = newGrid;

    
    // 如果沒有win就break
    if (win.length === 0) {

      totalWinAmount = parseFloat(totalWinAmount.toFixed(2)); 
      // console.log("MG最終贏分:",totalWinAmount)

      if(ScatterCount>=3){

        let roundCount = Math.round(0.5 * ScatterCount ** 2 - 1.5 * ScatterCount + 7)
        //清空stickwildgrid
        let StickyWildGrid =  [
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "]];

        while(roundCount>0){
          FG_index++;
          roundCount--
          
          let FGroundPanel = FreeGame(FG_index , bet_amount , FGroundWinAmount , StickyWildGrid);

          StickyWildGrid = FGroundPanel.StickyWildGrid;


          FGallWinAmount += FGroundPanel.FGroundWinAmount;
          FGallWinAmount = parseFloat(FGallWinAmount.toFixed(2));
          FGResults.push(JSON.parse(JSON.stringify(FGroundPanel)));

          if(FGroundPanel.ScatterCount>=2){
            roundCount = roundCount + FGroundPanel.ScatterCount - 1 ;
          }

        }
        
      }

      ifChain = false;

  }

  }

  // DB存檔

  let newBalance = parseFloat((player.balance + totalWinAmount + FGallWinAmount - (bet_amount * buyBonusMultiplier)).toFixed(2));

    // ✅ 在 `saveDB` 之前，更新 `player.balance`
  let originalBalance = player.balance;
  await Player.updateOne({ player_id: player_id }, { $set: { balance: newBalance } });

  let saveData = {
    "game_id":"",
    "player_id":player_id,
    "bet_amount":bet_amount * buyBonusMultiplier,
    "MG_totalWinamount":totalWinAmount,
    "FG_totalWinAmount":FGallWinAmount,
    "balance_before":originalBalance,
    "balance_after":newBalance,
    "MGgrid":roundPanel,
    "FGgrids":FGResults,
    "isFreeGame": FGResults.length > 0
  }

  console.log(`玩家:${player_id.replace(/^player_token=/, "")} $$贏分$$`, parseFloat((totalWinAmount + FGallWinAmount).toFixed(2)));

  saveDB(saveData);
  
  // 回傳前端
  
  res.json({

        MG_roundPanel: roundPanel,
        MG_totalWinAmount : totalWinAmount,
        MG_ScatterCount: ScatterCount,

        FG_FreeSpin: FGResults,
        FG_totalWinAmount: FGallWinAmount,
        new_balance: newBalance,
        // payTable: payTable

      });

  console.timeEnd(label);
})

//* 進行BuyRandomBounus
app.post("/api/game/buyRandomBonus", async (req, res) => { 
  // 確認玩家資訊
  console.log("買隨機免費遊戲")

  const label = `spin-${Date.now()}-${Math.random()}`;
  console.time(label);

  let {
    player_token,
    bet_amount
  } = req.body;

  let player_id = verifyToken(player_token);
  if (!player_id) {
    console.error("❌ 無效的玩家ID");
    return res.status(400).json({
      error: "無效的玩家ID"
    });
  }

  let player = await Player.findOne({
    player_id: {
      $eq: player_id
    }
  }).lean();

  if (!player) {
    return res.status(400).json({
      error: "玩家不存在"
    });
  }

  //! 風險控制防前端竄改
  const betAmount = Number(bet_amount); // 確保是數字型別
  if (isNaN(betAmount) || !betGrid.includes(betAmount)) {
    console.warn(`[風控] 玩家 ${player_id} 嘗試下注非法金額: ${bet_amount}`);
    return res.json({
      error: "INVALID_BET_AMOUNT",
      message: "下注金額錯誤"
    });
  }

  if (player.balance < bet_amount * buyRandomBonusMultiplier) {
    return res.json({
      error: "餘額不足"
    });
  }

  // 遊戲設定

  let totalWinAmount =0;
  let roundPanel = [];

  // FG設定區
  let FGResults = [];
  let FGroundWinAmount = 0;
  let FGallWinAmount = 0;
  let FG_index = 0;

  let grid = [
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "],
    [" "," "," "," "," "]];

  //FG設定區

  let symbolWeightsChart = Object.entries(symbols).flatMap(([symbol, weight]) =>
      Array(weight).fill(symbol));
      let allCharts = [];
      for(let i = 0; i< grid[0].length; i++){
        let chart = [...symbolWeightsChart];
        allCharts.push(chart);
      }



  
  //* 隨機盤面
  Randomgrid_first = [
    ["Scatter","K","A","K","A"],
    ["K","Scatter","A","A","K"],
    ["A","A","Scatter","A","A"],
    ["K","A","A","K","K"],
    ["A","K","A","K","A"]];
  Randomgrid_Second = [
    ["Scatter","K","A","K","A"],
    ["K","Scatter","A","A","K"],
    ["A","A","Scatter","A","A"],
    ["K","A","A","Scatter","K"],
    ["A","K","A","K","A"]];
  Randomgrid_Third = [
    ["Scatter","K","A","K","A"],
    ["K","Scatter","A","A","K"],
    ["A","A","Scatter","A","A"],
    ["K","A","A","Scatter","K"],
    ["A","K","A","K","Scatter"]];

  let ScatterCount = 0;
  randomGrids = [Randomgrid_first,Randomgrid_Second,Randomgrid_Third];
  grid = randomGrids[Math.floor(Math.random() * randomGrids.length)];
  if(grid == Randomgrid_first){
    ScatterCount = 3;
  }else if(grid == Randomgrid_Second){
    ScatterCount = 4;
  }else if(grid == Randomgrid_Third){
    ScatterCount = 5;}else{
    console.log("error")
  }
  // 判定迴圈

  let chainRound = 0;
  let ifChain = true;

  while (ifChain){
    chainRound++
    // 判斷中獎 / 是否break

    let firstGrid = grid.map(row => [...row]);
    let { winGrid , win ,Wildwin , winSet} = findWinningMatches( grid );
    // console.log("wildWin!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!:",Wildwin)

    // 合併成Wild & 計算 Wild 賠率並記錄

    let { wildGrid, wild } = mergeAndConvertToWild( grid , winGrid );

    // 計算當前獎金

    let winAmount = calculateWinAmount( win , bet_amount);
    totalWinAmount = totalWinAmount+ winAmount;

    //  紀錄這Round
    
    let roundResult = {
      "round" : chainRound,
      "grid" : firstGrid.map(row => [...row]),
      "winGrid" : winGrid,
      "wild": wild,
      "win" : win,
      "Explode" : Wildwin,
      "winSet" : winSet,
      "roundWinAmount" : winAmount
    }
    roundPanel.push(roundResult);
    // console.log("RoundResult:",roundResult)
    

    // 盤面掉落 & 生成新盤面

    let newGrid = dropSymbols(wildGrid);
    ScatterCount = generateGrid(newGrid , allCharts , ScatterCount);
    grid = newGrid;

    
    // 如果沒有win就break
    if (win.length === 0) {

      totalWinAmount = parseFloat(totalWinAmount.toFixed(2)); 
      // console.log("MG最終贏分:",totalWinAmount)


      //! FG判定###############

      if(ScatterCount>=3){

        let roundCount = Math.round(0.5 * ScatterCount ** 2 - 1.5 * ScatterCount + 7)
        //清空stickwildgrid
        let StickyWildGrid =  [
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "],
          [" "," "," "," "," "]];

        while(roundCount>0){
          FG_index++;
          roundCount--
          
          let FGroundPanel = FreeGame(FG_index , bet_amount , FGroundWinAmount , StickyWildGrid);

          StickyWildGrid = FGroundPanel.StickyWildGrid;


          FGallWinAmount += FGroundPanel.FGroundWinAmount;
          FGallWinAmount = parseFloat(FGallWinAmount.toFixed(2));
          FGResults.push(JSON.parse(JSON.stringify(FGroundPanel)));

          if(FGroundPanel.ScatterCount>=2){
            roundCount = roundCount + FGroundPanel.ScatterCount - 1 ;
          }

        }
        
      }

      ifChain = false;

  }

  }

  // DB存檔

  let newBalance = parseFloat((player.balance + totalWinAmount + FGallWinAmount - (bet_amount * buyRandomBonusMultiplier)).toFixed(2));

    // ✅ 在 `saveDB` 之前，更新 `player.balance`
  let originalBalance = player.balance;
  await Player.updateOne({ player_id: player_id }, { $set: { balance: newBalance } });

  let saveData = {
    "game_id":"",
    "player_id":player_id,
    "bet_amount":bet_amount * buyRandomBonusMultiplier,
    "MG_totalWinamount":totalWinAmount,
    "FG_totalWinAmount":FGallWinAmount,
    "balance_before":originalBalance,
    "balance_after":newBalance,
    "MGgrid":roundPanel,
    "FGgrids":FGResults,
    "isFreeGame": FGResults.length > 0
  }

  console.log(`玩家:${player_id.replace(/^player_token=/, "")} $$贏分$$`, parseFloat((totalWinAmount + FGallWinAmount).toFixed(2)));

  saveDB(saveData);
  
  // 回傳前端 //! 待更新
  
  res.json({

        MG_roundPanel: roundPanel,
        MG_totalWinAmount : totalWinAmount,
        MG_ScatterCount: ScatterCount,

        FG_FreeSpin: FGResults,
        FG_totalWinAmount: FGallWinAmount,
        new_balance: newBalance,
        // payTable: payTable

      });

  console.timeEnd(label);
})

function FreeGame(FG_index, bet_amount,FGroundWinAmount,StickyWildGrid) {
  // FG 設定
  let FGgrid = StickyWildGrid;
  
  // 定義符號權重表
  let FGallCharts = Object.entries(FGSymbols).flatMap(([symbol, weight]) => Array(weight).fill(symbol));
  let ScatterCount = 0;
  ScatterCount = FGgenerateGrid(FGgrid, FGallCharts, ScatterCount);

  // 判定迴圈

  let chainRound = 0;
  let ifChain = true;
  let FGResults = [];

  while (ifChain) {
    chainRound++;
    // 判斷中獎 / 是否break

    let firstGrid = FGgrid.map(row => [...row]);
    let { winGrid, win ,Wildwin , winSet} = findWinningMatches(FGgrid);
    let FGwild = [];
    // 合併成Wild & 計算 Wild 賠率並記錄

    let FGwildGrid = FGmergeAndConvertToWild(FGgrid, winGrid, FGwild);

    // 計算當前獎金

    let FGwinAmount = calculateWinAmount(win, bet_amount);
    FGroundWinAmount += FGwinAmount;

    //  紀錄這Round

    FGResults.push({
      "round": chainRound + 1,
      "grid": firstGrid,
      "winGrid": winGrid,
      "wild": FGwild,
      "win": win,
      "Explode": Wildwin,
      "winSet" : winSet,      
      "roundWinAmount": FGwinAmount
    });

    // 盤面掉落 & 生成新盤面

    let newGrid = dropSymbols(FGwildGrid);
    ScatterCount = FGgenerateGrid(newGrid, FGallCharts, ScatterCount);
    FGgrid = newGrid;

    // 如果沒有win就break
    if (win.length === 0) {
      

      FGroundWinAmount = parseFloat(FGroundWinAmount.toFixed(2));

      // console.log("FG累積贏分:", FGroundWinAmount)

      ifChain = false;
    }
  }


  //這裡更新上stickyWild

  StickyWildGrid = removeSymbolExcpetWild(FGgrid).map(row => [...row]); // 深拷貝，確保是獨立的物件
  let FGroundPanel = { 
    "SPIN": FG_index, 
    "FGResults": FGResults, 
    "ScatterCount": ScatterCount, 
    "FGroundWinAmount": FGroundWinAmount, 
    "StickyWildGrid": StickyWildGrid // ✅ 強制深拷貝
  };
  
  return FGroundPanel;
}

//* function區域

function FGgenerateGrid(FGgrid , FGallCharts , ScatterCount){
  let thisGrid = FGgrid;

  let row = thisGrid.length;
  let column = thisGrid[0].length;
  for(let r=0; r<row; r++){
    for(let c = 0 ; c < column ; c ++){
      if(thisGrid[r][c] === " " || thisGrid[r][c] === ""){
        thisGrid[r][c] = FGallCharts[Math.floor(Math.random() * FGallCharts.length)];
        if(thisGrid[r][c] === "Scatter"){
          ScatterCount++;
          //同一排可以掉多於一個Scatter
        }
      }
    }
  }
  return ScatterCount;
}

function generateGrid(newGrid , allCharts , ScatterCount) { 
  
    let thisGrid = newGrid;
    
    let row = thisGrid.length;
    let column = thisGrid[0].length;
    for(let r=0; r<row; r++){
      for(let c = 0 ; c < column ; c ++){
        if(thisGrid[r][c] === " " || thisGrid[r][c] === ""){
          thisGrid[r][c] = allCharts[c][Math.floor(Math.random() * allCharts[c].length)];
          if(thisGrid[r][c] === "Scatter"){
            ScatterCount++;
            allCharts[c] = allCharts[c].filter(symbol => symbol !== "Scatter");
          }
        }
      }
    }
    return ScatterCount;
}

function findWinningMatches(grid) {

  let winGrid = Array.from({ length: grid.length }, () => Array(grid[0].length).fill(" "));
  let win = [];
  let winSet = [];
  let Wildwin = [];
   
  let horizontalCheck = grid.map(row => [...row]);
  let verticalCheck = grid.map(row => [...row]);

  for(r=0;r<5;r++){
    for(c=0;c<5;c++){
      verticalCheck[r][c] = grid[c][r];
    }
  }

  //*橫的
  for(let i=0;i<5;i++){
    let checked = [];
    for(let j=0;j<5;j++){
      let winline = {"start": j, "end": j, "symbol": horizontalCheck[i][j]};
      if(!horizontalCheck[i][j].startsWith("W") && !checked.includes(j)){

        for(let l=j;l>=0;l--){
          if((horizontalCheck[i][l] === winline.symbol || horizontalCheck[i][l].includes("W")) && horizontalCheck[i][l] != "Scatter"){
            winline.start = l;
            if(!checked.includes(l) && !horizontalCheck[i][l].includes("W")){
              checked.push(l);
            }
          }else{
            break;
          }
        }
        
        for(let r=j;r<5;r++){
          if((horizontalCheck[i][r] === winline.symbol || horizontalCheck[i][r].includes("W")) && horizontalCheck[i][r] != "Scatter"){
            winline.end = r;
            if(!checked.includes(r) && !horizontalCheck[i][r].includes("W")){
              checked.push(r);
            }
          }else{
            break;
          }
        }

        if(winline.end - winline.start >= 2){
          winSet.push({"start":[i,winline.start], "end":[i,winline.end], "symbol": winline.symbol});

          let tempSet = []
          let normalSet = []

          for(let k=winline.start; k<=winline.end; k++){
            if(horizontalCheck[i][k] != " "){
              tempSet.push({"r" : i, "c": k ,"symbol": horizontalCheck[i][k]});
            }
            normalSet.push(grid[i][k]);
            winGrid[i][k] = horizontalCheck[i][k];
          }
          if (tempSet.some(s => s.symbol.startsWith("W"))){
            Wildwin.push(tempSet);}
          win.push(normalSet);
        }
      }
      
    }
  }

  //*直的
  for(let i=0;i<5;i++){
    let checked = [];
    for(let j=0;j<5;j++){
      let winline = {"start": j, "end": j, "symbol": verticalCheck[i][j]};
      if(!verticalCheck[i][j].startsWith("W") && !checked.includes(j)){

        for(let l=j;l>=0;l--){
          if((verticalCheck[i][l] === winline.symbol || verticalCheck[i][l].includes("W")) && verticalCheck[i][l] != "Scatter"){
            winline.start = l;
            if(!checked.includes(l) && !verticalCheck[i][l].includes("W")){
              checked.push(l);
            }
          }else{
            break;
          }
        }
        
        for(let r=j;r<5;r++){
          if((verticalCheck[i][r] === winline.symbol || verticalCheck[i][r].includes("W")) && verticalCheck[i][r] != "Scatter"){
            winline.end = r;
            if(!checked.includes(r) && !verticalCheck[i][r].includes("W")){
              checked.push(r);
            }
          }else{
            break;
          }
        }

        if(winline.end - winline.start >= 2){
          winSet.push({"start":[winline.start,i], "end":[winline.end,i], "symbol": winline.symbol});

          let tempSet = []
          let normalSet = []

          for(let k=winline.start; k<=winline.end; k++){
            if(verticalCheck[i][k] != " "){
              tempSet.push({"r" : k, "c": i ,"symbol": verticalCheck[i][k]});
            }
            normalSet.push(grid[k][i]);
            winGrid[k][i] = verticalCheck[i][k];
          }
          if (tempSet.some(s => s.symbol.startsWith("W"))){
            Wildwin.push(tempSet);}
          win.push(normalSet);
        }
      }
      
    }
  }
  return { winGrid, win, Wildwin, winSet };
}

function calculateWinAmount(win, bet_amount) {

  let winAmount = 0;

  for (let match of win) {
    let wildBonus = 0;
    let baseWin = 0;
    let WildCount = 0;
    let baseSymbol = null;
    let matchWin = 0;

    for (let symbol of match) {
      if (symbol.includes("W")) {

        wildBonus = wildBonus + parseInt(symbol.split(":")[1]);
        WildCount++;

      } else {
        baseSymbol = symbol;
      }
    }

    if (baseSymbol) {
      baseWin = bet_amount * (payTable[baseSymbol] || 0) * (match.length - WildCount);
      matchWin += baseWin; 
    }

    matchWin = matchWin * (wildBonus > 0 ? wildBonus : 1);
    winAmount += matchWin;
  }
  return parseFloat(winAmount.toFixed(2));
}

function FGmergeAndConvertToWild(grid, winGrid, FGwild) {
  let rows = winGrid.length, cols = winGrid[0].length;
  let visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  let groups = [];
  let wildGrid = grid.map(row => [...row]);
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function bfs(r, c) {
    let queue = [[r, c]], group = [];
    while (queue.length) {
        let [x, y] = queue.shift();
        if (x < 0 || y < 0 || x >= rows || y >= cols || visited[x][y] || winGrid[x][y] === " ") continue;

        wildGrid[x][y] = " ";
        visited[x][y] = true;
        let thisSymbol = winGrid[x][y];

        if (thisSymbol.includes("W")) {
          let wildValue = parseInt(thisSymbol.split(":")[1]) || 0;
          wildValue = Math.min(wildValue, maxWildCap); //! 限制 Wild 最高
          group.push({ "r": x, "c": y, "worth": wildValue , "symbol":thisSymbol +":"+wildValue});
        } else {
          group.push({ "r": x, "c": y, "worth": 1 , "symbol":thisSymbol});
        }

        for (let [dx, dy] of directions) queue.push([x + dx, y + dy]);
    }
    return group;
  }

  for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
          if (winGrid[r][c] !== " " && !visited[r][c]) {
              let group = bfs(r, c);
              if (group.length) groups.push(group);
          }
      }
  }

  for (let i = 0; i < groups.length; i++) {
    let value = 0;
    for (let v = 0; v < groups[i].length; v++) {
      value = value + groups[i][v].worth;
    }
    let randomPosition = groups[i][Math.floor(Math.random() * groups[i].length)];
    value = parseInt(value);
    //! 限制 Wild 最高為 1000
    value = Math.min(value, maxWildCap);
    FGwild.push({"r":randomPosition.r,"c":randomPosition.c,"value":value , "group": groups[i]})
    wildGrid[randomPosition.r][randomPosition.c] = "W:" + value.toString();
  }

  return wildGrid;
}

function mergeAndConvertToWild( grid , winGrid){
  let rows = winGrid.length, cols = winGrid[0].length;
  let visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  let groups = [];
  let wild = [];
  let wildGrid = grid;
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function bfs(r, c) {
    let queue = [[r, c]], group = [];

    while (queue.length) {
        let [x, y] = queue.shift();
        if (x < 0 || y < 0 || x >= rows || y >= cols || visited[x][y] || winGrid[x][y] === " ") continue;

        wildGrid[x][y] = " ";
        visited[x][y] = true;
        let thisSymbol = winGrid[x][y];

        if (thisSymbol.includes("W")){

          let wildValue = parseInt(thisSymbol.split(":")[1]) || 0;
          wildValue = Math.min(wildValue, maxWildCap); //! 限制 Wild

          group.push({ "r": x, "c": y, "worth": wildValue , "symbol":thisSymbol +":"+wildValue });

        } else {
            group.push({ "r": x, "c": y, "worth": 1 , "symbol":thisSymbol});
        }

        for (let [dx, dy] of directions) queue.push([x + dx, y + dy]);
    }
    return group;
  }

  for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
          if (winGrid[r][c] !== " " && !visited[r][c]) {
              let group = bfs(r, c);
              if (group.length) groups.push(group);
          }
      }
  }

  for(let i = 0; i< groups.length; i++){
    let value = 0;

    for(let v=0; v<groups[i].length; v++){
      value = value + groups[i][v].worth;
    }
    let randomPosition = groups[i][Math.floor(Math.random() * groups[i].length)];
    value = parseInt(value)
    //! 限制 Wild 最高
    value = Math.min(value, maxWildCap);
    wild.push({"r":randomPosition.r,"c":randomPosition.c,"value":value , "group": groups[i]})
    wildGrid[randomPosition.r][randomPosition.c] = "W:" + value.toString()
  }
  return{wildGrid,wild}
  
}

function dropSymbols(winGrid){
  let rows = winGrid.length;
  let cols = winGrid[0].length;
  let newGrid = Array.from({ length: rows }, () => Array(cols).fill(" "));
  for (let c = 0; c < cols; c++) {
    let symbols = [];

    for (let r = 0; r < rows; r++) {
        if (winGrid[r][c] !== " ") {
            symbols.push(winGrid[r][c]);
        }
    }

    let insertRow = rows - 1;
    while (symbols.length > 0) {
        newGrid[insertRow][c] = symbols.pop();
        insertRow--;
    }
  }

  return newGrid;

}

function removeSymbolExcpetWild(FGgrid){
  let rows = FGgrid.length;
  let cols = FGgrid[0].length;
  let newGrid = Array.from({ length: rows }, () => Array(cols).fill(" "));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if(FGgrid[r][c] && FGgrid[r][c].includes("W")){
        newGrid[r][c] = FGgrid[r][c];
      }
    }
  }
  return newGrid;
}

//*  啟動伺服器
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`TEST`);
});

//* 健康檢查路由
app.get("/health", (req, res) => {
  res.status(200).send("OK");
});