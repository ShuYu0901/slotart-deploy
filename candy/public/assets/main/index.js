System.register("chunks:///_virtual/LoadingManager.ts",["./rollupPluginModLoBabelHelpers.js","cc","./playerBalance_temp.ts"],(function(e){var n,r,t,a,o,c,s,i,u,l,p,f,h;return{setters:[function(e){n=e.applyDecoratedDescriptor,r=e.inheritsLoose,t=e.initializerDefineProperty,a=e.assertThisInitialized,o=e.asyncToGenerator,c=e.regeneratorRuntime},function(e){s=e.cclegacy,i=e._decorator,u=e.ProgressBar,l=e.assetManager,p=e.Component,f=e.director},function(e){h=e.PlayerDataManager}],execute:function(){var d,g,y,v,B;s._RF.push({},"33c30HcfBxMdYf4YJjQ4Yj7","LoadingManager",void 0);var k=i.ccclass,m=i.property;e("LoadingManager",(d=k("LoadingManager"),g=m(u),d((B=n((v=function(e){function n(){for(var n,r=arguments.length,o=new Array(r),c=0;c<r;c++)o[c]=arguments[c];return n=e.call.apply(e,[this].concat(o))||this,t(n,"progressBar",B,a(n)),n.playerData=void 0,n.FetchURL="",n}r(n,e);var s=n.prototype;return s.onLoad=function(){var e=o(c().mark((function e(){var n=this;return c().wrap((function(e){for(;;)switch(e.prev=e.next){case 0:return window.parent.postMessage("cocos-loaded","*"),e.next=3,this.getToken();case 3:return e.t0=e.sent,this.playerData={playerToken:e.t0},e.next=7,fetch("config.json").then((function(e){return e.json()})).then((function(e){n.FetchURL=e.FetchURL}));case 7:return e.next=9,this.getPlayerBalance();case 9:this.loadMainBundleAndScene();case 10:case"end":return e.stop()}}),e,this)})));return function(){return e.apply(this,arguments)}}(),s.loadMainBundleAndScene=function(){var e=this,n="mainScene",r="mainScene",t=l.getBundle(n),a=function(n){n.preloadScene(r,(function(n,r){var t=n/r;e.progressBar&&(e.progressBar.progress=t)}),(function(e){e?console.error("場景預載入失敗:",e):n.loadScene(r,(function(e,n){e?console.error("切換場景失敗:",e):function(e){f.runScene(e)}(n)}))}))};t?a(t):l.loadBundle(n,(function(e,n){e?console.error("載入 bundle 失敗:",e):a(n)}))},s.getToken=function(){var e=o(c().mark((function e(){var n,r;return c().wrap((function(e){for(;;)switch(e.prev=e.next){case 0:return n=window.location.hash,r=n?n.replace("#",""):"",e.abrupt("return",r);case 3:case"end":return e.stop()}}),e)})));return function(){return e.apply(this,arguments)}}(),s.getPlayerBalance=function(){var e=o(c().mark((function e(){var n,r,t;return c().wrap((function(e){for(;;)switch(e.prev=e.next){case 0:return n=this.FetchURL+"/api/player/getBalance",e.prev=1,e.next=4,fetch(n,{method:"POST",mode:"cors",headers:{"Content-Type":"application/json"},body:JSON.stringify({player_token:this.playerData.playerToken})});case 4:return r=e.sent,e.next=7,r.json();case 7:t=e.sent,h.getInstance().balance=t.balance,h.getInstance().token=this.playerData.playerToken,e.next=15;break;case 12:e.prev=12,e.t0=e.catch(1),console.error("獲取玩家餘額失敗:",e.t0);case 15:case"end":return e.stop()}}),e,this,[[1,12]])})));return function(){return e.apply(this,arguments)}}(),n}(p)).prototype,"progressBar",[g],{configurable:!0,enumerable:!0,writable:!0,initializer:function(){return null}}),y=v))||y));s._RF.pop()}}}));

System.register("chunks:///_virtual/main",["./LoadingManager.ts","./playerBalance_temp.ts"],(function(){return{setters:[null,null],execute:function(){}}}));

System.register("chunks:///_virtual/playerBalance_temp.ts",["cc"],(function(n){var e;return{setters:[function(n){e=n.cclegacy}],execute:function(){e._RF.push({},"6ae7fBVcK9DZrHARymej7uc","playerBalance_temp",void 0),n("PlayerDataManager",function(){function n(){this.balance=0,this.token=""}return n.getInstance=function(){return this._instance||(this._instance=new n),this._instance},n}())._instance=void 0,e._RF.pop()}}}));

(function(r) {
  r('virtual:///prerequisite-imports/main', 'chunks:///_virtual/main'); 
})(function(mid, cid) {
    System.register(mid, [cid], function (_export, _context) {
    return {
        setters: [function(_m) {
            var _exportObj = {};

            for (var _key in _m) {
              if (_key !== "default" && _key !== "__esModule") _exportObj[_key] = _m[_key];
            }
      
            _export(_exportObj);
        }],
        execute: function () { }
    };
    });
});