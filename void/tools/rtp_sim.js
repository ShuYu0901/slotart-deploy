/**
 * RTP 模擬工具：直接驅動真正的伺服器邏輯 (sockets/gameSocket.js)，Mongo / socket 用假的
 *
 * 用法：node tools/rtp_sim.js [轉數=1000000] [seed 用不到，crypto 隨機]
 * 輸出：FG / HS 觸發頻率、RTP 拆分 (BG 連線 / FG / HS / JP)、命中率
 */
const path = require('path');
const SERVER = path.join(__dirname, '..');
const N = Number(process.argv[2] || 1000000);

function mock(rel, exportsObj) {
    const file = require.resolve(path.join(SERVER, rel));
    require.cache[file] = { id: file, filename: file, loaded: true, exports: exportsObj };
}
let stored = null;
mock('models/authService.js', { verifyToken: (id) => id });
mock('models/db_models.js', {
    Player: {
        findOne: () => ({ lean: async () => stored }),
        create: async (doc) => { stored = JSON.parse(JSON.stringify(doc)); return stored; },
        updateOne: async () => {},
    },
    GameHistory: { create: async () => ({}), updateOne: async () => ({}) },
});

const { initGameSocket } = require(path.join(SERVER, 'sockets/gameSocket.js'));
const handlers = {};
let last = null;
const socket = { id: 'rtp', on: (ev, fn) => { handlers[ev] = fn; }, emit: (ev, data) => { last = data; }, disconnect: () => {} };
const log = console.log;
console.log = () => {};

(async () => {
    initGameSocket({ on: (ev, fn) => fn(socket) });
    await new Promise(r => setTimeout(r, 10));
    await handlers['C2S_Init']({ token: 'rtp' });

    const BET = 1;
    let mode = 'BG';
    let baseSpins = 0, bet = 0;
    const win = { bgLine: 0, fgLine: 0, hsFromBG: 0, hsInFG: 0, jp: 0, jpFull: 0 };
    const jpCount = { MINI: 0, MAJOR: 0, MEGA: 0, FULL: 0 };
    let fgTriggers = 0, hsTriggersBG = 0, hsTriggersFG = 0, retriggers = 0, fgSpins = 0, hsSpins = 0, hits = 0;
    let hsOrigin = null;
    let bigWins = 0;
    const t0 = Date.now();

    while (baseSpins < N || mode !== 'BG') {
        stored.data.balance = 1e12;
        await handlers['C2S_Spin']({ betAmount: BET });
        const d = last.data;
        const next = d.nextState.mode;

        if (d.playedMode === 'BG') {
            baseSpins++; bet += BET;
            win.bgLine += d.totalWin;
            if (d.totalWin > 0) hits++;
            if (d.totalWin >= 10 * BET) bigWins++;
            if (next === 'FG') fgTriggers++;
            if (next === 'HS') { hsTriggersBG++; hsOrigin = 'BG'; }
        } else if (d.playedMode === 'FG') {
            fgSpins++;
            win.fgLine += d.totalWin;
            if (d.triggerFeature === 'Retrigger') retriggers++;
            if (next === 'HS') { hsTriggersFG++; hsOrigin = 'FG'; }
        } else {
            hsSpins++;
            const jps = d.jpWins || [];
            const jp = jps.reduce((a, j) => a + j.amount, 0);
            for (const j of jps) { if (j.fullGrid) { win.jpFull += j.amount; jpCount.FULL++; } else { win.jp += j.amount; jpCount[j.type]++; } }
            if (hsOrigin === 'FG') win.hsInFG += d.totalWin - jp; else win.hsFromBG += d.totalWin - jp;
        }
        mode = next;
        if (baseSpins % 200000 === 0 && d.playedMode === 'BG') process.stdout.write(`  ${baseSpins}/${N}\r`);
    }

    const total = Object.values(win).reduce((a, b) => a + b, 0);
    const pct = (x) => (x / bet * 100).toFixed(2) + '%';
    console.log = log;
    log(`\n=== ${baseSpins.toLocaleString()} 轉 (下注 ${BET})，耗時 ${((Date.now() - t0) / 1000).toFixed(1)}s ===`);
    log(`RTP 總計        ${pct(total)}`);
    log(`  BG 連線       ${pct(win.bgLine)}`);
    log(`  FG (連線)     ${pct(win.fgLine)}`);
    log(`  HS (BG 觸發)  ${pct(win.hsFromBG)}`);
    log(`  HS (FG 中觸發) ${pct(win.hsInFG)}`);
    log(`  JP (金幣)     ${pct(win.jp)}`);
    log(`  JP (滿盤加贈) ${pct(win.jpFull)}`);
    const per = (k) => jpCount[k] ? `1 / ${(baseSpins / jpCount[k]).toFixed(0)} 轉` : '沒出現';
    log(`JP 頻率         MINI ${per('MINI')}  MAJOR ${per('MAJOR')}  MEGA ${per('MEGA')}  滿盤 ${per('FULL')}`);
    log(`FG 觸發         1 / ${(baseSpins / fgTriggers).toFixed(0)} 轉   平均每場 ${(fgSpins / fgTriggers).toFixed(1)} 轉，Retrigger ${(retriggers / fgTriggers).toFixed(2)} 次/場`);
    log(`HS 觸發 (BG)    1 / ${(baseSpins / hsTriggersBG).toFixed(0)} 轉`);
    log(`HS 觸發 (FG 中) 每場 FG ${(hsTriggersFG / fgTriggers * 100).toFixed(1)}%`);
    log(`命中率 (BG 有贏分) ${(hits / baseSpins * 100).toFixed(1)}%   Big Win (>=10x) 1 / ${(baseSpins / Math.max(1, bigWins)).toFixed(0)} 轉`);
    process.exit(0);
})();
