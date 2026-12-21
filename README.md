# SlotArt 作品集：雲端部署包

## 線上網址

- 作品集：https://slotart-portfolio.onrender.com
- Candy：https://slotart-games.onrender.com/candy/
- Call of the Void：https://slotart-games.onrender.com/void/
- 健康檢查：https://slotart-games.onrender.com/health（UptimeRobot 每 5 分鐘打一次，讓主機不休眠）

## 之後要更新

Render 是用「公開 repo 網址」建的，**推上 GitHub 後不會自動部署**。要到 Render 的服務頁面按 **Manual Deploy → Deploy latest commit**。

- 改了遊戲或後端：部署 `slotart-games`
- 改了作品集網站：部署 `slotart-portfolio`

這個資料夾是**複本**，原本的 `00.Web`、`01.Candy`、`02.CalloftheVoid` 都沒有被改動。

| 資料夾 | 內容 | 來源 |
|---|---|---|
| `gateway/` | 合併入口：一台主機同時跑兩款遊戲，依路徑分流，掛掉會自動重啟 | 新寫的 |
| `candy/` | Candy 後端（REST + MongoDB）＋ `public/` 遊戲前端 | `01.Candy/Server`（MongoDB 版，最新）＋ `00.Web/build/Candy` |
| `void/` | Call of the Void 後端（Socket.io + MongoDB）＋ `public/` 遊戲前端 | `02.CalloftheVoid/Server` ＋ `NewProject/build/web-mobile-001` |
| `portfolio/` | 作品集網站（靜態） | `00.Web/build` |

## 網址規劃

一台主機 `slotart-games` 上的路徑：

- `/candy/`：Candy
- `/void/`：Call of the Void（包含 WebSocket）
- `/health`：兩款都正常才回 200

作品集網站 `slotart-portfolio` 的遊戲頁，會用 iframe 載入上面的網址。

## 複本裡改了什麼

- **兩個後端**：MongoDB 連線字串改讀 `MONGODB_URI`，port 改讀 `PORT`，並且直接提供遊戲前端。兩款也都有 `/health`。
- **Candy**：
  - CORS 允許自己的網域。
  - `config.json` 改成 `"."`（相對路徑），放在 `/candy/` 底下或單獨放在根目錄都能用。
  - 限速只套用在 `/api`，上限是每 10 秒 60 次。
- **Call of the Void 前端**（build 檔直接修補，不用重 build）：
  - 補上原本缺少的 socket.io 客戶端。
  - `ws://localhost:3000` 改成連同網域的相對路徑。
  - 玩家 token 原本寫死 `"1111"`，所有訪客會共用一個餘額。現在每個瀏覽器各有一組。
- **Void 後端**：補上漏掉的 `cors` 套件。
- **作品集**：
  - `index.html` 原本被 Firebase 範例頁蓋掉，已用 pug 重新編譯。
  - 加入 Call of the Void。
  - `games.json` 的 `url` 指定每款遊戲的網址。
  - 打開遊戲頁時會先叫醒後端。

## 全免費部署（不用綁信用卡）

### 1. MongoDB Atlas（資料庫）

1. 到 mongodb.com/atlas 註冊，建立一個 **M0 Free** cluster（地區選 Singapore 或 Tokyo）。
2. Database Access：新增一個使用者和密碼。
3. Network Access：加入 `0.0.0.0/0`。Render 免費方案沒有固定 IP，只能這樣開。
4. Connect → Drivers，複製連線字串，在 `/?` 前面加上資料庫名：
   - `CANDY_MONGODB_URI`：`mongodb+srv://使用者:密碼@xxx.mongodb.net/slotArt?retryWrites=true&w=majority`
   - `VOID_MONGODB_URI`：`mongodb+srv://使用者:密碼@xxx.mongodb.net/slotArt_CalloftheLamb?retryWrites=true&w=majority`

### 2. GitHub

把整個 `03.Deploy` 資料夾推到一個 GitHub repo，私人的也可以。`.gitignore` 已經排除 `node_modules`。

### 3. Render

1. 到 render.com 用 GitHub 登入。
2. New → **Blueprint**，選這個 repo。系統會讀 `render.yaml`，建立兩個服務。
3. 依提示填入 `CANDY_MONGODB_URI` 和 `VOID_MONGODB_URI`。
4. 部署完成後，確認網址是否為：
   - `https://slotart-games.onrender.com`
   - `https://slotart-portfolio.onrender.com`

   如果名字被別人用掉，網址會不一樣。這時去改 `portfolio/games.json` 裡的 `url`，再推一次就好。

### 4. 讓它一直醒著

1. 到 uptimerobot.com（或 cron-job.org）註冊免費帳號。
2. 新增一個 HTTP 監控，網址填 `https://slotart-games.onrender.com/health`，**每 5 分鐘**檢查一次。

這樣就不會休眠，訪客打開就能玩。一台主機一個月最多 744 小時，在 750 小時的免費額度內。

**只監控 `slotart-games` 這一台。** 不要在同一個 Render 帳號再開別的免費 Web Service 並讓它一直醒著，不然會超過 750 小時，所有免費服務會停到下個月。

## 免費方案的限制

- Render 隨時可能重啟免費主機。重啟只要幾秒，資料存在 Atlas，不會掉。
- 免費方案有每月流量上限，超過一樣會停到下個月。Void 每次載入大約 43MB，以作品集的訪客量來說很難用完。
- Atlas M0 有 512MB 空間，每轉一次寫一筆紀錄，夠用。

## 本機測試

```powershell
cd gateway; $env:PORT=4200; npm start
```

開啟 http://localhost:4200/candy/ 和 http://localhost:4200/void/。沒有設連線字串時，會連本機的 MongoDB（`127.0.0.1:27017`）。
