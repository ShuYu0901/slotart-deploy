// 金額四捨五入到小數 2 位，修掉 JS 浮點誤差 (0.1 + 0.2 = 0.30000000000000004)
function round2(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

module.exports = { round2 };
