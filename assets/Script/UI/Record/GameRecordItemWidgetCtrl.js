cc.Class({
    extends: cc.Component,

    properties: {
        gameTimeLabel: cc.Label,
        gameName: cc.Label,
        roomID: cc.Label,
        avatar: cc.Sprite,
        winScore: cc.Label,
    },

    start () {

    },

    initWidget(gameRecord, type){
        // ========== 防御 gameRecord 空值 / 字段缺失 ==========
        if (!gameRecord) {
            cc.warn('[GameRecordItemWidgetCtrl] initWidget called with null/undefined gameRecord');
            this.gameRecord = null;
            this.bigWinUidArr = [];
            this.type = type || null;
            return;
        }

        if (gameRecord.gameType === Global.Enum.gameType.NN){
            this.gameName.string = "牛牛";
        } else if (gameRecord.gameType === Global.Enum.gameType.SZ){
            this.gameName.string = "赢三张";
        } else if (gameRecord.gameType === Global.Enum.gameType.PDK){
            this.gameName.string = "跑得快";
        } else if (gameRecord.gameType === Global.Enum.gameType.SG){
            this.gameName.string = "三公";
        } else if (gameRecord.gameType === Global.Enum.gameType.ZNMJ){
            this.gameName.string = "红中麻将";
        } else if (gameRecord.gameType === Global.Enum.gameType.DGN){
            this.gameName.string = "斗公牛";
        } else {
            // ========== PDK 独立端兜底: 未知/空 gameType (脏数据/跨工程错误) → 归位"跑得快" ==========
            this.gameName.string = "跑得快";
            gameRecord.gameType = Global.Enum.gameType.PDK;
        }

        // ===== createTime 容错: Date.format 扩展可能缺失 =====
        try {
            if (gameRecord.createTime != null && gameRecord.createTime !== '') {
                var d = new Date(gameRecord.createTime);
                if (this.gameTimeLabel) {
                    if (d && typeof d.format === 'function') {
                        this.gameTimeLabel.string = "时间：" + d.format("yy-MM-dd hh:mm:ss");
                    } else {
                        function pad(n){return n<10 ? '0'+n : ''+n;}
                        var yy = String(d.getFullYear()).slice(-2);
                        this.gameTimeLabel.string = '时间：' + yy + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate())
                            + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
                    }
                }
            } else if (this.gameTimeLabel) {
                this.gameTimeLabel.string = '时间：—';
            }
        } catch (e) {
            cc.warn('[GameRecordItemWidgetCtrl] format createTime fail:', e, 'raw=', gameRecord.createTime);
            if (this.gameTimeLabel) this.gameTimeLabel.string = '时间：—';
        }
        if (this.roomID) {
            // ========== 房号兼容: 服务端 json 标签为 roomId (小写d), 历史字段为 roomID (大写D) ==========
            // 之前只读 roomID 导致服务端返回的 roomId 取不到, 房号一直显示空白.
            var roomNo = (gameRecord.roomID != null && gameRecord.roomID !== '') ? gameRecord.roomID : gameRecord.roomId;
            this.roomID.string = "房号:" + (roomNo != null ? roomNo : '');
        }

        let bigWinScore = 0;
        let userList = Array.isArray(gameRecord.userList) ? gameRecord.userList : [];
        for (let i = 0; i < userList.length; ++i){
            let user_i = userList[i];
            if (!user_i) continue;
            let s = (typeof user_i.score === 'number') ? user_i.score :
                ((typeof user_i.score === 'string' && user_i.score !== '') ? parseInt(user_i.score,10) : 0);
            if (s > bigWinScore) bigWinScore = s;
        }
        let bigWinUidArr = [];
        for (let i = 0; i < userList.length; ++i){
            let user_i = userList[i];
            if (!user_i) continue;
            let s = (typeof user_i.score === 'number') ? user_i.score :
                ((typeof user_i.score === 'string' && user_i.score !== '') ? parseInt(user_i.score,10) : 0);
            if (s === bigWinScore){
                bigWinUidArr.push(user_i.uid);
            }
        }
        // ========== 只显示自己的记录: 头像/得分取当前玩家条目, 不再显示"大赢家"(其他玩家)的数据 ==========
        // uid 归一化为字符串比较 (服务端 detail.uid 序列化为字符串, UserModel.uid 可能为 number)
        var myUid = (Global && Global.UserModel && Global.UserModel.uid != null) ? String(Global.UserModel.uid) : '';
        var myUser = null;
        if (myUid !== '') {
            for (let m = 0; m < userList.length; ++m){
                let u_m = userList[m];
                if (u_m && u_m.uid != null && String(u_m.uid) === myUid) { myUser = u_m; break; }
            }
        }
        // 头像/得分: 找不到自己的条目时显示占位, 绝不显示其他玩家数据
        if (myUser) {
            var hasValidAvatar = !!(myUser.avatar && typeof myUser.avatar === 'string' && myUser.avatar.length > 0);
            if (this.avatar && hasValidAvatar) {
                try { Global.CCHelper.updateSpriteFrame(myUser.avatar, this.avatar); }
                catch (e) { cc.warn('[GameRecordItemWidgetCtrl] my avatar load fail:', e); }
            }
            if (this.winScore) {
                var s2 = (typeof myUser.score === 'number') ? myUser.score :
                    ((typeof myUser.score === 'string' && myUser.score !== '') ? parseInt(myUser.score,10) : 0);
                if (isNaN(s2)) s2 = 0;
                this.winScore.string = String(s2);
            }
        } else {
            if (this.avatar) { this.avatar.spriteFrame = null; }
            if (this.winScore) { this.winScore.string = '—'; }
        }

        this.gameRecord = gameRecord;
        this.bigWinUidArr = bigWinUidArr;
        this.type = type;
    },

    onBtnClick(){
        if (!this.gameRecord) {
            cc.warn('[GameRecordItemWidgetCtrl] onBtnClick but gameRecord is null, skip open detail');
            return;
        }
        Global.DialogManager.createDialog("UI/Record/GameRecordDetailDialog", {
            gameRecord: this.gameRecord,
            bigWinUidArr: this.bigWinUidArr
        });
    }
});
