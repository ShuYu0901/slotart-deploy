// 檔案路徑：engine/rng.js
const crypto = require('crypto');

/**
 * 產生安全且真正的隨機整數
 * @param {number} [min=0] 最小值 (包含)
 * @param {number} [max=1] 最大值 (不包含)
 * @returns {number} 隨機整數
 */
function getRandomInt(min = 0, max = 1) {
    if (arguments.length === 1) {
        if (!Number.isSafeInteger(min) || min <= 0) {
            throw new TypeError('max must be a safe positive integer');
        }
        return crypto.randomInt(min);
    }

    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
        throw new TypeError('min and max must be safe integers');
    }

    return crypto.randomInt(min, max);
}

module.exports = { getRandomInt };