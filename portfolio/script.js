
var iframeContainer = $(".iframeContainer");
const hash = window.location.hash;
const urlParams = new URLSearchParams(hash.substring(1));
let gameToken = urlParams.get("token") || "";

//!這邊測試用，把gameToken轉成一個隨機的字串
if (!gameToken) {
    gameToken = Math.random().toString(36).substring(2, 15);
} else {
}

var gameName = urlParams.get("game") || "defaultGame";

$(".playBtn").on("click", function() {
    
    if ($("#gameFrame").length === 0) {
        $(".iframeWrapper").css("width", "100%");
        // 遊戲放在各自的雲端伺服器上（games.json 的 url），沒有 url 就用本站同名資料夾
        fetch('./games.json').then(r => r.json()).then(games => {
            const g = games.find(x => x.gameName === gameName);
            const src = (g && g.url) ? g.url : `./${gameName}/index.html`;
            $(".iframeWrapper").append(`<iframe id="gameFrame" src="${src}#token=${gameToken}"></iframe>`);
            isLandscape(); // iframe 是非同步加進來的，要在這之後才套用尺寸/縮放
            setTimeout(() => $("#gameFrame").css("opacity", "1"), 200);
        });
    }
    iframeContainer.css("height","80vh").css("width", "100vw");
    setTimeout(() => {
        iframeContainer
            .css("transition-duration", "0s")
            .css("background-image","url('./Background_MG_blur.png')");
        $("#gameFrame").css("opacity", "1");
        
    },200);
    
    $(this).hide();
    isLandscape();
});

$(window).on("resize", function() {
    if($("#gameFrame").length != 0) {
        isLandscape();
    }
});

function isLandscape() {
    const vw = window.innerWidth;
    const vh = window.visualViewport.height;
    $("#gameFrame")
        .css("height", vh  + "px")
        .css("max-width:", vh * 0.5625 + "px")
        .css("width", vw + "px");
    if ((vw / vh) > 0.5625) {
        $("#gameFrame").css("scale", "0.8").css("margin-top", -0.1*vh+"px");
        iframeContainer.css("height","80vh");
    } else {
        $("#gameFrame").css("scale", "1");
        iframeContainer.css("height","100vh");
    }

    if(vw < 680) {
         $("li").css("display","none")
            .css("opacity","0")
        $(".menu-items").css("height","0px")
    }else{
        $("li").css("display","block")
            .css("opacity","1")
        $(".menu-items").css("height","fit-content")
    }
}

let observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
        $('.header').css("background-color", "rgba(0, 0, 0, 0.5)");
    } else {
        $('.header').css("background-color", "black");
    }
}, { threshold: 0 });

observer.observe(document.querySelector('#triggerAnchor'));
var isMenuOpen = false;

function toggleMenu() {
    isMenuOpen = !isMenuOpen;
    if(isMenuOpen) {
        const $menuItems = $(".menu-items");
        $("li", $menuItems).css({
            display: "block"
        });
        $menuItems.css("height", "0px");
        const originalHeight = $menuItems.prop("scrollHeight");
        $menuItems
            .css("height", originalHeight + "px")
        setTimeout(() => {
            $("li").css("opacity","1");
        }, 100);

    }else{
        $("li").css("opacity","0")
        $(".menu-items").css("height","0px")
        setTimeout(() => {
            $("li").css("display","none");
        }, 200);
    }
    
}

if($(".gamesLayoutSection").length > 0) {
    fetch('./games.json')
    .then(response => response.json())
    .then(games => {
        const $layout = $('.gamesLayoutSection');
        $layout.empty();
        // If games is not an array, try to get the array from a property or use Object.values
        const gamesArray = Array.isArray(games) ? games : (games.games ? games.games : Object.values(games));
        gamesArray.forEach(game => {
            const $block = $(`<div class="block" id="${game.gameName}" style="background-image: url('${game.gameName}/${game.thumbnail}')"></div>`);
            $layout.append($block);
            $block.on("click", function() {
                gameName = game.gameName;
                window.location.href = `./game.html#game=${game.gameName}`;
            });
        });
    });
}


if(window.location.pathname.endsWith("game.html")){
    $("title").text(`Slot Art - ${gameName}`);
    fetch('./games.json')
    .then(response => response.json())
    .then(games => {
        // Find the game object matching the current gameName
        const gamesArray = Array.isArray(games) ? games : (games.games ? games.games : Object.values(games));
        const game = gamesArray.find(g => g.gameName === gameName);
        if (game !== undefined) {
            // 免費主機閒置會休眠：一進遊戲頁就先叫醒後端，按 Play 時就不用等那麼久
            if (game.url) { fetch(new URL("/health", game.url), { mode: "no-cors" }).catch(() => {}); }
            $(".rtp").text(`${game.rtp}`);
            $(".volatility").text(`${game.volatility}`.toUpperCase());
            $(".volatilityDes").text(`${game.volatility}`);
            $(".maxWin").text(`${game.maxWin}`);
            $(".gameType").text(`${game.gameType}`);
            $(".platform").text(`${game.platform}`);
            $(".reelConfiguration").text(`${game.reelConfiguration}`);
            $(".numOfLinesWays").text(`${game.numOfLinesWays}`);
            $(".hitFrequency").text(`${game.hitFrequency}`);
            $(".maxWinDescripe").text(`${game.maxWinDescripe}`);
        }
    });
}
// Handle contact form submission
$("button[type='submit']").on("click", function(e) {
    e.preventDefault();

    const form = $("form")[0];
    const formData = new FormData(form);
    const submitButton = $(this);
    submitButton.prop("disabled", true); // 避免重複送出

    // 勾選框驗證
    if ($(".clickBox").is(":checked") === false) {
        alert("Please agree to the terms and conditions.");
        submitButton.prop("disabled", false);
        return;
    }

    // 欄位驗證
    const name = (formData.get("name") || "").trim();
    const email = (formData.get("email") || "").trim();
    const subject = (formData.get("subject") || "").trim();
    const message = (formData.get("message") || "").trim();

    if (!name || !email || !subject || !message) {
        alert("Please fill in all required fields.");
        submitButton.prop("disabled", false);
        return;
    }

    // 簡單 email 格式檢查
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
        alert("Please enter a valid email address.");
        submitButton.prop("disabled", false);
        return;
    }

    // 送出資料
    fetch("https://formspree.io/f/xwpbrdrq", {
        method: "POST",
        headers: {
            "Accept": "application/json"
        },
        body: formData
    })
    .then(response => {
        if (response.ok) {
            alert("Email sent successfully!");
            form.reset();
        } else {
            return response.json().then(data => {
                // Formspree 可能會回傳錯誤訊息
                alert(data.error || "Failed to send email.");
            });
        }
    })
    .catch(() => {
        alert("Error sending email.");
    })
    .finally(() => {
        submitButton.prop("disabled", false);
    });
});
