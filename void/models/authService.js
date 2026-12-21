/**
 * 驗證玩家 Token
 * @param {string} token - 玩家傳來的 token (MVP 階段先用 socket.id 頂替)
 * @returns {string | null} 回傳 player_id，若無效則回傳 null
 */
function verifyToken(token) {

    // !正式上線前需要修改為合理的驗證方式 (例如 JWT 解密或查資料庫)

    if (!token) {
        console.error("❌ 無效的token");
        return null;
    } else {
        // MVP 階段直接把 token 當作 player_id
        // console.log(`✅ 驗證成功，玩家 ID: ${token}`);
        let player_id = token; 
        return player_id;
    }
    
}

module.exports = { verifyToken };