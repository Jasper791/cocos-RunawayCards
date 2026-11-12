let roomProto         = require('../../API/RoomProto');
let gameProto         = require('./PDKProto');
let roomAPI           = require('../../API/RoomAPI');
let gameLogic         = require('./PDKGameLogic');
let enumeration       = require('../../Constant/enumeration');
var RoomMessageRouter = 'game.gameHandler.roomMessageNotify';
var GameMessageRouter = 'game.gameHandler.gameMessageNotify';

// 轮到自己时, 自己上一手出牌上移的距离 (像素, Cocos y 轴向上为正).
// 110: 越过 不出/提示/出牌 按钮行, 可按实际界面微调.
// 注意: cc.Class 里不能直接写非函数成员(会报 Unknown type), 所以放在模块级常量.
const SELF_OUT_CARD_RAISE_Y = 110;

// 414 操作被拒回执 (GameOpRejectPush, 后端 2026-11-06 新增, 只推给操作发起人).
// 建议在 PDKProto.js 里补 GAME_OP_REJECT_PUSH = 414, 这里先带兜底值.
const GAME_OP_REJECT_PUSH = gameProto.GAME_OP_REJECT_PUSH || 414;

cc.Class({
    extends: cc.Component,

    properties: {
		bureauLabel: cc.Label,
        handCardWidgetCtrl: require('PDKHandCradWidgetCtrl'),
        operationBtnWidgetCtrl: require('PDKOperationBtnWdigetCtrl'),
        cardCountLabelArr: [cc.Label],
        showTipNodeArr: [cc.Node],
        showOutCardNodeArr: [cc.Node],
        clockPosNodeArr: [cc.Node],
        alertAnimationNodeArr: [cc.Node],
        showHandCardNode: [cc.Node],
        nicknameLabelArr: [cc.Label],
		offlineNodeArr: [cc.Node],
		msgTextNodeArr: [cc.Node],
        goldLabelArr: [cc.Label],
        userIconSpriteArr: [cc.Sprite],
        showOutCardWidgetPrefab: cc.Prefab,
        showHandCardWidgetPrefab: cc.Prefab,
        clockWidgetPrefab: cc.Prefab,

        cardNode: cc.Node,
        shunziAnimationPrefab: cc.Prefab,
        zhandanAnimationPrefab: cc.Prefab,
        animationNode: cc.Node,

        roomIDLabel: cc.Label,

        nextWarnTipNode: cc.Node,

        winScoreLabelArr: [cc.Label],
        loseScoreLabelArr: [cc.Label],
		chatAnim:          cc.Prefab,
		chuntianPrefab:    cc.Prefab,
    },

    onLoad: function () {
        this.gameInited = false;

        this.myChairID = -1;
        this.roomID = "";

        this.handCardWidgetCtrl.initWidget();

        this.turnCardDataArr = [];

        this.roomUserInfoArr = [null, null, null];


        Global.MessageCallback.addListener('RoomMessagePush', this);
        Global.MessageCallback.addListener('GameMessagePush', this);
        Global.MessageCallback.addListener('ReConnectSuccess', this);
        Global.MessageCallback.addListener('GAME_EVENT', this);
        Global.MessageCallback.addListener('UpdateGameBg', this);
		Global.MessageCallback.addListener('UpdateGameCardBg', this);
		Global.MessageCallback.addListener('SettingRequestExitGame', this);
        
        // 获取场景
        this.scheduleOnce(function () {
            roomAPI.roomMessageNotify(roomProto.getRoomSceneInfoNotify());
        }, 0.2);

		this.updateBgSprite();
		this.updateCard0Node();
		if (cc.sys.localStorage.getItem('gameMusic') == "gameMusic2") {
			Global.AudioManager.startPlayBgMusic("Game/Common/Audio/game_bg_2");
		}
		else {
			Global.AudioManager.startPlayBgMusic("Game/Common/Audio/game_bg_1");
		}
		// ========== 需求: 玩家剩 1 张牌时警报必须立刻播报 ==========
		// 原问题: playSound 每次走 loadRes 异步加载+解码, 首次触发时音频还没就绪,
		//        出现"局都打完了警报语音才响". 此处在进房时预热男女两个警报音频缓存.
		let preloads = ['Game/PaoDeKuai/Sound/Man/Man_baojing1', 'Game/PaoDeKuai/Sound/Woman/Woman_baojing1'];
		for (let p of preloads) {
			cc.loader.loadRes(p, function () {}); // 仅预热 cc.loader 缓存, 不播放
		}
		// ========== 修复: 房间内表情显示延迟 ==========
		// 原问题: 收到表情时才异步加载资源, 气泡背景框先显示, 约 1 秒后表情才出现.
		// 此处进房时预加载全部聊天表情资源(含动态表情序列帧), 之后收到表情命中缓存, 基本瞬时显示.
		this._preloadChatEmotion();
    },

	// 预加载聊天表情资源 (进房时调用一次)
	_preloadChatEmotion: function () {
		if (Global._chatEmotionPreloaded) { return; }
		Global._chatEmotionPreloaded = true;
		let t0 = Date.now();
		cc.loader.loadResDir('Chat/Emotion', function (err, res) {
			cc.log('[PDK] 表情预加载完成 err=' + err + ' count=' + (res ? res.length : 0) + ' cost=' + (Date.now() - t0) + 'ms');
			if (err) { Global._chatEmotionPreloaded = false; } // 失败允许下次重试
		});
		// 动态大表情(vipEmoj)体积更大, 同样预热; 目录不存在时忽略报错
		cc.loader.loadResDir('Chat/vipEmoj', function () {});
	},

	// 判断表情节点的资源是否已就绪 (有 Sprite 则要求 spriteFrame 已设置; 有 Animation 则要求 clip 已加入)
	_isEmotionReady: function (n) {
		if (!n || !n.isValid) { return false; }
		let sprites = n.getComponentsInChildren(cc.Sprite);
		for (let sp of sprites) {
			if (!sp.spriteFrame) { return false; }
		}
		let anims = n.getComponentsInChildren(cc.Animation);
		for (let an of anims) {
			if (an.getClips().length === 0) { return false; }
		}
		return true;
	},

	updateCard0Node: function () {
		let cardbg = cc.sys.localStorage.getItem('cardBg');
		let url = 'Game/Common/card_back_0';
		if (cardbg == 'cardBg1') {
			url = 'Game/Common/card_back_0';
		}
		else if (cardbg == 'cardBg2') {
			url = 'Game/Common/card_back_1';
		}
		else if (cardbg == 'cardBg3') {
			url = 'Game/Common/card_back_2';
		}
		else if (cardbg == 'cardBg4') {
			url = 'Game/Common/card_back_3';
		}
		Global.CCHelper.updateSpriteFrame(url, this.cardNode.getComponent(cc.Sprite));
		let rightCardCount = cc.find('Head2/rightCardCount', this.node);
		Global.CCHelper.updateSpriteFrame(url, rightCardCount.getComponent(cc.Sprite));
		let leftCardCount = cc.find('Head3/leftCardCount', this.node);
		Global.CCHelper.updateSpriteFrame(url, leftCardCount.getComponent(cc.Sprite));
	},

    onDestroy: function () {
        Global.MessageCallback.removeListener('RoomMessagePush', this);
        Global.MessageCallback.removeListener('GameMessagePush', this);
        Global.MessageCallback.removeListener('ReConnectSuccess', this);
        Global.MessageCallback.removeListener('GAME_EVENT', this);
        Global.MessageCallback.removeListener('UpdateGameBg', this);
		Global.MessageCallback.removeListener('UpdateGameCardBg', this);
		Global.MessageCallback.removeListener('SettingRequestExitGame', this);
    },

	enterHall: function (reason) {
		// 【诊断】记录是谁触发了回大厅 (排查"开局/结算时跳大厅又跳回房间")
		console.warn('[PDK] enterHall reason=' + reason + ' curBureau=' + this.curBureau + '/' + (this.gameRule && this.gameRule.bureau)
			+ ' hasAllResultFunc=' + !!this.showPDKAllResultFuc + '\n' + new Error().stack);
		// 注意: 此处不能用 !this.gameInited 做 return 守卫.
		// - USER_LEAVE_ROOM_PUSH 到来时, Model 可能已经调用 onDestroy() 或被其他逻辑改了 gameInited
		// - onExitClick 用户主动点返回大厅后, 也可能因顺序问题卡在 gameInited=false, 永远停留在 loading 圈
		let isUnionCreate = false;
		try {
			isUnionCreate = !!(this.roomCreatorInfo && this.roomCreatorInfo.creatorType == Global.Enum.roomCreatorType.UNION_CREATE);
		} catch(e) {}
		var unionID = null;
		try { unionID = this.roomCreatorInfo && this.roomCreatorInfo.unionID; } catch(e) {}
		// 标记已回大厅: 总结算弹窗若还在异步加载中, 加载完成后据此自行销毁 (见 showPDKAllResultFuc 回调)
		this._hallEntered = true;
		this._allResultShowing = false;
		// 先移除 loading 圈, 防止 destroy 自身失败后界面继续卡死
		Global.DialogManager.removeLoadingCircle();
		// 【修复】返回大厅前必须先关闭总结算弹窗(PDKAllResult), 否则弹窗残留在大厅上方,
		// 大厅里会出现多余的"返回大厅/微信分享"按钮
		this._closeAllPopupDialogs();
		try { Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKMainDialog'); } catch(e) {}
		if (isUnionCreate) {
			Global.DialogManager.createDialog("UI/Union/UnionMain/UnionMainDialog", {unionID: unionID});
		}
		else {
			Global.DialogManager.createDialog('UI/Hall/HallDialog', null, function () {
				try {
				} catch(e) {}
				// 大厅加载完成后再兜底清一次, 处理回大厅过程中才加载完的弹窗
				this._closeAllPopupDialogs();
				Global.DialogManager.removeLoadingCircle();
			}.bind(this));
		}
	},

	// 关闭总结算弹窗
	_closeAllResultDialog: function () {
		try {
			if (Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKAllResult')) {
				Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKAllResult');
			}
		} catch(e) {}
	},

	// 返回大厅时需要关闭的所有弹窗 (游戏内可能叠在上面的弹窗都列在这里, 新增弹窗请补充到此列表)
	_closeAllPopupDialogs: function () {
		let dialogs = [
			'Game/DismissNode',                  // 解散房间投票弹窗 (截图中残留在大厅的就是它)
			'Game/PaoDeKuai/PDKAllResult',       // 总结算
			'Game/PaoDeKuai/PDKResultDialog',    // 单局结算
			'UI/Setting/SettingDialog',          // 设置
			'GameCommon/GameRule/GameRuleDialog',// 玩法规则
			'Game/RuleNode',                     // 规则
			'Chat/HeadDetail',                   // 玩家详情
		];
		for (let path of dialogs) {
			try {
				if (Global.DialogManager.isDialogExit(path)) {
					Global.DialogManager.destroyDialog(path);
				}
			} catch(e) {}
		}
		// 【修复】DialogManager 登记丢失(重复创建/destroyAllDialog)时, 弹窗节点会成为"孤儿"留在场景里,
		// 按路径销毁会报 "destroy dialog not exist". 这里直接按组件名扫描场景兜底销毁.
		for (let cname of ['PDKResultDialog', 'PDKAllResult']) {
			try {
				let comps = cc.director.getScene().getComponentsInChildren(cname);
				for (let c of comps) {
					if (c && c.node && c.node.isValid) { c.node.destroy(); }
				}
			} catch(e) {}
		}
		// 确认框/提示框/loading 圈
		try { Global.DialogManager.removeLoadingCircle(); } catch(e) {}
	},

	// 【修复】服务端 409/411 不带整局汇总(userArray)时, 客户端按每局结算(407)自行累计, 用于拼总结算.
	// 每个座位: 总得分 / 单局最高分 / 炸弹数 / 胜场 / 败场. 以 curBureau 去重, 重复收到同一局不会重复累计.
	_accumRoundStats: function (r) {
		if (!r || !r.nicknameArr) return;
		if (this._statsBureauKey === this.curBureau) return;
		this._statsBureauKey = this.curBureau;
		let st = this._roundStats = this._roundStats || [];
		for (let i = 0; i < r.nicknameArr.length; ++i) {
			if (r.nicknameArr[i] == null) continue;
			let s = st[i] = st[i] || { nickname: '', avatar: '', winScore: 0, singleMaxScore: 0, boomCount: 0, winCount: 0, loseCount: 0 };
			s.nickname = r.nicknameArr[i];
			s.avatar = (r.headArr && r.headArr[i]) || s.avatar;
			let g = (r.winArr && r.winArr[i] != null) ? Number(r.winArr[i]) : 0;
			s.winScore += g;
			if (g > s.singleMaxScore) s.singleMaxScore = g;
			s.boomCount += (r.bombCountArr && r.bombCountArr[i]) || 0;
			if (r.winChairID === i) s.winCount++; else s.loseCount++;
		}
	},

	_buildUserArrayFromStats: function () {
		let st = this._roundStats;
		if (!st) return null;
		let arr = [];
		for (let i = 0; i < st.length; ++i) { if (st[i]) arr.push(st[i]); }
		return arr.length > 0 ? arr : null;
	},

	// 用 409 的数据构造总结算回调 (若 411 已构造过则不覆盖)
	_buildAllResultFromGameEnd: function (endData) {
		if (this.showPDKAllResultFuc || this._hallEntered || this._allResultShowing) return;
		if (!endData) return;
		let userArray = Array.isArray(endData.result) ? endData.result
			: (endData.result && Array.isArray(endData.result.userArray) ? endData.result.userArray : null);
		if (!userArray) {
			// 409 的 result 是单局结算对象(无 userArray): 若 407 还没到, 先把它计入累计, 再用累计数据拼总结算
			if (endData.result && endData.result.nicknameArr) { this._accumRoundStats(endData.result); }
			userArray = this._buildUserArrayFromStats();
			if (userArray) {
				console.warn('[PDK] 409 无汇总数据, 使用客户端累计的每局统计构造总结算(建议服务端补发 userArray)');
			}
		}
		if (!userArray) {
			console.warn('[PDK] 409 的 result 不是数组, 且无本地累计数据, 无法构造总结算, 请检查服务端数据结构');
			return;
		}
		let data = {
			userArray: userArray,
			creator: endData.creater,
			winMost: endData.winMost,
			loseMost: endData.loseMost,
			reason: enumeration.gameRoomDismissReason.BUREAU_FINISHED,
			roomDismissReason: enumeration.gameRoomDismissReason.BUREAU_FINISHED,
			isUnionCreate: !(this.roomCreatorInfo && this.roomCreatorInfo.creatorType == Global.Enum.roomCreatorType.USER_CREATE),
			isBureauFull: true,
			fromGameEnd: true,   // PDKAllResult 点返回时据此通知服务端离房, 避免被大厅重新拉回房间
			enterHall: this.enterHall.bind(this),
			myChairID: this.myChairID,
		};
		this.showPDKAllResultFuc = () => {
			this.showPDKAllResultFuc = null;
			if (this._hallEntered) return;
			this._allResultShowing = true;
			Global.DialogManager.createDialog('Game/PaoDeKuai/PDKAllResult', data, function () {
				Global.DialogManager.removeLoadingCircle();
				if (this._hallEntered) this._closeAllResultDialog();
			}.bind(this));
		};
	},

	// 【修复】场景信息(418)处理完后: ① 重放 gameInited=false 期间缓存的结算/解散消息;
	// ② 识别"整局已打完但本实例没收到总结算"(被拉回房间的新实例), 尽量补弹总结算.
	_onSceneReady: function (sceneData) {
		let q = this._pendingGameMsgs;
		this._pendingGameMsgs = null;
		if (q && q.length > 0) {
			console.warn('[PDK] 重放缓存的游戏消息 count=' + q.length);
			for (let m of q) {
				try { this.messageCallbackHandler('GameMessagePush', m); } catch (e) { console.error('[PDK] replay err', e); }
			}
		}
		try {
			let gd = sceneData && sceneData.gameData;
			let rule = sceneData && sceneData.gameRule;
			if (!gd || !rule || this._hallEntered || this._allResultShowing) return;
			let finished = (gd.curBureau == rule.bureau) && gd.gameStatus !== gameProto.gameStatus.OUT_CARD;
			if (!finished || this.showPDKAllResultFuc) return;
			// 后端若在 418 gameData 里带了总结算数据 (allResult: 同 GAME_DISMISS_PUSH 的 data), 直接补弹
			if (gd.allResult && gd.allResult.userArray) {
				let data = gd.allResult;
				data.isUnionCreate = !(this.roomCreatorInfo && this.roomCreatorInfo.creatorType == Global.Enum.roomCreatorType.USER_CREATE);
				data.isBureauFull = true;
				data.enterHall = this.enterHall.bind(this);
				data.roomDismissReason = data.reason;
				data.myChairID = this.myChairID;
				this._allResultShowing = true;
				Global.DialogManager.createDialog('Game/PaoDeKuai/PDKAllResult', data, function () {
					Global.DialogManager.removeLoadingCircle();
					if (this._hallEntered) this._closeAllResultDialog();
				}.bind(this));
				return;
			}
			// 本地有累计统计: 直接拼总结算补弹
			let _ua = this._buildUserArrayFromStats();
			if (_ua) {
				let _d = {
					userArray: _ua,
					reason: enumeration.gameRoomDismissReason.BUREAU_FINISHED,
					roomDismissReason: enumeration.gameRoomDismissReason.BUREAU_FINISHED,
					isUnionCreate: !(this.roomCreatorInfo && this.roomCreatorInfo.creatorType == Global.Enum.roomCreatorType.USER_CREATE),
					isBureauFull: true,
					fromGameEnd: true,
					enterHall: this.enterHall.bind(this),
					myChairID: this.myChairID,
				};
				this._allResultShowing = true;
				Global.DialogManager.createDialog('Game/PaoDeKuai/PDKAllResult', _d, function () {
					Global.DialogManager.removeLoadingCircle();
					if (this._hallEntered) this._closeAllResultDialog();
				}.bind(this));
				return;
			}
			// 没有数据: 不自动回大厅(避免 回大厅→被拉回房间 死循环), 显示"返回大厅"按钮让玩家手动离开
			console.warn('[PDK] 整局已结束但无总结算数据, 显示返回大厅按钮');
			cc.find('backhall', this.node).active = true;
			cc.find('ready', this.node).active = false;
		} catch (e) {
			console.error('[PDK] _onSceneReady err', e);
		}
	},

	// joinRoom 失败后拉场景的超时兜底
	_sceneWaitTimeout: function () {
		if (this._hallEntered) return;
		if (this._sceneRecvTime && this._sceneRecvTime >= (this._reconnectT0 || 0)) return; // 场景已回来
		this._autoEnterHall('reconnect-sceneTimeout');
	},

	// 非用户主动触发的回大厅(服务器推送/断线重连等):
	// 总结算弹窗正在显示时不自动跳转, 等玩家在弹窗里点"返回大厅"(会走 enterHall 先关弹窗再回大厅)
	_autoEnterHall: function (reason) {
		let showing = false;
		try { showing = Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKAllResult'); } catch(e) {}
		if (showing || this._allResultShowing) return;
		// 【修复】最后一局已结束/总结算待弹时, 不自动回大厅.
		// USER_LEAVE_ROOM_PUSH 常早于 409 到达, 此时 _allResultShowing 仍为 false, 直接回大厅会让总结算永远弹不出.
		// 改为延后兜底: 3 秒内总结算回调就绪则补弹, 否则才回大厅.
		// 【修复】不再依赖 _bureauPlaying: USER_LEAVE_ROOM_PUSH / 409 常早于 407(单局结算)到达,
		// 此时 _bureauPlaying 仍为 true, 原条件不拦截 → enterHall → _hallEntered=true → 最后一局单局结算被吞.
		let isLastBureau = !!(this.gameRule && this.curBureau == this.gameRule.bureau);
		let resultNotShownYet = isLastBureau && this._resultShownBureau !== this.curBureau;
		let finalPending = !!this.showPDKAllResultFuc || !!this._finalResultHold || resultNotShownYet ||
			(isLastBureau && !this._bureauPlaying);
		if (finalPending && !this._hallEntered) {
			console.warn('[PDK] _autoEnterHall 被拦截(最后一局结算待处理) reason=' + reason);
			this.unschedule(this._finalResultFallback);
			this.scheduleOnce(this._finalResultFallback, 3);
			return;
		}
		this.enterHall(reason || 'autoEnterHall');
	},

    messageCallbackHandler: function(router, msg) {
        if (router === 'SettingRequestExitGame') {
            this.onSettingRequestExit();
            return;
        }
        if(router === 'RoomMessagePush') {
            if(msg.type === roomProto.USER_LEAVE_ROOM_RESPONSE) {
                if(msg.data.chairID === this.myChairID) {
                    Global.DialogManager.removeLoadingCircle();
                }
            }
			else if(msg.type === roomProto.OTHER_USER_ENTRY_ROOM_PUSH) {
                if(!this.gameInited) return;
                // 设置信息
                this.onUserEntryRoom(msg.data.roomUserInfo);
				// this.verifyZuobi(msg.data.roomUserInfo);
            }
			else if(msg.type === roomProto.USER_LEAVE_ROOM_PUSH) {
                if(!this.gameInited) return;
                // 删除用户信息
                this.onUserLeaveRoom(msg.data.roomUserInfo);
            }
			else if(msg.type === roomProto.USER_READY_PUSH) {
                if(!this.gameInited) return;
                // 用户准备
                // 【后端改动#1】401 新增 auto 字段: auto===true 表示服务端代准备(跨局托管局末自动准备).
                // 不管是不是自己点的, 收到 401 都同步本地准备状态 (onUserReady 内部会隐藏准备按钮).
                this.onUserReady(msg.data.chairID, msg.data.auto === true);
            }
			else if(msg.type === roomProto.GET_ROOM_SCENE_INFO_PUSH){
				this._sceneRecvTime = Date.now();
                this.roomIDLabel.string = "房号：" + msg.data.roomID;
				this.roomID = msg.data.roomID;
				this.roomCreatorInfo = msg.data.roomCreatorInfo;
				if (msg.data.gameRule.maxPlayerCount == 2) {
					this.setTwoPlayerHeadPos();
				}
                this.gameInit(msg.data.roomUserInfoArr, msg.data.gameData, msg.data.gameRule);
				if (msg.data.gameData.firstChairID != null) {
					this.setBanker(msg.data.gameData.firstChairID);
				}
				this._onSceneReady(msg.data);
            }
			else if (msg.type === roomProto.ROOM_USER_INFO_CHANGE_PUSH){
				if(!this.gameInited) return;
				let changeUidStr = (msg.data && msg.data.changeInfo && msg.data.changeInfo.uid != null)
					? String(msg.data.changeInfo.uid) : null;
				if (changeUidStr == null) return;
                for (let i = 0; i < this.roomUserInfoArr.length; ++i){
                    let user = this.roomUserInfoArr[i];
                    if (user && user.userInfo && String(user.userInfo.uid) === changeUidStr){
						for (let key in msg.data.changeInfo) {
							user.userInfo[key] = msg.data.changeInfo[key];
						}
						// 头像/昵称/金币/离线态 + 房主角标整体刷新, 防止只写数据不画界面
						try { this.onUserEntryRoom(user); } catch (e) {
							console.error('[PDKMainDialog.ROOM_USER_INFO_CHANGE_PUSH] refresh UI err chairID='+i, e);
						}
						try { this.refreshRoomUserUI(); } catch (e2) {
							console.error('[PDKMainDialog.ROOM_USER_INFO_CHANGE_PUSH] refreshRoomUserUI err:', e2);
						}
                        break;
                    }
                }
				// if (this.curBureau == this.gameRule.bureau) {
					this.updateUserInfo();
				// }
            }
			else if(msg.type === roomProto.ROOM_DISMISS_PUSH) {
				this.askForExitArr = null;
				this.roomDismissReason = msg.data.reason;
			}
			else if(msg.type === roomProto.ASK_FOR_DISMISS_PUSH) {
				let refused = (msg.data.chairIDArr || []).some(function (v) { return v != null && v != true; });
				this.askForExitArr = refused ? null : msg.data.chairIDArr;
				if (this._hallEntered) return; // 已回大厅, 不再弹解散窗口
				if (refused) {
					// 有人拒绝: DismissNode 自己展示拒绝状态并关闭; 这里兜底, 2 秒内一定关掉
					this.scheduleOnce(function () {
						if (Global.DialogManager.isDialogExit('Game/DismissNode')) {
							Global.DialogManager.destroyDialog('Game/DismissNode');
						}
					}, 2);
					return;
				}
				if (!Global.DialogManager.isDialogExit('Game/DismissNode')) {
					msg.data.myChairID = this.myChairID;
					Global.DialogManager.createDialog('Game/DismissNode', msg.data, function (dialog) {
						Global.DialogManager.removeLoadingCircle();
						// 兜底: 弹窗加载期间已回大厅, 立即销毁
						if (this._hallEntered) this._closeAllPopupDialogs();
					}.bind(this));
				}
			}
			else if(msg.type === roomProto.USER_CHAT_PUSH) {
				this.onChat(msg.data.fromChairID, msg.data.toChairID, msg.data.msg);
			}
			else if(msg.type == roomProto.USER_OFF_LINE_PUSH){
				let index = this.getUserChairIndex(msg.data.chairID);
				if (this.offlineNodeArr[index]) this.offlineNodeArr[index].active = true;
			}
			else if(msg.type == roomProto.USER_RECONNECT_PUSH){
				// ========== 修复: 服务端重连时广播 412(room.go UserReconnectPushData), 客户端原无此分支,
				// offline 节点永远亮着不熄灭. 收到重连推送 → 按座位索引熄灭对应玩家的离线图标.
				let index = this.getUserChairIndex(msg.data.chairID);
				if (this.offlineNodeArr[index]) this.offlineNodeArr[index].active = false;
			}
		} else if(router === 'GameMessagePush') {
			if (!this.gameInited) {
				// 【修复】场景信息未回来前, 缓存结算/解散/总结束消息, 场景就绪后重放, 避免错过总结算
				if (msg.type === gameProto.GAME_DISMISS_PUSH ||
					msg.type === gameProto.GAME_END_PUSH ||
					msg.type === gameProto.GAME_RESULT_PUSH) {
					(this._pendingGameMsgs = this._pendingGameMsgs || []).push(msg);
				}
				return;
			}
			if(msg.type === gameProto.GAME_START_PUSH) {
				// 【后端改动#2】405 必须无条件切牌局界面: 局末系统代准备时前端没点过准备, 不能依赖本地"已点准备"状态.
				this._bureauPlaying = true;
				this._resultShownBureau = null;   // 【修复】新局开始重置单局结算去重标记, 避免 curBureau 异常时误吞结算
				if (msg.data && msg.data.curBureau == 1) { this._roundStats = null; this._statsBureauKey = null; }
				this._finalResultHold = false;
				this.unschedule(this._releaseFinalHold);
				this._closeResultDialog();   // 先关结算面板
				this.gameStarted = true;
				this.curBureau = msg.data.curBureau;
				this.bureauLabel.string = '局数：'+msg.data.curBureau+'/'+this.gameRule.bureau;
				this.onGameStart(msg.data.curChairID, msg.data.selfCardArr);
				this.isFirstTurnArray = [true, true, true];
			} 
			else if(msg.type === gameProto.GAME_USER_OUT_CARD_PUSH) {
				this.isFirstTurnArray[msg.data.chairID] = false;
				this.onUserOutCard(msg.data.chairID, msg.data.outCardArr, msg.data.curChairID, msg.data.leftCardCount, msg.data.enablePass, msg.data.handCardArr);
			} 
			else if(msg.type === gameProto.GAME_USER_PASS_PUSH) {
				this.isFirstTurnArray[msg.data.chairID] = false;
				this.onUserPass(msg.data.chairID, msg.data.curChairID, msg.data.isNewTurn, msg.data.enablePass, msg.data.handCardArr);
			}
			else if(msg.type === gameProto.GAME_RESULT_PUSH){
				this.onGameResult(msg.data);
			} 
			else if (msg.type === gameProto.GAME_USER_BOMB_WIN_PUSH){
				this.onUserBombWin(msg.data.chairID, true);
			}
			else if (msg.type === gameProto.GAME_CHAT_PUSH){
				this.onGameChat(msg.data.chairID, msg.data.type, msg.data.msg);
			}
			else if(msg.type == gameProto.GAME_DISMISS_PUSH) {
				// 只有真正的解散原因才回大厅; reason 为 NONE/未知(如解散投票被拒绝)时, 仅关闭解散弹窗, 留在房间
				let _R = enumeration.gameRoomDismissReason;
				let _realDismiss = msg.data && (msg.data.reason === _R.BUREAU_FINISHED
					|| msg.data.reason === _R.USER_DISMISS
					|| msg.data.reason === _R.UNION_OWNER_DISMISS);
				console.log('[PDK GAME_DISMISS_PUSH] reason=', msg.data && msg.data.reason, 'real=', _realDismiss);
				if (!_realDismiss) {
					this.askForExitArr = null;
					try {
						if (Global.DialogManager.isDialogExit('Game/DismissNode')) {
							Global.DialogManager.destroyDialog('Game/DismissNode');
						}
					} catch (e) {}
					Global.DialogManager.removeLoadingCircle();
					return;
				}
				if (msg.data.userArray) {
					msg.data.isUnionCreate = true;
					if (this.roomCreatorInfo && this.roomCreatorInfo.creatorType == Global.Enum.roomCreatorType.USER_CREATE) {
						msg.data.isUnionCreate = false;
					}
					msg.data.isBureauFull = (this.curBureau == this.gameRule.bureau);
					msg.data.enterHall = this.enterHall.bind(this);
					msg.data.roomDismissReason = msg.data.reason;
					msg.data.myChairID = this.myChairID;
					this.showPDKAllResultFuc = () => {
						this.showPDKAllResultFuc = null;
						// 【修复】解散房间时 USER_LEAVE_ROOM_PUSH 紧随其后到达, 此时弹窗 prefab 还在异步加载,
						// isDialogExit 为 false, enterHall 关不掉它, 加载完成后就残留在大厅上方.
						// 这里在"创建请求发出"时就置位, 让 onUserLeaveRoom/_autoEnterHall 等玩家在弹窗里点"返回大厅".
						if (this._hallEntered) return; // 已回大厅, 不再弹出
						this._allResultShowing = true;
						Global.DialogManager.createDialog('Game/PaoDeKuai/PDKAllResult', msg.data, function (dialog) {
							Global.DialogManager.removeLoadingCircle();
							// 兜底: 弹窗加载期间若仍然回到了大厅, 立即销毁, 防止残留在大厅上方
							if (this._hallEntered) this._closeAllResultDialog();
						}.bind(this));
					};
					if (msg.data.reason != enumeration.gameRoomDismissReason.BUREAU_FINISHED) {
						// 手动解散: 不再显示总结算界面, 直接自动回到大厅.
						// (原逻辑: 直接显示总结算, 等玩家点"返回大厅")
						this.showPDKAllResultFuc = null;
						this.enterHall('dismiss-manual');
					}
				}
				else {
					// 【修复】最后一局正常结束(BUREAU_FINISHED)时不能直接回大厅, 否则单局结算被吞
					if (msg.data && msg.data.reason === _R.BUREAU_FINISHED) {
						this._autoEnterHall('dismiss-noUserArray');
					} else {
						this.enterHall('dismiss-noUserArray');
					}
				}
			}
			else if(msg.type == gameProto.GAME_TRUST_PUSH) {
				if (msg.data.chairID == this.myChairID) {
					cc.find('Tuoguan', this.node).active = msg.data.trust;
				}
			}
			else if (msg.type == GAME_OP_REJECT_PUSH) {
				// 【后端改动#4】操作被拒回执: 弹 toast + 回滚本地预操作
				this.onOpRejected(msg.data);
			}
			else if(msg.type == gameProto.GAME_PRETURN_CARDS_PUSH) {
				let logic = cc.find('PreTurnCards', this.node).getComponent('PDKPreTurnCards');
				logic.init(msg.data.list);
			}
			else if (msg.type == gameProto.GAME_END_PUSH) {
				// 房间所有局数结束(达到最大局数), 触发总结算显示
				// (BUREAU_FINISHED 的 GAME_DISMISS_PUSH 已设置 showPDKAllResultFuc 回调, 等此 409 触发)
				// 【修复】服务端 BUREAU_FINISHED 时可能只发 409(带 result/winMost/loseMost/creater), 不发 411,
				// 原代码只靠 411 构造总结算 → 409 到达时没有回调就直接回大厅. 这里用 409 自带数据构造.
				console.warn('[PDK] 409 GAME_END_PUSH data=' + JSON.stringify(msg.data));
				this._buildAllResultFromGameEnd(msg.data);
				// 【修复】409 早于 407 到达时 _finalResultHold 还没置位, 总结算会抢在单局结算前弹出.
				// 最后一局且单局结算尚未展示: 先 hold, 等单局结算展示并关闭后再弹总结算; 3 秒内 407 仍未到则放行.
				if (!this._hallEntered && this.gameRule && this.curBureau == this.gameRule.bureau
					&& this._resultShownBureau !== this.curBureau) {
					this._finalResultHold = true;
					this.unschedule(this._releaseFinalHold);
					this.scheduleOnce(this._releaseFinalHold, 3);
				}
				if (this._finalResultHold) {
					// 单局结算框还在显示/加载: 等玩家关闭后再弹总结算 (见 _checkResultDialogClosed)
				} else if (this.showPDKAllResultFuc) {
					this.showPDKAllResultFuc();
				} else {
					this._autoEnterHall('gameEnd-noAllResultFunc');
				}
			}
		}
		else if(router === 'ReConnectSuccess' || (router == 'GAME_EVENT' && msg == cc.game.EVENT_SHOW)) {
			if(Global.UserModel.isInRoom()) {
				Global.API.hall.joinRoomRequest(this.roomID, function() {
					// 【修复】不再 gameInited=false: 否则场景信息回来前所有 GameMessagePush(含结算/解散/409)被丢弃.
					// gameInit 会用服务端状态整体覆盖, 无需先置 false.
					roomAPI.roomMessageNotify(roomProto.getUserReconnectNotifyData());
					roomAPI.roomMessageNotify(roomProto.getRoomSceneInfoNotify());
				}.bind(this), function () {
					// 【修复】joinRoom 失败(日志里是 code 308)不代表玩家已离房: 牌局进行中、玩家本来就在房间里时,
					// 服务端也会拒绝重复 joinRoom. 原代码一失败就回大厅, 玩家被踢出界面但服务端仍在打牌.
					// 改为: 直接走"重连通知 + 拉场景", 6 秒内拿不到场景才回大厅.
					console.warn('[PDK] joinRoom 失败, 仍尝试重连拉场景 roomID=' + this.roomID);
					this._reconnectT0 = Date.now();
					roomAPI.roomMessageNotify(roomProto.getUserReconnectNotifyData());
					roomAPI.roomMessageNotify(roomProto.getRoomSceneInfoNotify());
					this.unschedule(this._sceneWaitTimeout);
					this.scheduleOnce(this._sceneWaitTimeout, 6);
				}.bind(this));
			} else {
				// Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKMainDialog');
				this._autoEnterHall('reconnect-notInRoom');
			}
		}
		else if(router == 'UpdateGameBg') {
			this.updateBgSprite();
		}
		else if(router == 'UpdateGameCardBg') {
			this.updateCard0Node();
		}
	},

	updateBgSprite: function () {
		// ========== 用户本轮报错修复 G5a: cc.find 返回 null 时 null.getComponent 抛错 ==========
		// 用户 CCDebug 第一张截图 "Cannot read properties of null (reading 'getComponent') at PDKMainDialog.updateBgSprite"
		// 根因: 2 人模式/场景重构/网络重连 onLoad 阶段, background 子节点或 diwen 子节点
		//       可能还没有挂到 this.node 上, cc.find 返回 null, 立即 .getComponent() 崩溃.
		// 修复: 每一步 cc.find 后做非空判断 + getComponent 非空判断, 失败只 warn 不 crash,
		//       保证场景后续进入主界面后 updateBgSprite 仍可再次被调用成功.
		let bgUrl = cc.sys.localStorage.getItem('gameBg');
		let title = (!bgUrl || bgUrl == 'gameBg1')? 'Game/PaoDeKuai/paodekuaidiwen':'Game/PaoDeKuai/paodekuaidiwen1';
		bgUrl = (!bgUrl || bgUrl == 'gameBg1')? 'Game/Common/beijinglan':'Game/Common/beijinglv';
		let diwenNode = cc.find('background/diwen', this.node);
		let diwenSprite = !!diwenNode? diwenNode.getComponent(cc.Sprite) : null;
		if (!!diwenSprite) Global.CCHelper.updateSpriteFrame(title, diwenSprite);
		let bgNode = cc.find('background', this.node);
		let bgSprite = !!bgNode? bgNode.getComponent(cc.Sprite) : null;
		if (!!bgSprite) Global.CCHelper.updateSpriteFrame(bgUrl, bgSprite);
	},

	// ========== 报单包赔 公共方法 (抽取: onBtnClick/selfOutCardCallback 共用, 托管/预出牌路径也拦截) ==========
	// 判断"下家(或2P模式所有对手)是否剩1张 + 当前选牌若为单牌 是否为本人手牌最大单".
	// 返回值: { valid: bool, reason: string } — valid=false 时会被调用方拦截.
	_isValidNextBaodanSingle: function (selectedCardDataArr) {
		try {
			if (!Array.isArray(selectedCardDataArr) || selectedCardDataArr.length !== 1) {
				return { valid: true, reason: '' };
			}
			if (!this.gameRule || this.gameRule.maxPlayerCount == null) {
				return { valid: true, reason: '' };
			}
			let nextBaodan = false;
			let parseCnt = (s) => {
				let n = parseInt(s);
				if (n === undefined || n === null || Number.isNaN(n)) return 0;
				return n;
			};
			let maxP = Number(this.gameRule.maxPlayerCount)|0;
			if (maxP === 3) {
				if (parseCnt(this.cardCountLabelArr[1].string) === 1) nextBaodan = true;
			} else if (maxP === 2) {
				if (parseCnt(this.cardCountLabelArr[1].string) === 1 || parseCnt(this.cardCountLabelArr[2].string) === 1) {
					nextBaodan = true;
				}
			}
			if (!nextBaodan) { return { valid: true, reason: '' }; }
			let allCardDataArr = this.handCardWidgetCtrl.getAllCard();
			if (!Array.isArray(allCardDataArr) || allCardDataArr.length === 0) {
				return { valid: true, reason: '' };
			}
			let outLogicValue = gameLogic.getCardLogicValue(selectedCardDataArr[0]);
			for (let i = 0; i < allCardDataArr.length; ++i) {
				if (gameLogic.getCardLogicValue(allCardDataArr[i]) > outLogicValue) {
					return { valid: false, reason: '下家报单，单牌必须出最大牌，不然包赔哦！' };
				}
			}
			return { valid: true, reason: '' };
		} catch (e) {
			cc.warn('[PDKMainDialog._isValidNextBaodanSingle] err:', e);
			return { valid: true, reason: '' };
		}
	},

	// ========== 常驻包赔提示节点开关: 每当"自己下家牌数变为1 / 回到>1 / 重置"时调用.
	// 3 人局: 只看右手下家 (index 1, 对应 UI cardCountLabelArr[1]) ; 2 人局: 任意对手=1 即开.
	_updateNextWarnTipNode: function () {
		try {
			if (!this.nextWarnTipNode) return; // 预制体未绑定, 静默降级
			let active = false;
			if (this.gameRule && this.gameRule.maxPlayerCount != null) {
				let parseCnt = (s) => {
					let n = parseInt(s);
					if (n === undefined || n === null || Number.isNaN(n)) return 0;
					return n;
				};
				let maxP = Number(this.gameRule.maxPlayerCount)|0;
				if (maxP === 3) {
					active = (parseCnt(this.cardCountLabelArr[1].string) === 1);
				} else if (maxP === 2) {
					active = (parseCnt(this.cardCountLabelArr[1].string) === 1 || parseCnt(this.cardCountLabelArr[2].string) === 1);
				}
			}
			this.nextWarnTipNode.active = active;
		} catch (e) {
			cc.warn('[PDKMainDialog._updateNextWarnTipNode] err:', e);
		}
	},

	onBtnClick: function (event, parameter) {
		if (!this.gameInited) return;
		Global.AudioManager.playCommonSoundClickButton();
		if (parameter === 'ready'){
			/* this.resetGame(); */
			roomAPI.roomMessageNotify(roomProto.userReadyNotify());
		} 
		else if (parameter === 'pass' || parameter === 'buchu'){
			// ========== Issue 2.4 修复: "不出"按钮节点名为 buchu, 但 onBtnClick parameter 只 case pass, 造成点击不出无响应 ==========
			// PDKOperationBtnWdigetCtrl L21 中 getChildByName('buchu').active 按钮的 callbackName 在 Cocos 编辑器里是 'buchu',
			// 原代码 onBtnClick 只有 parameter==='pass' 一个分支, 故被忽略. 现在同时匹配 pass 和 buchu, 两种命名都兼容.
			this.selfOutCardCallback(null); 
		} 
		else if (parameter === 'tip'){
			if (!!this.turnCardDataArr && this.turnCardDataArr.length > 0){
				if (!this.handCardWidgetCtrl.searchOutCard(this.turnCardDataArr, this.gameRule)){
					this.selfOutCardCallback(null); 
				}
			}
		}
		else if (parameter === 'outCard'){
			let selectedCardDataArr = this.handCardWidgetCtrl.getSelectedCard();
			// 下家报单: 统一调用公共 _isValidNextBaodanSingle 判定
			let baodanCheck = this._isValidNextBaodanSingle(selectedCardDataArr);
			if (!baodanCheck.valid) {
				Global.DialogManager.addTipDialog(baodanCheck.reason);
				return;
			}
			this.selfOutCardCallback(selectedCardDataArr);
		}
		else if (parameter === 'exit'){
			if (!this.gameStarted) {
				Global.DialogManager.addPopDialog('确认退出游戏?', function() {
					Global.NetworkManager.notify(RoomMessageRouter, roomProto.userLeaveRoomNotify());
					Global.DialogManager.addLoadingCircle();
				}, function() {});
			}
			else {
				Global.DialogManager.addPopDialog('是否确定发出解散申请？', function() {
					Global.NetworkManager.notify(RoomMessageRouter, roomProto.getAskForDismissNotifyData(true));
					Global.DialogManager.addLoadingCircle();
				}, function() {});
			} 
		} 
		else if (parameter === 'settings'){
			Global.DialogManager.createDialog('UI/Setting/SettingDialog');
		}
		else if (parameter === 'rule'){
			Global.DialogManager.createDialog("GameCommon/GameRule/GameRuleDialog", { kind: Global.Enum.gameType.PDK });
		}
	},

	getRoomData: function () {
		var msg = {
			gameRule: this.gameRule,
			bureau: this.bureauLabel.string,
			handCards: this.handCardWidgetCtrl.getAllCard(),
			roomUserInfoArr: this.roomUserInfoArr,
			roomCreatorInfo: this.roomCreatorInfo,
		};
		return msg;
	},

    gameInit: function (roomUserInfoArr, gameData, gameRule) {
		this.askForExitArr = null;
		this.resetGame();
		for (let user of roomUserInfoArr) {
			this.roomUserInfoArr[user.chairID] = user;
		}
        this.gameInited = true;
		this.gameStarted = gameData.gameStarted;
		// 【后端改动#3】以服务端 gameStatus 为准: 只有 OUT_CARD(出牌中) 才算本局在进行
		this._bureauPlaying = (gameData.gameStatus === gameProto.gameStatus.OUT_CARD);
		this.gameRule = gameRule;
		// 3A算炸: 兼容服务端/创建房间界面可能使用的不同字段名, 统一归一到 ThreeABomb
		if (gameRule && gameRule.ThreeABomb === undefined) {
			let v = gameRule.threeABomb !== undefined ? gameRule.threeABomb : (gameRule.threeaBomb !== undefined ? gameRule.threeaBomb : (gameRule.sanABomb !== undefined ? gameRule.sanABomb : (gameRule.threeA !== undefined ? gameRule.threeA : gameRule.AAABomb)));
			gameRule.ThreeABomb = !!v;
		}
		console.log('[PDK] gameInit ThreeABomb=' + (gameRule && gameRule.ThreeABomb) + ' rule=' + JSON.stringify(gameRule));
		this.curBureau = gameData.curBureau;
		this.isFirstTurnArray = gameData.isFirstTurnArray;
		this.bureauLabel.string = '局数：'+gameData.curBureau+'/'+this.gameRule.bureau;
		this.cardCountLabelArr[1].node.active = this.gameRule.showCardsCount;
		this.cardCountLabelArr[2].node.active = this.gameRule.showCardsCount;
        // 获取自己的位置
        for (let i = 0; i < roomUserInfoArr.length; ++i){
            let roomUserInfo = roomUserInfoArr[i];
            if (roomUserInfo.userInfo.uid === Global.UserModel.uid){
                this.myChairID = roomUserInfo.chairID;
                break;
            }
        }
        // ========== 按实际入座人数控制头像显示 ==========
        // 预制体 Head2/Head3 默认可见, 2 人局时第三个座位残留默认"玩家名字 10000".
        // 先隐藏所有非自己座位, 下面循环再由 onUserEntryRoom 激活真实入座玩家,
        // 离座由 onUserLeaveRoom 隐藏 → 头像框始终与实际在房人数一致.
        this.hideAllOtherHeadUI();
        // 设置用户信息
        for (let i = 0; i < roomUserInfoArr.length; ++i){
            this.onUserEntryRoom(roomUserInfoArr[i]);
        }
		// this.verifyZuobi(roomUserInfoArr[this.myChairID]);
		// ========== 修复: 对战中刷新/重连后仍显示 复制房号/邀请/返回大厅/准备 ==========
		// 原因: 这四个节点在预制体中默认 active=true, 刷新后场景重建回到默认值;
		//       而隐藏逻辑只在 onGameStart(405) 里, 重连不会再收到 405, 且下面 OUT_CARD 分支没有隐藏处理.
		// 做法: 入口统一复位为隐藏, 再由下面各状态分支按需显示.
		cc.find('copy', this.node).active = false;
		cc.find('invite', this.node).active = false;
		cc.find('backhall', this.node).active = false;
		cc.find('ready', this.node).active = false;
        // 未开局状态
        if(gameData.gameStatus === gameProto.gameStatus.NONE){
			if (gameData.curBureau == 0) {
				cc.find('copy', this.node).active = true;
				cc.find('invite', this.node).active = true;
				cc.find('backhall', this.node).active = true;
			}
			for (let user of roomUserInfoArr) {
				if ((user.userStatus&roomProto.userStatusEnum.READY) > 0) {
					this.onUserReady(user.chairID);
				}
				else {
					if (user.chairID == this.myChairID && this.curBureau < this.gameRule.bureau) {
						cc.find('ready', this.node).active = true;
					}
				}
			}
        } 
		else if (gameData.gameStatus === gameProto.gameStatus.OUT_CARD){
            // 设置手牌
            this.handCardWidgetCtrl.onSendCard(gameData.selfCardArr, false);
            this.handCardWidgetCtrl.startGame();
            // 设置其他玩家手牌数
            for (let i = 0; i < 3; ++i){
                // 设置其他玩家手牌数
                // ========== G5c 修复: allUserCardCountArr[i]=undefined (2P 模式空椅) 时 .length===1 会抛错 ==========
                // 原代码 L460+L463 直接把 allUserCardCountArr[i] 当数组用, 2P 模式 chair2 空椅服务端返回 undefined →
                //   - L460 updateCardCount(i, undefined) → 已在 updateCardCount 函数内做过兜底 (G5b patch);
                //   - L463 if (gameData.allUserCardCountArr[i].length === 1) → 对 undefined 取 .length 抛 TypeError.length.
                // 同时 L460 也和 L870 (onUserOutCard) 传 leftCardCount:number 的语义不一致, 造成显示错乱.
                // 修复: 先取数组 arr, 再:
                //       ① updateCardCount(i, arr?.length ?? 0) — 传 number 长度;
                //       ② 只有 arr 为真数组时, 才执行 arr.length === 1 报警判断.
                //       这样空椅不报警告、也不崩、显示手牌数 = 0 (空椅 父节点 也会 active=false 因为 roomUserInfoArr[i] 为空)
                let arr = gameData.allUserCardCountArr[i];
                let n = (Array.isArray(arr) ? arr.length : (typeof arr === 'number' ? (arr|0) : 0));
                this.updateCardCount(i, n);
                let index = this.getUserChairIndex(i);
                // 设置是否需要显示警告
                if (Array.isArray(arr) && arr.length === 1) this.alertAnimationNodeArr[index].active = true;
            }
            // 更新炸弹分数变化
            for (let i = 0; i < gameData.userBombTimes.length; ++i){
                let times = gameData.userBombTimes[i];
                for (let j = 0; j < times; ++j){
                    this.onUserBombWin(i, false);
                }
            }
            // 不是新的一轮则记录上一轮出牌
            this.turnCardDataArr = gameData.turnCardDataArr;
            // 如果是自己出牌，则显示出牌按钮
            if(gameData.curChairID === this.myChairID){
                this._raiseSelfOutCard(); // 重连恢复轮到自己时, 同样上移避免遮挡按钮
                // ========== 重连恢复: 按钮显示同样由手牌可出性决定 ==========
                let isNewTurnRecover = (gameData.curChairID === gameData.turnWinerChairID);
                let hasPlayable = true;
                if (!isNewTurnRecover && Array.isArray(this.turnCardDataArr) && this.turnCardDataArr.length > 0) {
                    let handCardDataArr = this.handCardWidgetCtrl.getAllCard();
                    let tipCardArr = gameLogic.searchOutCard(handCardDataArr, this.turnCardDataArr, this.gameRule);
                    hasPlayable = Array.isArray(tipCardArr) && tipCardArr.length > 0;
                }
                this.operationBtnWidgetCtrl.startOutCard(isNewTurnRecover, gameData.enablePass, this.gameRule.bichu, hasPlayable);
            }
            // ========== 重连/场景恢复后 curChairID 玩家座位头像高亮 ==========
            if (gameData.curChairID != null && gameData.curChairID >= 0) this.setTurnLight(gameData.curChairID);
            // 设置定时器
            this.showClock(gameData.curChairID, this.autoOutCard.bind(this));
        }
		else {
			// 结算中(gameStatus=2)等非出牌状态: 停在准备界面, 准备按钮可点 (跨局托管局末 5 秒内允许手动准备)
			for (let user of roomUserInfoArr) {
				if ((user.userStatus&roomProto.userStatusEnum.READY) > 0) {
					this.onUserReady(user.chairID);
				}
				else if (user.chairID == this.myChairID && this.curBureau < this.gameRule.bureau) {
					cc.find('ready', this.node).active = true;
				}
			}
		}
		cc.find('Tuoguan', this.node).active = gameData.userTrustArray[this.myChairID];
		// ========== 功能对齐: 房间互动按钮按创建房间勾选的配置项显隐 ==========
		// 创建面板高级选项: yuyin(语音) / canTrust(托管). 映射:
		//   Voice(语音按钮)  ← gameRule.yuyin   (勾选显示/未勾选隐藏)
		//   ChatNode(聊天)   ← gameRule.yuyin   (聊天与语音同属互动功能, 无独立开关, 跟随语音)
		//   TuoButton(托管)  ← gameRule.canTrust(未勾选托管时隐藏入口, 防止玩家开启未配置的托管)
		// 原问题: TuoButton 恒 active=true; Voice/ChatNode 读值无防御(undefined 时节点状态不确定).
		// 触发点在 gameInit, 进房/重连恢复都会走到, 无需多处同步.
		let yuyinOn = !!(this.gameRule && this.gameRule.yuyin);
		let voiceNode = cc.find('Voice', this.node);
		if (voiceNode) { voiceNode.active = yuyinOn; }
		// 升级: 聊天/回放独立开关 (isChat/isReview, 与语音解耦; 缺省显示以兼容老房间)
		let chatOn = !(this.gameRule && this.gameRule.isChat === false);
		let reviewOn = !(this.gameRule && this.gameRule.isReview === false);
		let chatNode = cc.find('ChatNode', this.node);
		if (chatNode) { chatNode.active = chatOn; }
		// let huikanBtn = cc.find('Setting/Layout/HuikanButton', this.node);
		// if (huikanBtn) { huikanBtn.active = reviewOn; }
		let tuoBtn = cc.find('Setting/Layout/TuoButton', this.node);
		if (tuoBtn) { tuoBtn.active = !!(this.gameRule && this.gameRule.canTrust); }
		
		for (let i = 1; i <= 3; ++i) {
			let node = cc.find('Head'+i+'/msgbg', this.node);
			this.addHeadClickEvent(node, i-1);
		}

		// 修复: 创建房间/进入房间后首帧看不到房主头像/房主角标.
		// PDK 主场景没有独立 Head.js 组件, 靠 onUserEntryRoom 单条写入 + 属性数组.
		// 这里在 gameInit 末尾统一重刷所有座位 UI + 房主角标, 不再依赖消息回调时序.
		try { this.refreshRoomUserUI(); } catch (e) {
			console.error('[PDKMainDialog.gameInit] refreshRoomUserUI err:', e);
		}
    },

	/**
	 * 统一刷新房间所有玩家的头像/昵称/金币/离线态 + 房主角标.
	 * 同时返回"房主所在的 UI index(0-2)", 方便其他地方复用.
	 */
	getRoomCreatorChairID: function () {
		if (!this.roomCreatorInfo || this.roomCreatorInfo.uid == null) { return null; }
		let creatorUidStr = String(this.roomCreatorInfo.uid);
		for (let chairID = 0; chairID < this.roomUserInfoArr.length; ++chairID) {
			let user = this.roomUserInfoArr[chairID];
			if (user && user.userInfo && String(user.userInfo.uid) === creatorUidStr) {
				return chairID;
			}
		}
		return null;
	},

	// ========== 按实际入座人数控制头像显示 ==========
	// 预制体 Head2/Head3 默认可见, 2 人局时第三个座位残留默认"玩家名字 10000".
	// 初始化/整体刷新前先隐藏所有非自己座位, 再由 onUserEntryRoom 激活真实入座玩家,
	// onUserLeaveRoom 隐藏离座玩家 → 头像框始终与实际在房人数一致.
	hideAllOtherHeadUI: function () {
		for (let index = 1; index < 3; ++index) {
			let label = this.nicknameLabelArr[index];
			if (label && label.node && label.node.parent) {
				label.node.parent.active = false;
			}
			// 准备状态提示一并隐藏, 防止空座位残留"准备"图标
			let tips = this.showTipNodeArr;
			if (tips && tips[index]) {
				let readyNode = tips[index].getChildByName('ready');
				if (readyNode) readyNode.active = false;
			}
		}
		this._updateSideUserInfoVisibility();
	},

	// ========== 需求: leftUserInfo/rightUserInfo 按实际入座位置显隐 ==========
	// prefab 中这两个节点代码零引用、按默认状态常显/常隐, 与真实座位不一致.
	// 映射: rightUserInfo ↔ Head2 (右侧座位 index1), leftUserInfo ↔ Head3 (左侧座位 index2).
	// 以 Head2/Head3 的 active 为唯一数据源同步, cc.find 空防御避免节点缺失报错.
	_updateSideUserInfoVisibility: function () {
		try {
			// 以 roomUserInfoArr 的真实入座情况为唯一数据源 (Head2/Head3 本身 active 恒为 true, 不能当依据)
			let my = (this.myChairID != null && this.myChairID >= 0) ? this.myChairID : 0;
			let pairs = [
				{ side: 'rightUserInfo', uiIndex: 1 },
				{ side: 'leftUserInfo',  uiIndex: 2 },
			];
			for (let p of pairs) {
				let sideNode = cc.find(p.side, this.node);
				if (!sideNode) continue;
				let chairID = (my + p.uiIndex) % 3;
				let maxP = (this.gameRule && this.gameRule.maxPlayerCount) ? Number(this.gameRule.maxPlayerCount) : 3;
				let sideUser = this.roomUserInfoArr[chairID];
				sideNode.active = !!sideUser && chairID < maxP;
				if (sideNode.active) this._fillSideUserInfo(sideNode, sideUser);
			}
		} catch (e) {
			cc.warn('[_updateSideUserInfoVisibility] err:', e);
		}
	},

	// rightUserInfo / leftUserInfo 自带 nickname / gold / iconBg 子节点, 之前无人写入, 一直显示 prefab 默认的"玩家名字 10000".
	// 这里按真实玩家数据填充. 节点缺失一律静默跳过.
	_fillSideUserInfo: function (sideNode, user) {
		try {
			if (!sideNode || !user || !user.userInfo) return;
			let info = user.userInfo;
			let nickNode = cc.find('nickname', sideNode);
			let nickLabel = nickNode && nickNode.getComponent(cc.Label);
			if (nickLabel) nickLabel.string = Global.UserModel.convertNickname(info.nickname);
			let goldNode = cc.find('gold', sideNode);
			let goldLabel = goldNode && goldNode.getComponent(cc.Label);
			if (goldLabel) goldLabel.string = Math.floor(info.score);
			let iconBg = cc.find('iconBg', sideNode);
			if (iconBg) {
				// 优先找名字像头像的子节点; 没有就取最后一个带 Sprite 的子节点 (不动 iconBg 自己的边框图)
				let cand = iconBg.children.filter(function (c) { return !!c.getComponent(cc.Sprite); });
				let target = cand.find(function (c) { return /icon|head|avatar|photo/i.test(c.name); }) || cand[cand.length - 1];
				if (target) Global.CCHelper.updateSpriteFrame(info.avatar, target.getComponent(cc.Sprite));
				else cc.warn('[_fillSideUserInfo] iconBg 下没有带 Sprite 的子节点');
			}
		} catch (e) {
			cc.warn('[_fillSideUserInfo] err:', e);
		}
	},

	refreshRoomUserUI: function () {
		// 1) 先把所有 Head 的房主角标隐藏, 后面再激活真实房主的那个
		for (let idx = 0; idx < 3; ++idx) {
			let fangzhuNode = cc.find('Head'+(idx+1)+'/fangzhu', this.node);
			if (fangzhuNode) { fangzhuNode.active = false; }
		}
		// 1.5) 隐藏所有非自己座位, 下面按实际在房玩家重新激活 (防空座位残留)
		this.hideAllOtherHeadUI();
		let creatorChairID = this.getRoomCreatorChairID();
		let creatorUIIndex = (creatorChairID == null) ? -1 : this.getUserChairIndex(creatorChairID);
		if (creatorUIIndex >= 0 && creatorUIIndex < 3) {
			let fangzhuNode = cc.find('Head'+(creatorUIIndex+1)+'/fangzhu', this.node);
			if (fangzhuNode) { fangzhuNode.active = true; }
		}

		// 2) 遍历已进入的玩家, 重新刷新头像/昵称/金币/离线态.
		let maxPlayerCount = (this.gameRule && this.gameRule.maxPlayerCount) ? this.gameRule.maxPlayerCount : 3;
		for (let chairID = 0; chairID < this.roomUserInfoArr.length && chairID < maxPlayerCount; ++chairID) {
			let user = this.roomUserInfoArr[chairID];
			if (!user) { continue; }
			try {
				this.onUserEntryRoom(user);
			} catch (e) {
				console.error('[PDKMainDialog.refreshRoomUserUI] onUserEntryRoom err chairID='+chairID, e);
			}
		}
		return creatorUIIndex;
	},

	addHeadClickEvent: function (node, index) {
		node.on(cc.Node.EventType.TOUCH_START, () => {
			if (node.lastClick && Date.now()-node.lastClick < 500) { /* 防止重复点击 */ 
				return;
			}
			node.lastClick = Date.now();
			let toChairID = (index+this.myChairID)%3;
			let user = this.roomUserInfoArr[toChairID];
			// 坐标 JSON 现存于 userInfo.location (服务端 location 列); userInfo.address 是 0x 钱包地址, 不能用来取坐标
			let coordinates = null;
			try { coordinates = JSON.parse(user.userInfo.location); } catch(e) {}
			let params = {
				fromChairID: this.myChairID,
				toChairID: toChairID,
				avatar: user.userInfo.avatar,
				id: user.userInfo.uid,
				ip: user.userInfo.lastLoginIP,
				x: coordinates? coordinates.x:'未知',
				y: coordinates? coordinates.y:'未知',
				location: user.userInfo.location,
				gold: user.userInfo.score,
				name: user.userInfo.nickname,
			};
			Global.DialogManager.createDialog('Chat/HeadDetail', params);
		}, this);
	},

    resetGame: function (isRetainReady) {
        this._tableDirty = false; // 桌面已清, 不再需要结算后补清
        // 清除所有头像高亮 (进入 reset 态, 没有人在出牌)
        this.setTurnLight(-1);
        // 清除手牌
        this.handCardWidgetCtrl.resetWidget();
        // 清除所有提示
        this.clearState(isRetainReady);
        // 清除所有出牌
        for(let i = 0; i < 3; ++i){
            this.showOutCardNodeArr[i].removeAllChildren();
        }
        // 清除闹钟
        for (let i = 0; i < 3; ++i){
            if (i === 0){
                let node = this.operationBtnWidgetCtrl.getClockNode();
                if(node) node.destroyAllChildren();
            }else{
                this.clockPosNodeArr[i].destroyAllChildren();
            }
        }
        this._lowerSelfOutCard(); this.operationBtnWidgetCtrl.clearWidget();
        // 隐藏牌数,隐藏警报
        for (let i = 1; i < 3; ++i){
            this.cardCountLabelArr[i].node.parent.active = false;
            this.alertAnimationNodeArr[i].active = false;
        }
        // 清除上轮牌
        this.turnCardDataArr = [];
        // 清楚手牌显示
        for(let i = 0; i < this.showHandCardNode.length; ++i){
            this.showHandCardNode[i].removeAllChildren();
        }
        // 隐藏包赔提示 (保底 + 调用统一刷新函数, 保证开局/重连/重置均能正确关闭)
        try { this._updateNextWarnTipNode(); } catch (e) { cc.warn('[resetGame] _updateNextWarnTipNode err:', e); }
        if (this.nextWarnTipNode) { this.nextWarnTipNode.active = false; }
        // 清除发牌动画
        this.stopSendCardAnimation();
    },

    onReconnection: function () {
        this.resetGame();
        roomAPI.roomMessageNotify(roomProto.getRoomSceneInfoNotify());
    },
    
    onUserEntryRoom: function (roomUserInfo) {
        // 设置用户角色、昵称、金币
        let index = this.getUserChairIndex(roomUserInfo.chairID);
        this.nicknameLabelArr[index].string = Global.UserModel.convertNickname(roomUserInfo.userInfo.nickname);
		this.goldLabelArr[index].string = Math.floor(roomUserInfo.userInfo.score); 
        Global.CCHelper.updateSpriteFrame(roomUserInfo.userInfo.avatar, this.userIconSpriteArr[index]);
        if (index > 0) this.nicknameLabelArr[index].node.parent.active = true;

        if ((roomUserInfo.userStatus & roomProto.userStatusEnum.READY) !== 0 && (roomUserInfo.userStatus & roomProto.userStatusEnum.PLAYING) === 0){
            this.onUserReady(roomUserInfo.chairID);
        }
        this.roomUserInfoArr[roomUserInfo.chairID] = roomUserInfo;
		this._updateSideUserInfoVisibility();
		this.offlineNodeArr[index].active = (roomUserInfo.userStatus&roomProto.userStatusEnum.OFFLINE) > 0;
		// 自己的信息到达 (进房首绑/重连恢复/信息变更) → 同步 bottomBg 底部信息栏
		if (roomUserInfo.chairID === this.myChairID) {
			this.updateBottomBgUserInfo();
		}
    },

	verifyZuobi: function (roomUserInfo) {
		if (!this.gameRule.fangzuobi) { return; } 
		if (this.gameRule.maxPlayerCount == 2) { return; }
		if (roomUserInfo.chairID >= this.gameRule.maxPlayerCount) {
			return;
		}
		let add1 = null;
		// 坐标 JSON 现存于 userInfo.location (服务端 location 列); userInfo.address 是 0x 钱包地址, 不能用来取坐标
		try { add1 = JSON.parse(roomUserInfo.userInfo.location); } catch(e) {}
		if (!add1) {
			Global.DialogManager.addPopDialog(`玩家${roomUserInfo.userInfo.nickname}定位未知！`, function() { });
			return;
		}
		for (let user of this.roomUserInfoArr) {
			if (!user || user.chairID == roomUserInfo.chairID) { continue; }
			if (user.userInfo.lastLoginIP == roomUserInfo.userInfo.lastLoginIP) {
				Global.DialogManager.addPopDialog(`玩家${roomUserInfo.userInfo.nickname}与玩家${user.userInfo.nickname}IP地址相同！`, function() { });
			}
			let add2 = null;
			try { add2 = JSON.parse(user.userInfo.location); } catch(e) {}
			if (!add2) { continue; }
			let distance = Global.Utils.getDistance(add1.x, add1.y, add2.x, add2.y);
			if (distance < 0.1) {  
				Global.DialogManager.addPopDialog(`玩家${roomUserInfo.userInfo.nickname}与玩家${user.userInfo.nickname}距离过近！`, function() { }); 
			}  
		}
	},

    onUserLeaveRoom: function (roomUserInfo) {
        // 删除用户信息
        if(roomUserInfo.chairID === this.myChairID){
            /* this.node.destroy()(); */
			// 总结算弹窗正在显示/加载时(解散房间), 不自动回大厅, 等玩家在弹窗里点"返回大厅"
			this._autoEnterHall('userLeavePush-self');
        }else{
            let index = this.getUserChairIndex(roomUserInfo.chairID);
            this.nicknameLabelArr[index].node.parent.active = false;

            // 显示准备状态
            this.showTipNodeArr[index].getChildByName('ready').active = false;

            this.roomUserInfoArr[roomUserInfo.chairID] = null;
			this._updateSideUserInfoVisibility();

			// 离开的若是房主, 还需要重新刷新房主角标.
			// (换房主/解散/下局等场景再触发其他 push 时会再次刷新, 这里先保证角标不一致)
			try {
				let creatorUidStr = (this.roomCreatorInfo && this.roomCreatorInfo.uid != null) ? String(this.roomCreatorInfo.uid) : null;
				let leaveUidStr = (roomUserInfo && roomUserInfo.userInfo && roomUserInfo.userInfo.uid != null) ? String(roomUserInfo.userInfo.uid) : null;
				if (creatorUidStr && leaveUidStr && creatorUidStr === leaveUidStr) {
					for (let idx = 0; idx < 3; ++idx) {
						let fangzhuNode = cc.find('Head'+(idx+1)+'/fangzhu', this.node);
						if (fangzhuNode) { fangzhuNode.active = false; }
					}
				}
			} catch (e) {
				console.error('[PDKMainDialog.onUserLeaveRoom] hide creator badge err:', e);
			}
        }
    },

    updateUserInfo: function () {
        for (let i = 0; i < 3; ++i){
            let roomUserInfo = this.roomUserInfoArr[i];
			if (!!roomUserInfo){
				let index = this.getUserChairIndex(roomUserInfo.chairID);
				this.goldLabelArr[index].string = Math.floor(roomUserInfo.userInfo.score);
			}
		}
		// bottomBg 底部信息栏金币同步 (结算/信息变更后分数可能变化)
		this.updateBottomBgUserInfo();
	},

	// ========== bottomBg 底部信息栏: 动态更新自己的头像/昵称/金币 ==========
	// bottomBg(nicknameBG/nickname + icon + GoldBg/num) 预制体默认显示占位"玩家名字 999999",
	// 此前代码只维护 Head1/2/3 座位信息, 底部栏从未更新 → 进房后仍显示默认文案.
	// 数据源用 roomUserInfoArr[myChairID] (与座位信息一致, 金币随对局实时变化).
	updateBottomBgUserInfo: function () {
		let user = (this.myChairID != null && this.myChairID >= 0) ? this.roomUserInfoArr[this.myChairID] : null;
		if (!user || !user.userInfo) return;
		try {
			let nickname = cc.find('bottomBg/nicknameBG/nickname', this.node);
			if (nickname && nickname.isValid) {
				nickname.getComponent(cc.Label).string = Global.UserModel.convertNickname(user.userInfo.nickname);
			}
			let gold = cc.find('bottomBg/GoldBg/num', this.node);
			if (gold && gold.isValid) {
				gold.getComponent(cc.Label).string = Math.floor(user.userInfo.score);
			}
			let icon = cc.find('bottomBg/icon', this.node);
			if (icon && icon.isValid) {
				let iconSprite = icon.getComponent(cc.Sprite) || icon.getComponentInChildren(cc.Sprite);
				if (iconSprite) Global.CCHelper.updateSpriteFrame(user.userInfo.avatar, iconSprite);
			}
		} catch (e) {
			console.error('[PDKMainDialog.updateBottomBgUserInfo] err:', e);
		}
	},

	// auto: 401 带 auto===true 时为服务端代准备
	onUserReady: function (chairID, auto) {
		// 乱序保护: 若本局已开(405 先于 401 到达), 迟到的 401 只需隐藏准备按钮,
		// 不能再显示准备标记/resetGame, 否则会把刚发的新牌清掉.
		if (this._bureauPlaying) {
			if (chairID == this.myChairID) { cc.find('ready', this.node).active = false; }
			return;
		}
		if (auto === true && chairID == this.myChairID) {
			Global.DialogManager.addTipDialog('系统已为你准备');
		}
		// 显示准备状态
		let index = this.getUserChairIndex(chairID);
		cc.find('Head' +(index+1)+'/ready', this.node).active = true;
		if (chairID == this.myChairID) {
			cc.find('ready', this.node).active = false;
		}
		if (chairID == this.myChairID) {
			if (Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKResultDialog')) {
				Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKResultDialog');
			}
			this.resetGame();
		}
	},

    onGameStart: function (curChairID, selfCardDataArr) {
		// 【后端改动#2】开局无条件: 关结算面板 + 隐藏准备按钮 (代准备时本地没点过准备, 按钮可能还在)
		this._closeResultDialog();
		cc.find('ready', this.node).active = false;
		this._tableDirty = false;
		this.setBanker(curChairID);
        if (this.handCardWidgetCtrl.getAllCard().length !== 0){
            this.handCardWidgetCtrl.resetWidget();
        }
        // 清除状态
        this.clearState();
        // 开始发牌
		let length = selfCardDataArr.length;
		let cardCount = ((this.gameRule.gameFrameType == gameProto.gameType.CARDS15)? 15:16);
		if (length != cardCount) {
			console.error("paodekuai cardcount error");
		}
        this.handCardWidgetCtrl.onSendCard(selfCardDataArr, true,function (index) {
            for (let i = 0; i < 3; ++i){
                this.updateCardCount(i, index);
            }
            Global.AudioManager.playSound("Game/PaoDeKuai/Sound/sound_send_card");
            if (index >= length){
                // 显示先手玩家
                // 发牌动画结束后，第一个玩家开始出牌
                this.handCardWidgetCtrl.startGame();
                this.onUserStartOutCard(curChairID, true, false);
                // 停止动画
                this.stopSendCardAnimation();
            }
        }.bind(this));
        // 播放发牌动画
        this.showSendCardAnimation();
        // 显示玩家牌数
        for(let i = 0; i < 3; ++i){
            this.updateCardCount(i, ((this.gameRule.gameFrameType == gameProto.gameType.CARDS15)? 15:16));
        }
		for (let i = 0; i < 3; ++i) {
			cc.find('Head' +(i+1)+'/ready', this.node).active = false;
		}
		// ========== PDK 独立端修复 Issue 1: 开局发牌后,所有人都已准备, copy/invite/backhall 三个顶栏按钮都必须隐藏 ==========
		// 原代码只隐藏了 backhall (L732), 漏了 copy/invite, 导致开局后玩家还能看到 "复制/邀请" 按钮遮挡视野.
		cc.find('copy', this.node).active = false;
		cc.find('invite', this.node).active = false;
		cc.find('backhall', this.node).active = false;
    },

    // ========== 出牌遮挡按钮优化: 轮到自己时, 把自己上一手牌上移到按钮上方, 出牌/不出/重置时复位 ==========
    _getSelfOutCardNode: function () {
        let node = this.showOutCardNodeArr[this.getUserChairIndex(this.myChairID)];
        return (node && cc.isValid(node)) ? node : null;
    },

    // 上移 (幂等: 记录原始位置, 重复调用不会累加偏移)
    _raiseSelfOutCard: function () {
        let node = this._getSelfOutCardNode();
        if (!node) return;
        if (!this._selfOutOrigPos) this._selfOutOrigPos = cc.v2(node.x, node.y);
        node.setPosition(this._selfOutOrigPos.x, this._selfOutOrigPos.y + SELF_OUT_CARD_RAISE_Y);
    },

    // 复位 (没上移过则什么都不做)
    _lowerSelfOutCard: function () {
        let node = this._getSelfOutCardNode();
        if (!node || !this._selfOutOrigPos) return;
        node.setPosition(this._selfOutOrigPos.x, this._selfOutOrigPos.y);
    },

    onUserStartOutCard: function (chairID, isNewTurn, enablePass) {
        // ========== 轮到玩家操作: 对应座位 HeadX/light 头像高亮 (唯一入口 setTurnLight) ==========
        this.setTurnLight(chairID);
        let index = this.getUserChairIndex(chairID);
        // 设置下一个出牌玩家: 只要轮到"我"就开启按钮面板 (原代码 && !enablePass 写反, 导致压上家 enablePass=true 时面板不显示)
        if (chairID === this.myChairID) {
            // ========== 按钮显示由手牌可出性决定 ==========
            // 跟牌时本地用 searchOutCard 算手牌能否压过 turnCardDataArr:
            //   有牌可压 → 提示/不出/出牌 完整按钮组; 无牌可压 → 只显示"不出"按钮.
            // 注: turnCardDataArr 在 onUserOutCard/onUserPass 中先于本方法更新, 此处读到的是最新牌面.
            let hasPlayable = true;
            if (!isNewTurn && Array.isArray(this.turnCardDataArr) && this.turnCardDataArr.length > 0) {
                let handCardDataArr = this.handCardWidgetCtrl.getAllCard();
                let tipCardArr = gameLogic.searchOutCard(handCardDataArr, this.turnCardDataArr, this.gameRule);
                hasPlayable = Array.isArray(tipCardArr) && tipCardArr.length > 0;
            }
            this.operationBtnWidgetCtrl.startOutCard(isNewTurn, enablePass, this.gameRule.bichu, hasPlayable);
        }
        // ========== 优化: 出牌遮挡操作按钮 ==========
        // 自己的出牌展示节点位于桌面中央, 与 不出/提示/出牌 按钮重叠.
        // 新一轮: 清掉自己上一手牌 (原逻辑); 跟牌轮: 保留上一手牌, 但整体上移到按钮上方, 不再遮挡.
        // 出牌/不出/重置时 (clearWidget 处) 会复位. 校验规则用 turnCardDataArr, 与显示节点无关.
        if (chairID === this.myChairID) {
            if (isNewTurn) {
                this.showOutCardNodeArr[index].removeAllChildren();
            }
            this._raiseSelfOutCard();
        }
        // 清理自己家的出牌
        let tipsNode = this.showTipNodeArr[index];
        for (let i = 0; i < tipsNode.children.length; ++i){
            tipsNode.children[i].active = false;
        }
        // 开启定时器: 只有轮到"我"才给自己开 (原代码 !enablePass 开错, enablePass=true 时反而不开, 下家不出牌会无期限卡)
        if (chairID === this.myChairID) {
            this.showClock(chairID, this.autoOutCard.bind(this));
        }
        // ========== Issue 2 修复: 移除 "新轮到自己 + 所有手牌恰好组成合法牌型 → 立即自动出全手牌" 的激进分支 ========
        // 原代码 L754-764: if (isNewTurn && chairID == this.myChairID && getRestCardsType(allHand) !== ERROR) selfOutCardCallback(allHand);
        // 根因: getRestCardsType 对于任何 ≥2 张的连续散牌(例如 3,4,5,6,7 单顺) 会返回 SINGLE_LINE,
        //       而 16 张手牌里恰好有 ≥3 连单就会触发, 于是首局发牌后 **未等玩家选牌就自动出了**.
        //       这与用户描述 "应该是玩家选择牌型后点击出牌, 目前都是自动出牌" 完全吻合.
        // 修复策略:
        //  (a) 百维 (baiwei=true) + 三张连牌(THREE_LINE/TAKE_ONE): 仍保留不自动出, 保持原保护但 return 不做任何事;
        //  (b) 删除"自动出全手牌"分支 → 现在给玩家 30s/60s/120s 选择牌型, 时间到了才走 showClock 的 timeout autoOutCard (找最小牌出/不出).
        //  (c) 只有 Tuoguan 托管态 (canTrust=true 且 Tuoguan 节点 active=true) 且 xiaojuTrust=true 或 timeout 时才自动出牌.
        if (isNewTurn && chairID == this.myChairID) {
            let handCardDataArr = this.handCardWidgetCtrl.getAllCard();
            let cardType = gameLogic.getRestCardsType(handCardDataArr, this.gameRule);
            if ((cardType == gameProto.cardType.THREE_LINE || cardType == gameProto.cardType.THREE_LINE_TAKE_ONE) && this.gameRule.baiwei) {
                // 百维保护: 三张连牌不自动拆开出 (保留原 return 防御语义, 不做自动出牌动作)
                return;
            }
            // ======= 原代码在这里: if (!!cardType) { autoCardArr=handCardDataArr; selfOutCardCallback(autoCardArr); } =======
            // ======= 已删除此激进分支. 若真要自动出只由"托管态 clock timeout 触发 autoOutCard()". =======
        }
    },

    selfOutCardCallback: function (cardDataArr) {
        if (!cardDataArr){ // 发送消息
			roomAPI.gameMessageNotify(gameProto.gameUserPassNotify()); 
			this.sendOutPass();
        } 
		else {
            if (cardDataArr.length === 0){ // 提示
                //Global.DialogManager.addTipDialog('出牌错误');
                return;
            }
			// ========== 包赔规则(下家报单必须最大单)在此处也拦截(修复建议#3): 托管 / 预出牌 / 超时自动 都走 selfOutCardCallback.
			// 之前只在 onBtnClick outCard 分支检查, 造成按钮点出牌和 autoOutCard/tip/trust 三条路径规则不一致.
			let baodanCheck = this._isValidNextBaodanSingle(cardDataArr);
			if (!baodanCheck.valid) {
				Global.DialogManager.addTipDialog(baodanCheck.reason);
				return;
			}
            // 检查牌是否符合要求
            cardDataArr = gameLogic.sortCardList(cardDataArr);
            let cardType = gameLogic.getCardType(cardDataArr, this.gameRule);
			let handCards = gameLogic.sortCardList(this.handCardWidgetCtrl.getAllCard());
			if (handCards.length == cardDataArr.length) {
				cardType = gameLogic.getRestCardsType(cardDataArr, this.gameRule);
			}
            if (cardType === gameProto.cardType.ERROR){ // 提示
                Global.DialogManager.addTipDialog('出牌不符合规则');
                return;
            }
			let allCardDataArr = this.handCardWidgetCtrl.getAllCard();
			let lastTurn = (allCardDataArr.length == cardDataArr.length);
            if (this.turnCardDataArr.length > 0){
                if (!gameLogic.compareCard(this.turnCardDataArr, cardDataArr, this.gameRule, lastTurn)){ // 提示错误
                    Global.DialogManager.addTipDialog('出牌必须大过上轮');
                    return;
                }
            }
			/* 拆分炸弹检测 */
			if (!this.gameRule.chaizhadan && (cardType != gameProto.cardType.FOUR_LINE_TAKE_X && cardType != gameProto.cardType.BOMB_CARD)) {
				let boomArray = [];
				for (let i = 3; i < handCards.length; ++i) {
					if (gameLogic.getCardValue(handCards[i]) == gameLogic.getCardValue(handCards[i-1]) &&
						gameLogic.getCardValue(handCards[i]) == gameLogic.getCardValue(handCards[i-2]) &&
						gameLogic.getCardValue(handCards[i]) == gameLogic.getCardValue(handCards[i-3])) {
						boomArray.push(gameLogic.getCardValue(handCards[i]));
					}
				}
				if (boomArray.length > 0) {
					for (let card of cardDataArr) {
						if (boomArray.indexOf(gameLogic.getCardValue(card)) != -1) {
							Global.DialogManager.addTipDialog('炸弹不能拆分');
							return;
						}
					}
				}
			}

			/* 摆尾 */
			// 【后端改动#5】摆尾语义变更: 去掉原来"开了摆尾 → 最后一手也必须三带二"的本地拦截
			// (手里只剩一对/3张/3带1 时永远出不完, 卡 2 分钟). 现在:
			//  - 非最后一手的 "三张/三带一" 仍不合法 (三张必须带两张), 保留;
			//  - 最后一手(手牌正好是这几张)一律放行, 摆不出尾的玩家可任意合法牌型收尾;
			//  - "摆得出尾时必须一次带走 5 张" 的判定交给服务端, 违规由 414 (code 11) 回执提示,
			//    前端不再本地吞请求, 否则玩家只会看到"点了没反应".
			// 规则调整: 三带一 平时可以正常出; 仅"最后一手"受 3带2 摆尾规则限制, 不能用三带一收尾.
			//  - 三带一 + 非最后一手 → 放行;
			//  - 三带一 + 最后一手 + 开启摆尾(baiwei) → 拦截;
			//  - 纯三张 (THREE_LINE) 仍保持原逻辑: 非最后一手必须带牌.
			// ========== 【修复】飞机(三连不带翅膀)无法手动出牌, 托管后却能出 ==========
			// 根因: gameLogic.getCardType 中 maxLineCount*3===cardCount 同时匹配 "单个三张(3张)" 和 "飞机不带翅膀(6/9张...)",
			//       二者都返回 THREE_LINE; 下面原拦截只想拦"单个三张", 却把飞机也一并拦下, 弹出"三张必须带一张或两张牌".
			//       托管代出由服务端完成, 不经过此前端校验, 所以托管后可以正常出.
			// 新规则:
			//   1) 单个三张 (3张) 不带牌: 非最后一手任何规则下都不合法 (保持原行为);
			//   2) 飞机 (>=6张三连) 不带翅膀: 仅摆尾(baiwei)规则下不合法, 非摆尾放行(交服务端最终判定);
			//   3) 最后一手 (lastTurn) 一律放行, 手里只剩飞机时无牌可带.
			// 注意: 服务端的摆尾牌型校验 / 托管代出选牌, 也需与此规则一致, 否则托管仍可能出不带翅膀的飞机.
			// ---- 原代码 (保留备查, 已被下方新逻辑替代) ----
			// if (cardType == gameProto.cardType.THREE_LINE && !lastTurn) {
			// 	Global.DialogManager.addTipDialog('三张必须带一张或两张牌');
			// 	return;
			// }
			// ---- 新代码 ----
			if (cardType == gameProto.cardType.THREE_LINE && !lastTurn) {
				if (cardDataArr.length === 3) {
					// 单个三张不带牌
					Global.DialogManager.addTipDialog('三张必须带一张或两张牌');
					return;
				}
				if (this.gameRule.baiwei) {
					// 摆尾规则下: 飞机必须带翅膀
					Global.DialogManager.addTipDialog('飞机必须带翅膀');
					return;
				}
			}
			if (cardType == gameProto.cardType.THREE_LINE_TAKE_ONE && lastTurn && this.gameRule.baiwei) {
				Global.DialogManager.addTipDialog('最后一手不能用三带一收尾');
				return;
			}
			/* if (!lastTurn && this.gameRule.baiwei && (cardType == gameProto.cardType.THREE_LINE || cardType == gameProto.cardType.THREE_LINE_TAKE_ONE)) {
				Global.DialogManager.addTipDialog('三张必须带两张牌');
				return;
			} */

			/* 黑桃3必出，没有黑桃3从红桃3以此类推 */
			let isFirstChairID = false;
			let handCount = ((this.gameRule.gameFrameType == gameProto.gameType.CARDS15)? 15:16);
			if (this.cardCountLabelArr[1].string == handCount && this.cardCountLabelArr[2].string == handCount && allCardDataArr.length == handCount) {
				isFirstChairID = true;
			}
			if (this.gameRule.heitao3 && this.curBureau == 1 && isFirstChairID) {
				let card = this.getFirstOutCard(allCardDataArr);
				let color = gameLogic.getCardColor(card)/16;
				color = ['方块', '梅花', '红桃', '黑桃'][color];
				if (cardDataArr.indexOf(card) == -1) {
					Global.DialogManager.addTipDialog('首张牌必出' + color + gameLogic.getCardValue(card));
					return;
				}
			}
            // 出牌
            roomAPI.gameMessageNotify(gameProto.gameUserOutCardNotify(cardDataArr));
			this.sendOutMyCard(cardDataArr);
        }
    },

	onUserOutCard: function (chairID, cardDataArr, curChairID, leftCardCount, enablePass, handCardArr) {
		this.stopSendCardAnimation(); // 兜底: 已开始出牌, 发牌动画必须结束
		let index = this.getUserChairIndex(chairID);
		let isPreOperate = true; // 是否提前出牌，预操作 
		if (chairID !== this.myChairID){
			isPreOperate = false;
			this.clockPosNodeArr[index].destroyAllChildren(); // 清除定时器
			this.updateCardCount(chairID, leftCardCount); // 更新玩家手牌数
			if (leftCardCount === 1) { // 设置是否需要显示警告
				this.alertAnimationNodeArr[index].active = true;
				let audio = 'Game/PaoDeKuai/Sound/Man/Man_baojing1';
				let user = this.roomUserInfoArr[chairID];
				if (user && user.userInfo.sex == 1) {
					audio = audio.replace(/Man/, "Woman");
					audio = audio.replace(/Man/, "Woman");
				}
				Global.AudioManager.playSound(audio);
			}
		}
		else {
		// ========== 需求: 自己出牌后剩 1 张也立即播报警报语音 ==========
		// 原代码警报只写在 chairID !== myChairID 分支, 自己报单时无声.
		// (自己的座位无警报动画节点 alertAnimationNodeArr[0], 故只播语音)
		if (leftCardCount === 1) {
			let selfAudio = 'Game/PaoDeKuai/Sound/Man/Man_baojing1';
			let meInfo = this.roomUserInfoArr[this.myChairID];
			if (meInfo && meInfo.userInfo.sex == 1) {
				selfAudio = selfAudio.replace(/Man/, "Woman");
				selfAudio = selfAudio.replace(/Man/, "Woman");
			}
			Global.AudioManager.playSound(selfAudio);
		}
		let curCardArr = this.handCardWidgetCtrl.getAllCard();
		isPreOperate = (curCardArr.length == handCardArr.length);
		if (isPreOperate) {
			curCardArr.sort((a, b) => a-b);
			handCardArr.sort((a, b) => a-b);
			for (let i = 0; i < curCardArr.length && isPreOperate; ++i) {
				isPreOperate = (curCardArr[i] == handCardArr[i]);
			}
		}
		// 修复: 删除此处重复调用 onUserStartOutCard, 外部 line ~902 已统一调用
		// 原代码在此处和外部都调用 onUserStartOutCard(curChairID, ...)
		// 当 self 出牌且 !isPreOperate 且 curChairID !== myChairID 时会重复创建 clock
		// (内部调用先在 clockPosNodeArr[index] 创建 clock, 外部调用又创建一个, 导致双时钟)
		// 修复: 自己出牌的推送(含超时托管代出)一律先清倒计时+按钮, 不依赖手牌比对结果
		{
			let selfClockNode = this.operationBtnWidgetCtrl.getClockNode();
			if (!!selfClockNode) { selfClockNode.destroyAllChildren(); }
			this._lowerSelfOutCard();
			this.operationBtnWidgetCtrl.clearWidget();
		}
		if (!isPreOperate) {
			let clockNode = this.operationBtnWidgetCtrl.getClockNode(); // 停止计时器
			if (!!clockNode){
				clockNode.destroyAllChildren();
			}
			this._lowerSelfOutCard(); this.operationBtnWidgetCtrl.clearWidget(); // 隐藏按钮
			// this.handCardWidgetCtrl.removeCard(cardDataArr); // 删除牌
			// this.handCardWidgetCtrl.resetSearchOutCardState();
			// 修复: 手牌被直接重建, 发牌回调已被 resetWidget 取消, 必须同步结束发牌动画
			this.stopSendCardAnimation();
			this.handCardWidgetCtrl.resetWidget();
			this.handCardWidgetCtrl.onSendCard(handCardArr, false);
			this.handCardWidgetCtrl.startGame();
		}
	}
		if (!isPreOperate) {
			this.playOutCardSound(!this.turnCardDataArr || this.turnCardDataArr.length === 0, cardDataArr, chairID); // 播放出牌音效
			this.turnCardDataArr = cardDataArr;
		}
		let node = cc.instantiate(this.showOutCardWidgetPrefab);
		this.showOutCardNodeArr[index].removeAllChildren(); // 显示出牌
		node.parent = this.showOutCardNodeArr[index];
		let ctrl = node.getComponent('PDKShowOutCardWidgetCtrl');
		ctrl.initWidget(cardDataArr, index);
		if (!isPreOperate) {
			this.playOutCardAnimation(cardDataArr, ctrl); // 播放动画
		}
		if (curChairID >= 0){ // 设置下一个出牌玩家
			this.onUserStartOutCard(curChairID, false, enablePass);
		}
	},

	// 关闭单局结算面板 (405/401 到达时调用, 幂等)
	_closeResultDialog: function () {
		try {
			if (Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKResultDialog')) {
				Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKResultDialog');
			}
		} catch (e) {}
	},

	// 主动拉一次场景 (318 → 回 418, 走 gameInit 用服务端状态整体重建界面)
	_requestSceneSync: function () {
		if (!this.gameInited) return;
		roomAPI.roomMessageNotify(roomProto.getRoomSceneInfoNotify());
	},

	// 【后端改动#4】414 操作被拒回执. data = { op: 'outCard'|'pass'|'trust', code, reason }
	// 被拒不推进服务端状态机: 轮次仍归该玩家, 可改牌重出.
	// 本客户端出牌/不出是"预操作"(先扣手牌、隐藏按钮), 被拒后必须回滚:
	// 这里直接拉 318 用服务端权威状态重建手牌/按钮/倒计时, 比逐项手工回滚稳.
	onOpRejected: function (data) {
		data = data || {};
		Global.DialogManager.addTipDialog(data.reason || '操作失败');
		if (data.op === 'outCard' || data.op === 'pass') {
			this._requestSceneSync();
		}
		// op === 'trust' (code 14 本房间未开启托管): 只弹 toast, 托管图标以 412 为准, 无需回滚
	},

	sendOutMyCard: function (cardDataArr) {
		let index = this.getUserChairIndex(this.myChairID);
		let clockNode = this.operationBtnWidgetCtrl.getClockNode(); // 停止计时器
		if (!!clockNode){
			clockNode.destroyAllChildren();
		}
		this._lowerSelfOutCard(); this.operationBtnWidgetCtrl.clearWidget(); // 隐藏按钮
		this.handCardWidgetCtrl.removeCard(cardDataArr); // 删除牌
		this.handCardWidgetCtrl.resetSearchOutCardState();
		this.playOutCardSound(!this.turnCardDataArr || this.turnCardDataArr.length === 0, cardDataArr, this.myChairID); // 播放出牌音效
		this.turnCardDataArr = cardDataArr;
		let node = cc.instantiate(this.showOutCardWidgetPrefab); // 显示出牌
        this.showOutCardNodeArr[index].removeAllChildren();
		node.parent = this.showOutCardNodeArr[index];
		let ctrl = node.getComponent('PDKShowOutCardWidgetCtrl');
		ctrl.initWidget(cardDataArr, index);
		this.playOutCardAnimation(cardDataArr, ctrl); // 播放动画
	},

	playOutCardSound: function (isFirst, cardDataArr, chairID) {
		let cardType = gameLogic.getCardType(cardDataArr, this.gameRule);
		let audio = "";
		if (cardType === gameProto.cardType.SINGLE){
			let value = gameLogic.getCardValue(cardDataArr[0]);
			audio = "Game/PaoDeKuai/Sound/Man/Man_" + value;
		} 
		else if (cardType === gameProto.cardType.DOUBLE){
			let value = gameLogic.getCardValue(cardDataArr[0]);
			audio = "Game/PaoDeKuai/Sound/Man/Man_dui" + value;
		} 
		else if (cardType === gameProto.cardType.THREE){
			let value = gameLogic.getCardValue(cardDataArr[0]);
			audio ="Game/PaoDeKuai/Sound/Man/Man_tuple" + value;
		} else if (cardType === gameProto.cardType.SINGLE_LINE){
			if (isFirst){
				audio = "Game/PaoDeKuai/Sound/Man/Man_shunzi";
			} else{
				audio = "Game/PaoDeKuai/Sound/Man/Man_dani" + Global.Utils.getRandomNum(1,3);
			}
		} else if (cardType === gameProto.cardType.DOUBLE_LINE){
			if (isFirst){
				audio = "Game/PaoDeKuai/Sound/Man/Man_liandui";
			} else{
				audio = "Game/PaoDeKuai/Sound/Man/Man_dani" + Global.Utils.getRandomNum(1,3);
			}
		} else if (cardType === gameProto.cardType.THREE_LINE){
			if (isFirst){
				audio = "Game/PaoDeKuai/Sound/Man/Man_feiji";
			} else{
				audio = "Game/PaoDeKuai/Sound/Man/Man_dani" + Global.Utils.getRandomNum(1,3);
			}
		} else if (cardType === gameProto.cardType.THREE_LINE_TAKE_ONE){
			if (isFirst){
				if (cardDataArr.length === 4){
					audio = "Game/PaoDeKuai/Sound/Man/Man_sandaiyi";
				}else{
					audio = "Game/PaoDeKuai/Sound/Man/Man_feiji";
				}
			} else{
				audio = "Game/PaoDeKuai/Sound/Man/Man_dani" + Global.Utils.getRandomNum(1,3);
			}
		} else if (cardType === gameProto.cardType.THREE_LINE_TAKE_TWO){
			if (isFirst){
				if (cardDataArr.length === 5){
					audio = "Game/PaoDeKuai/Sound/Man/Man_sandaiyidui";
				}else{
					audio = "Game/PaoDeKuai/Sound/Man/Man_feiji";
				}
			} else{
				audio = "Game/PaoDeKuai/Sound/Man/Man_dani" + Global.Utils.getRandomNum(1,3);
			}
		} else if (cardType === gameProto.cardType.BOMB_CARD){
			audio = "Game/PaoDeKuai/Sound/Man/Man_zhadan";
		} else if (cardType === gameProto.cardType.FOUR_LINE_TAKE_ONE){
			audio = "Game/PaoDeKuai/Sound/Man/Man_sidaier";
		} else if (cardType === gameProto.cardType.FOUR_LINE_TAKE_TWO){
			audio = "Game/PaoDeKuai/Sound/Man/Man_sidailiangdui";
		}
		let user = this.roomUserInfoArr[chairID];
		if (user && user.userInfo.sex == 1) {
			audio = audio.replace(/Man/, "Woman");
			audio = audio.replace(/Man/, "Woman");
		}
		Global.AudioManager.playSound(audio);
	},

	playOutCardAnimation: function (cardDataArr, ctrl) {
		let cardType = gameLogic.getCardType(cardDataArr, this.gameRule);
		if (cardType === gameProto.cardType.BOMB_CARD){
			this.showZhadanAnimation();
		}
		else if (cardType === gameProto.cardType.THREE_LINE_TAKE_ONE){
			// ========== G6 补全: TLT1 4张=单三带一(非飞机多连) → showSandaiAnimation; len>4 多飞机 → showFeijiAnimation ==========
			if (cardDataArr.length > 4){
				this.showFeijiAnimation();
			} else {
				this.showSandaiAnimation(cardType, ctrl);
			}
		}
		else if (cardType === gameProto.cardType.THREE_LINE_TAKE_TWO){
			// ========== G6 补全: TLT2 5张=单三带二(非飞机多连) → showSandaiAnimation; len>5 多飞机 → showFeijiAnimation ==========
			if (cardDataArr.length > 5){
				this.showFeijiAnimation();
			} else {
				this.showSandaiAnimation(cardType, ctrl);
			}
		}
		else if (cardType === gameProto.cardType.SINGLE_LINE){
			this.showShunziAnimation(null, ctrl);
		}
		else if (cardType === gameProto.cardType.DOUBLE_LINE){
			this.showLianduiAnimation(null, ctrl);
		}
		else if (cardType === gameProto.cardType.FOUR_LINE_TAKE_X
			|| cardType === gameProto.cardType.FOUR_LINE_TAKE_ONE
			|| cardType === (gameProto.cardType.FOUR_LINE_TAKE_TWO || 100)) {
			// ========== G6 新增: 四带 X (两单/两对/四带一) → showSidaiAnimation ==========
			this.showSidaiAnimation(null, ctrl);
		}
		else {
			// SINGLE / DOUBLE / THREE (三张非三连) / THREE_LINE (三张三连 无带) → 通用文字动画
			this.showSingleDoubleThreeAnimation(cardType, ctrl);
		}
	},

	onUserPass: function (chairID, curChairID, isNewTurn, enablePass, handCardArr){
		this.stopSendCardAnimation(); // 兜底
		let isPreOperate = true;
		// 显示pass状态
		let index = this.getUserChairIndex(chairID);
		if (chairID !== this.myChairID){
			isPreOperate = false;
			this.showTipNodeArr[index].getChildByName('pass').active = true;
		}
		else {
			let curCardArr = this.handCardWidgetCtrl.getAllCard();
			isPreOperate = (curCardArr.length == handCardArr.length);
			if (isPreOperate) {
				curCardArr.sort((a, b) => a-b);
				handCardArr.sort((a, b) => a-b);
				for (let i = 0; i < curCardArr.length && isPreOperate; ++i) {
					isPreOperate = (curCardArr[i] == handCardArr[i]);
				}
			}
			// ========== 修复: 超时托管后 倒计时图标 / 不出按钮 没有及时隐藏 ==========
			// 根因: 手牌是否一致只能区分"出牌"的预操作; "不出"不改变手牌, 服务端因超时托管代我 pass 时
			//       curCardArr 与 handCardArr 必然相同 → isPreOperate=true → 下面的清理分支被整个跳过,
			//       结果倒计时和 不出 按钮一直挂在界面上.
			// 修复: 收到"自己 pass"的推送, 无论是否预操作, 一律清倒计时+按钮 (幂等, 本地已清过也无副作用).
			//       之后的 onUserStartOutCard(curChairID) 会在需要时重新创建.
			{
				let selfClockNode = this.operationBtnWidgetCtrl.getClockNode();
				if (!!selfClockNode) { selfClockNode.destroyAllChildren(); }
				this._lowerSelfOutCard();
				this.operationBtnWidgetCtrl.clearWidget();
			}
			if (!isPreOperate) {
				let clockNode = this.operationBtnWidgetCtrl.getClockNode();
				if (!!clockNode) { // 停止计时器
					clockNode.destroyAllChildren();
				} 
				this._lowerSelfOutCard(); this.operationBtnWidgetCtrl.clearWidget(); // 隐藏按钮
				// 修复: 同上, 手牌重建时结束发牌动画
				this.stopSendCardAnimation();
				this.handCardWidgetCtrl.resetWidget();
				this.handCardWidgetCtrl.resetCardPos(); // 重置手牌位置
				this.handCardWidgetCtrl.resetSearchOutCardState();
				this.handCardWidgetCtrl.onSendCard(handCardArr, false);
				this.handCardWidgetCtrl.startGame();
			}
		}
		if (isNewTurn){
			this.turnCardDataArr = [];
		}
		// 删除定时器
		if (index !== 0){
			this.clockPosNodeArr[index].destroyAllChildren();
		}
		// 设置下一个出牌玩家
		if (curChairID >= 0) {
			this.onUserStartOutCard(curChairID, isNewTurn, enablePass);
		}

		let audio = "Game/PaoDeKuai/Sound/Man/Man_buyao1";
		let user = this.roomUserInfoArr[chairID];
		if (user && user.userInfo.sex == 1) {
			audio = audio.replace(/Man/, "Woman");
			audio = audio.replace(/Man/, "Woman");
		}
		Global.AudioManager.playSound(audio);
	},

	sendOutPass: function () {
		let clockNode = this.operationBtnWidgetCtrl.getClockNode();
		if (!!clockNode) { // 停止计时器
			clockNode.destroyAllChildren();
		} 
		this._lowerSelfOutCard(); this.operationBtnWidgetCtrl.clearWidget(); // 隐藏按钮
		this.handCardWidgetCtrl.resetCardPos(); // 重置手牌位置
		this.handCardWidgetCtrl.resetSearchOutCardState();

		let audio = "Game/PaoDeKuai/Sound/Man/Man_buyao1";
		let user = this.roomUserInfoArr[this.myChairID];
		if (user && user.userInfo.sex == 1) {
			audio = audio.replace(/Man/, "Woman");
			audio = audio.replace(/Man/, "Woman");
		}
		Global.AudioManager.playSound(audio);
	},


	onUserBombWin: function (chairID, isTween) {
		{ return; }
		for (let i = 0; i < 3; ++i){
			let index = this.getUserChairIndex(i);
			if (chairID === i){
				// 显示赢分动画
				if (isTween){
					this.winScoreLabelArr[index].node.active = true;
					this.winScoreLabelArr[index].string = "+" + Global.Utils.formatNumberToString(10, 2) + "元";
					this.winScoreLabelArr[index].node.position = cc.v2(0, -50);
					this.winScoreLabelArr[index].node.runAction(cc.sequence([cc.show(), cc.moveTo(0.2, cc.v2(0, 0)), cc.delayTime(2), cc.hide()]));
				}
				// 更新分数
				let goldCount = parseInt(this.goldLabelArr[index].string) + 10*this.gameRule.baseScore;
				this.goldLabelArr[index].string = Math.floor(goldCount);
			}else{
				// 显示输分动画
				if (isTween){
					this.loseScoreLabelArr[index].node.active = true;
					this.loseScoreLabelArr[index].string = Global.Utils.formatNumberToString(-5, 2) + "元";
					this.loseScoreLabelArr[index].node.position = cc.v2(0, -50);
					this.loseScoreLabelArr[index].node.runAction(cc.sequence([cc.show(), cc.moveTo(0.2, cc.v2(0, 0)), cc.delayTime(2), cc.hide()]));
				}
				// 更新分数
				let goldCount = parseFloat(this.goldLabelArr[index].string) - 5;
				this.goldLabelArr[index].string = Global.Utils.formatNumberToString(goldCount, 2);
			}

		}
	},

	onGameResult: function (resultData) {
		this._bureauPlaying = false;
		try { this._accumRoundStats(resultData); } catch (e) { console.error('[PDK] accumRoundStats err', e); }
		// 最后一局: 单局结算框弹出/关闭之前, 409 先到也不要立刻弹总结算
		this._finalResultHold = !!(this.gameRule && this.curBureau == this.gameRule.bureau);
		// 【修复】桌面表现部分(亮牌/警报/春天动画)出任何异常都不能影响结算弹窗创建, 否则最后一局会没有结算且卡在房间
		try {
		// ========== 结算: 结束后所有座位头像高亮清除 ==========
		this.setTurnLight(-1);
		// 清除所有出牌
        /* for(let i = 0; i < 3; ++i){
            this.showOutCardNodeArr[i].removeAllChildren();
        } */
        // 隐藏警报
        for (let i = 1; i < 3; ++i){
            this.alertAnimationNodeArr[i].active = false;
        }
		// 隐藏状态
		for (let node of [this.showTipNodeArr[1], this.showTipNodeArr[2]]) {
			for (let child of node.children) {
				child.active = false;
			}
		}
		// 显示手牌
		for (let i = 0; i < 3; ++i){
			let index = this.getUserChairIndex(i);
			if (index === 0) continue;
			let cardArr = resultData.allCardArr[i];
			// 【后端改动#2.1】服务端按开局座位快照结算, 中途离房/掉线的玩家也要亮牌, 不能再用在线玩家列表过滤
			if (cardArr && Array.isArray(cardArr) && cardArr.length > 0){
				for (let j = 0; j < cardArr.length; j+=10){
					let node = cc.instantiate(this.showHandCardWidgetPrefab);
					let ctrl = node.getComponent('PDKShowHandCardWidgetCtrl');
					ctrl.initWidget(cardArr.slice(j, j + 10), index);
					node.parent = this.showHandCardNode[index];
				}
			}
		}
		if (resultData.hasChuntian) { /* 有春天 */
			// ========== 用户本轮需求 G6: 春天动画 + 音乐 广播给每个玩家 ==========
			// 原代码 直接 cc.instantiate + play('chuntian'), 但 getComponent(cc.Animation) 有时可能为 null
			// (如编辑器 prefab 未挂载 cc.Animation 组件). 这里封装 showChuntianAnimation() 函数:
			//   - 防御式: animation 组件缺失仍可用 sequence tween 显示;
			//   - 播放 sound_chuntian 春天专属音效 (音乐广播);
			//   - 把显示根节点挂到 animationNode (屏幕中央) 不被对话框 UI 面板遮挡, 让每个座位玩家都看到.
			this.showChuntianAnimation();
		}

		} catch (e) {
			console.error('[PDK onGameResult] 桌面表现出错, 不影响结算弹窗', e);
		}

		/* if (this.curBureau == this.gameRule.bureau) {
			this.updateUserInfo(); // 刷新用户信息
		}
		else {  */
			// ========== 用户需求: 手牌打完立刻加载胜利/失败面板 ==========
			// 原代码: 非最终局 scheduleOnce 延迟 1 秒才 createDialog(PDKResultDialog),
			//         导致最后一张牌出完后结果面板"迟迟不弹"。
			// 新代码: 统一延迟 0 (下一帧), 收到 GAME_RESULT_PUSH 立即弹出结算面板。
			this.scheduleOnce(function () { // 显示结果
				if (this._hallEntered) { return; } // 【修复】已回大厅, 不再创建单局结算框, 否则它会残留在大厅上方
				// 【修复】同一局只创建一次: 重复创建会覆盖 DialogManager 登记, 留下无法按路径销毁的孤儿弹窗
				if (this._resultShownBureau === this.curBureau) { return; }
				this._resultShownBureau = this.curBureau;
				let dialogParameters = { // 创建结束界面
					resultData: resultData,
					myChairID: this.myChairID,
					baseScore: 1,
					profitPercentage: 5,
					isBureauFull: (this.curBureau == this.gameRule.bureau),
					isDismissing: this.isDismissing.bind(this),
					pdkMainDialog: this,
				};
				Global.DialogManager.createDialog('Game/PaoDeKuai/PDKResultDialog', dialogParameters, function () {
					// 【修复】弹窗是异步加载的: 加载完成时若已回大厅, 立即清掉, 防止残留在大厅上方
					if (this._hallEntered) { this._closeAllPopupDialogs(); return; }
					if (resultData.winChairID === this.myChairID){ // 播放音效
						Global.AudioManager.playSound("Game/PaoDeKuai/Sound/sound_win");
					}
					else {
						Global.AudioManager.playSound("Game/PaoDeKuai/Sound/sound_lose");
					}
				}.bind(this));
				// 若 405 已先到(系统代准备已开下一局), 不能再把准备按钮亮出来
				cc.find('ready', this.node).active = !this._bureauPlaying && (this.curBureau < this.gameRule.bureau);
				this.updateUserInfo(); // 刷新用户信息
				this._watchResultDialogClose();
			}.bind(this), 0);
		/* }  */
	},

	// ========== 修复: 下一局准备页面残留上局数据 (出牌区 / 对手亮牌 / 自己手牌 / 报单警报) ==========
	// 原因: onGameResult 为了让结算框背后能看到最终牌面, 没有清桌面; 而清理只发生在"自己点准备"(onUserReady -> resetGame).
	// 玩家关闭结算框后停在准备页, 看到的仍是上一局的牌. 这里在结算框关闭后补清一次桌面 (保留已准备的标记).
	_watchResultDialogClose: function () {
		this._tableDirty = true;
		this._resultDlgSeen = false;
		this._resultDlgWait = 0;
		this.unschedule(this._checkResultDialogClosed);
		this.schedule(this._checkResultDialogClosed, 0.2);
	},

	_checkResultDialogClosed: function () {
		let exist = false;
		try { exist = Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKResultDialog'); } catch (e) {}
		if (exist) {
			this._resultDlgSeen = true;
			this._resultDlgWait = 0;
			return;
		}
		this._resultDlgWait += 0.2;
		if (this._resultDlgSeen || this._resultDlgWait > 3) {
			this.unschedule(this._checkResultDialogClosed);
			// 已被 resetGame / onGameStart 清过 (自己已点准备, 甚至新局已开始) 则不能再清, 否则会清掉新局手牌
			if (this._tableDirty && this.gameInited) {
				this.resetGame(true);
			}
			// 最后一局: 解除 hold, 若总结算回调已就绪(409/411 已到)立刻弹出
			this._finalResultHold = false;
			if (this.showPDKAllResultFuc && this.gameRule && this.curBureau == this.gameRule.bureau) {
				this.showPDKAllResultFuc();
			}
			// 【后端改动#3】关闭结算面板时拉一次 318 → 418, 用 gameStatus 决定停准备界面还是切牌局界面,
			// 兜住 401/405 丢失或乱序 (弱网/重连场景).
			this._requestSceneSync();
			// 【修复】最后一局: 单局结算关闭后, 总结算若迟迟没弹出(409/DISMISS 丢失或乱序), 2 秒后兜底, 绝不卡在房间
			if (this.curBureau == this.gameRule.bureau) {
				this.unschedule(this._finalResultFallback);
				this.scheduleOnce(this._finalResultFallback, 2);
			}
		}
	},

	// 最后一局兜底: 总结算数据晚到 -> 补弹; 数据不会来 -> 回大厅
	// 409 先到后 hold 的超时放行: 3 秒内没等到单局结算(407)就直接走总结算/兜底
	_releaseFinalHold: function () {
		if (this._hallEntered || this._allResultShowing) return;
		// 单局结算已展示: 交给 _checkResultDialogClosed 在其关闭后处理
		if (this._resultShownBureau === this.curBureau) return;
		this._finalResultHold = false;
		if (this.showPDKAllResultFuc) {
			this.showPDKAllResultFuc();
		} else {
			this._finalResultFallback();
		}
	},

	_finalResultFallback: function () {
		if (this._hallEntered || this._allResultShowing) return;
		try {
			if (Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKAllResult')) return;
			// 【修复】单局结算正在显示/等待关闭时不能兜底回大厅, 关闭后 _checkResultDialogClosed 会重新安排兜底
			if (Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKResultDialog')) return;
		} catch (e) {}
		if (this._finalResultHold) return;
		if (this.showPDKAllResultFuc) {
			this.showPDKAllResultFuc();
		} else {
			// 【修复】最后一局对战出牌中(_bureauPlaying=true, 尚未收到本局 407)绝不能发离房请求:
			// 原逻辑在 USER_LEAVE_ROOM_PUSH / 409 / 重连判定等任一触发 _autoEnterHall 后, 3 秒兜底直接
			// 发 userLeaveRoomNotify + 回大厅, 牌局还在进行时玩家被服务端移出房间 → 3人局全员退出/2人局一人退出,
			// 房间随之销毁, 再进房提示"房间不存在".
			// 改为: 向服务端拉一次场景(318→418), 以 gameStatus 为准 ——
			//   仍是 OUT_CARD: 继续留在牌局; 已结束: _onSceneReady 会补弹总结算或显示"返回大厅"按钮.
			if (this._bureauPlaying && this._resultShownBureau !== this.curBureau) {
				console.warn('[PDK] 最后一局对战中, 取消兜底离房, 同步场景确认状态');
				this._requestSceneSync();
				return;
			}
			console.warn('[PDK] 最后一局未收到总结算数据, 兜底回大厅');
			// 先通知服务端离房, 否则大厅 checkJoinRoom 会把玩家重新拉回房间
			try { roomAPI.roomMessageNotify(roomProto.userLeaveRoomNotify()); } catch (e) {}
			this.enterHall('finalFallback-noData');
		}
	},

	autoOutCard: function () {
		// ========== 用户本轮需求 G2: 45秒倒计时超时 → 直接自动"不出" (pass), 不找最小牌自动出 ==========
		// 原代码: turnCardDataArr==0? 找全手牌/最后一张牌 自动 selfOutCardCallback 自动出牌
		//        : turnCardDataArr>0? searchOutCard 找可压最小牌 selfOutCardCallback 自动出牌
		// 反模式: 这是"激进自动出"策略, 破坏玩家"思考后再出"体验; 且与 Issue2 上一轮的
		//         onUserStartOutCard 删除激进分支对应 (TDD T2.1/T2.5/T2.6 GREEN 一致策略)
		// 新策略: 一律调用 selfOutCardCallback(null) → 它内部:
		//         ① roomAPI.gameMessageNotify(gameUserPassNotify()) → 发 pass proto 广播给所有人;
		//         ② this.sendOutPass() → 清 clockNode / 隐藏 OperationBtnWidget / 重置选牌 / 播 Man_buyao 音效.
		this.selfOutCardCallback(null);
	},

	// 读取房间配置中的超时托管秒数 (字段名兼容多种写法, 都没有则默认 60)
	_getTrustTimeout: function () {
		let rule = this.gameRule || {};
		return rule.trustTm || 60;
	},

	showClock: function (chairID, timeOutCallback, remainTime) {
		// ========== 用户本轮需求 G1: 所有操作倒计时统一为 45 秒 ==========
		// 原代码: 首出牌轮30s / 非首出牌轮 gameProto.OUT_CARD_TIME=15s, 造成时间混乱.
		// 新策略: 不论是否首回合 / 是否新轮 / 哪一位玩家 chairID, 统一给 45 秒操作倒计时.
		// (45s 超时由 timeOutCallback 处理: 当前策略 → 直接 sendOutPass 自动不出, 不找牌自动出)
		// ========== 倒计时起始秒数: 读取创建房间时选的"超时托管"秒数, 取不到默认 60 ==========
		// remainTime: 可选, 重连/恢复场景由服务端下发的剩余秒数, 有则优先使用
		let time = (remainTime > 0) ? Math.ceil(remainTime) : this._getTrustTimeout();
		let node = cc.instantiate(this.clockWidgetPrefab);
		let ctrl = node.getComponent('PDKClockWidgetCtrl');
		ctrl.isDismissing = this.isDismissing.bind(this);
		let index = this.getUserChairIndex(chairID);
		if (index === 0) {
			node.parent = this.operationBtnWidgetCtrl.getClockNode();
		}
		else {
			node.parent = this.clockPosNodeArr[index];
		}
		ctrl.startClock(time, (this.myChairID === chairID)?timeOutCallback:null);
	},

	updateCardCount: function (chairID, count) {
		// ========== 用户本轮报错修复 G5b: count.toString() TypeError (undefined/null 读 toString) ==========
		// 用户 CCDebug 第三张截图 "Cannot read properties of undefined (reading 'toString')"
		//      对应 L1232 updateCardCount
		// 根因 1: 2P 模式下 chairID=2 (空椅) roomUserInfoArr[chairID] 仍调用 updateCardCount(2, undefined)
		//         → count = undefined → .toString 抛错.
		// 根因 2: gameInit L450 传 allUserCardCountArr[i] 是"玩家手牌数组" (含 16 张牌数据), 不是 number.
		//         原代码 L450 写了 updateCardCount(i, allUserCardCountArr[i]) 而非 .length → count 变成数组,
		//         toString 输出 "1,2..." 字符串, 造成显示错误 (也和 L714/L730 传 number 的地方不一致).
		// 修复: count 若为 Array → 取 .length; 若为 null/undefined/NaN → 按 0 和 chair2 空椅处理;
		//       isNaN(cardCount) 兜底 → 字符串 0, 避免任何 toString 报错.
		if (chairID === this.myChairID) { return; }
		let cardCount = count;
		if (Array.isArray(count)) {
			cardCount = count.length;
		}
		if (cardCount === undefined || cardCount === null || (typeof cardCount === 'number' && isNaN(cardCount))) {
			cardCount = 0;
		}
		cardCount = parseInt(cardCount) || 0;
		let index = this.getUserChairIndex(chairID);
		if (this.roomUserInfoArr[chairID]) {
			this.cardCountLabelArr[index].node.parent.active = true;
			this.cardCountLabelArr[index].string = cardCount.toString();
		}
		else {
			this.cardCountLabelArr[index].node.parent.active = false;
			this.cardCountLabelArr[index].string = cardCount.toString();
		}
		// ========== 报单包赔: 任一玩家牌数变化后, 统一刷新"下家是否报单"的常驻提示 ==========
		//   - onUserOutCard / onGameStart / gameInit 都会调用 updateCardCount → 这里集中处理即可.
		//   - 对于 3 人局: UI index 1 = 自己右手下家; 2 人局: UI index 1/2 = 两个对手.
		//   - 与 alertAnimationNodeArr (座位级警告动画) 相互独立, nextWarnTipNode 是桌面包赔横幅.
		try { this._updateNextWarnTipNode(); } catch (e) { cc.warn('[updateCardCount] _updateNextWarnTipNode err:', e); }
	},

	getUserChairIndex: function (chairID) {
		return (chairID - this.myChairID + 3)%3;
	},

	clearState: function (isRetainReady) {
		for (let i = 0; i < this.showTipNodeArr.length; ++i){
			let node = this.showTipNodeArr[i];
			for (let j = 0; j < node.children.length; ++j){
				if (isRetainReady && node.children[j].name === 'ready'){
					if (node.children[j].active) continue;
				}
				node.children[j].active = false;
			}
		}
	},

	// 动画
	// 发牌动画
	showSendCardAnimation: function () {
		this.cardNode.active = true;
		this.unschedule(this.createCard);
		this.unschedule(this.stopSendCardAnimation);
		// 最多创建 17 批(16 张牌 * 0.1s), 不再完全依赖手牌回调来停止
		this.schedule(this.createCard, 0.1, 16);
		// 兜底: 2 秒后无论如何结束发牌动画
		this.scheduleOnce(this.stopSendCardAnimation, 2.0);
	},

	// 停止发牌动画
	stopSendCardAnimation: function () {
		this.cardNode.active = false;
		this.unschedule(this.createCard);
		this.unschedule(this.stopSendCardAnimation);
	},

	// 创建牌
	createCard: function() {
		let node0 = cc.instantiate(this.cardNode);
		node0.active = true;
		node0.parent = this.cardNode.parent;
		node0.runAction(cc.sequence([cc.moveBy(0.2, cc.v2(0, -300)), cc.removeSelf()]));

		if (this.roomUserInfoArr[(this.myChairID+1)%3]) {
			let node1 = cc.instantiate(this.cardNode);
			node1.active = true;
			node1.parent = this.cardNode.parent;
			node1.runAction(cc.sequence([cc.moveBy(0.2, cc.v2(400, -100)), cc.removeSelf()]));
		}

		if (this.roomUserInfoArr[(this.myChairID+2)%3]) {
			let node2 = cc.instantiate(this.cardNode);
			node2.active = true;
			node2.parent = this.cardNode.parent;
			node2.runAction(cc.sequence([cc.moveBy(0.2, cc.v2(-400, -100)), cc.removeSelf()]));
		}
	},

	// 顺子
	showShunziAnimation: function (pos, outCardCtrl) {
		if (!pos) pos = outCardCtrl.getCenterPos();
		let node = cc.instantiate(this.shunziAnimationPrefab);
		node.parent = this.animationNode;
		node.position = this.animationNode.convertToNodeSpaceAR(outCardCtrl.node.convertToWorldSpaceAR(pos));
		let ctrl = node.getComponent('SpriteFrameAnimationWidgetCtrl');
		ctrl.startAnimation(false, 1, function () {
			ctrl.node.removeFromParent();
		});

		let spriteNode = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Animation/shunzi/shunzi');
		spriteNode.parent = node;
		spriteNode.x = -200;
		let moveAction = cc.moveTo(0.3,cc.v2(0,0));
		moveAction.easing(cc.easeOut(3));
		spriteNode.runAction(cc.sequence([moveAction, cc.fadeOut(0.4), cc.removeSelf()]));
	},

	// 连对
	showLianduiAnimation: function (pos, outCardCtrl) {
		if (!pos) pos = outCardCtrl.getCenterPos();
		let node = cc.instantiate(this.shunziAnimationPrefab);
		node.parent = this.animationNode;
		node.position = this.animationNode.convertToNodeSpaceAR(outCardCtrl.node.convertToWorldSpaceAR(pos));
		let ctrl = node.getComponent('SpriteFrameAnimationWidgetCtrl');
		ctrl.startAnimation(false, 1, function () {
			ctrl.node.removeFromParent();
		});

		let spriteNode = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Animation/shunzi/liandui');
		spriteNode.parent = node;
		spriteNode.x = -200;
		let moveAction = cc.moveTo(0.3,cc.v2(0,0));
		moveAction.easing(cc.easeOut(3));
		spriteNode.runAction(cc.sequence([moveAction, cc.fadeOut(0.4), cc.removeSelf()]));
	},

	// 飞机
	showFeijiAnimation: function () {
		let feijiSpriteNode = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Animation/feiji/1q');
		feijiSpriteNode.parent = this.animationNode;
		feijiSpriteNode.x = -800;
		feijiSpriteNode.y = 0;
		let moveAction1 = cc.moveTo(0.6, cc.v2(0, 0));
		moveAction1.easing(cc.easeOut(2));
		let moveAction2 = cc.moveTo(0.6, cc.v2(800, 0));
		moveAction2.easing(cc.easeIn(2));
		feijiSpriteNode.runAction(cc.sequence([moveAction1, moveAction2,cc.removeSelf()]));

		this.scheduleOnce(function () {
			let node = cc.instantiate(this.shunziAnimationPrefab);
			node.parent = this.animationNode;
			node.x = 0;
			node.y = -100;
			let ctrl = node.getComponent('SpriteFrameAnimationWidgetCtrl');
			ctrl.startAnimation(false, 1, function () {
				ctrl.node.removeFromParent();
			});

			let spriteNode = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Animation/feiji/1w');
			spriteNode.parent = node;
			spriteNode.x = -200;
			spriteNode.y = 0;
			let moveAction = cc.moveTo(0.3,cc.v2(0,0));
			moveAction.easing(cc.easeOut(2));
			spriteNode.runAction(cc.sequence([moveAction, cc.fadeOut(0.4), cc.removeSelf()]));
		}.bind(this), 1);
	},

	// 炸弹
	showZhadanAnimation: function () {
		let spriteNode = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Animation/zhadan/o');
		spriteNode.x = -200;
		spriteNode.parent = this.animationNode;
		spriteNode.runAction(cc.sequence([cc.jumpTo(0.3, cc.v2(0, 0), 100, 1), cc.callFunc(function () {
			let node = cc.instantiate(this.zhandanAnimationPrefab);
			node.parent = this.animationNode;
			let ctrl = node.getComponent('SpriteFrameAnimationWidgetCtrl');
			ctrl.startAnimation(false, 1, function () {
				ctrl.node.removeFromParent();
			});
			spriteNode.removeFromParent();

			let zhandanNode = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Animation/zhadan/1');
			zhandanNode.scale = 0.6;
			let action1 = cc.scaleTo(0.5, 1);
			action1.easing(cc.easeBackOut());
			zhandanNode.runAction(cc.sequence([action1, cc.delayTime(0.2), cc.fadeOut(0.3),cc.removeSelf()]));
			zhandanNode.parent = this.animationNode;
		}.bind(this))]));
	},

	// ========== 牌型文字动画通用实现 ==========
	// 资源说明: Animation/sandai、Animation/sidai、Animation/common 等图片素材未制作,
	// 之前引用不存在的资源导致 "load local img fail" 报错刷屏, 统一改用 Label 文字动画.
	_showCardTypeTextAnimation: function (text, outCardCtrl) {
		if (!this.animationNode) return;
		let node = new cc.Node('cardTypeText');
		let label = node.addComponent(cc.Label);
		label.string = text;
		label.fontSize = 60;
		label.lineHeight = 60;
		label.isSystemFontUsed = true;
		node.color = cc.Color.YELLOW;
		let outline = node.addComponent(cc.LabelOutline);
		outline.width = 3;
		outline.color = cc.Color.BLACK;
		node.parent = this.animationNode;
		let pos = (outCardCtrl && outCardCtrl.getCenterPos) ? outCardCtrl.getCenterPos() : {x:0,y:0};
		if (outCardCtrl && outCardCtrl.node) {
			try {
				let p = this.animationNode.convertToNodeSpaceAR(outCardCtrl.node.convertToWorldSpaceAR(pos));
				node.x = p.x; node.y = p.y + 40;
			} catch (e) { node.x = 0; node.y = 40; }
		}
		let up = cc.moveTo(0.2, cc.v2(node.x, node.y + 30));
		node.runAction(cc.sequence([up, cc.delayTime(0.6), cc.fadeOut(0.4), cc.removeSelf()]));
	},

	// ========== G6 新增动画 1. 三带一 / 三带二 (单个 3 连带 N, 非多连飞机) ==========
	// 播放策略: Animation/sandai/sandaiyi|sandai_dui 图片与 sound_sandai* 音效均未制作,
	//          改用文字动画; 三带男女声语音已在 playOutCardSound 播放, 此处不再重复播音效.
	showSandaiAnimation: function (cardType, outCardCtrl) {
		let isTakeTwo = (cardType === gameProto.cardType.THREE_LINE_TAKE_TWO);
		this._showCardTypeTextAnimation(isTakeTwo ? '三带二' : '三带一', outCardCtrl);
	},

	// ========== G6 新增动画 2. 四带 X (四带两单 / 四带两对) ==========
	// 播放策略: Animation/sidai/sidai 图片与 sound_sidai 音效均未制作,
	//          改用文字动画; 四带男女声语音已在 playOutCardSound 播放.
	showSidaiAnimation: function (pos, outCardCtrl) {
		this._showCardTypeTextAnimation('四带牌', outCardCtrl);
	},

	// ========== G6 新增动画 3. 单牌/对子/三张(非三连) 通用文字小动画 ==========
	// 播放策略: Animation/common/single 等图片未制作, 改用文字动画,
	//          在对应出牌位置上方弹出文字, 1s 淡出回收.
	showSingleDoubleThreeAnimation: function (cardType, outCardCtrl) {
		let text = "";
		switch (cardType) {
			case gameProto.cardType.SINGLE: text = "单牌"; break;
			case gameProto.cardType.DOUBLE: text = "对子"; break;
			case gameProto.cardType.THREE:  text = "三张"; break;
			case gameProto.cardType.THREE_LINE: text = "三连"; break;
			default: return;
		}
		this._showCardTypeTextAnimation(text, outCardCtrl);
		// 音乐广播: 单/对/三 对应 playOutCardSound 已经按牌值播 Man_X, 此处不重复.
	},

	// ========== G6 新增动画 4. 春天动画 + 音效广播 给每个玩家 ==========
	// 策略: 优先走 prefab + Animation.play('chuntian'), prefab 缺失就文字兜底;
	//       音效直接播已存在的 sound_win.
	showChuntianAnimation: function () {
		let node = null;
		try { node = cc.instantiate(this.chuntianPrefab); } catch (e) { node = null; }
		if (!node) {
			// 资源说明: Animation/chuntian/chuntian 图片不存在, 用 "春 天" 大字兜底, 避免加载失败报错
			node = new cc.Node('chuntianText');
			let label = node.addComponent(cc.Label);
			label.string = '春 天';
			label.fontSize = 160;
			label.lineHeight = 160;
			label.isSystemFontUsed = true;
			node.color = cc.Color.YELLOW;
			let outline = node.addComponent(cc.LabelOutline);
			outline.width = 5;
			outline.color = cc.Color.RED;
		}
		// 挂到全局动画层 (screen center) — 每个座位玩家都能看到 全屏春天提示
		node.parent = this.animationNode;
		node.x = 0; node.y = 0; node.scale = 0.6;
		let animation = node.getComponent && node.getComponent(cc.Animation);
		if (animation && typeof animation.play === 'function') {
			try { animation.play('chuntian'); } catch (e) { /* ignore */ }
		}
		let popIn = cc.scaleTo(0.4, 1);
		popIn.easing = (popIn.easing && popIn.easing.bind(popIn)) ? popIn.easing(cc.easeBackOut()) : popIn;
		// 兼容: 新版 cc.scaleTo 直接 easing
		if (typeof popIn.easing === 'function') {
			try { popIn.easing(cc.easeBackOut()); } catch(e){ /* ignore */ }
		}
		node.runAction(cc.sequence([
			popIn,
			cc.delayTime(1.6),
			cc.fadeOut(0.4),
			cc.removeSelf()
		]));
		// ========== 音乐广播: 客户端本地播放 (即每个接收 GameResultPush hasChuntian=true 的玩家都在本地播一次) ==========
		// 资源说明: Man_chuntian/Woman_chuntian/sound_chuntian 语音资源未制作, 播放会报
		//          "playSound failed" 刷屏, 直接播放已存在的 sound_win 作为春天音效.
		Global.AudioManager.playSound("Game/PaoDeKuai/Sound/sound_win");
	},

	onGameChat: function (chairID, type, msg) {
		let index = this.getUserChairIndex(chairID);
		let user = this.roomUserInfoArr[chairID];
		let node = this.msgTextNodeArr[index];
		let label = cc.find('Label', node);
		// 先移出再销毁旧表情: destroy() 要到帧末才生效, 连发时 cc.find 会再次找到旧节点
		let oldEmotion = cc.find('emotion', node);
		while (oldEmotion) {
			oldEmotion.name = 'emotion_old';
			oldEmotion.removeFromParent();
			oldEmotion.destroy();
			oldEmotion = cc.find('emotion', node);
		}
		node.opacity = 255;
		if (type == 1) {
			label.active = false;
			let emotionNode = Global.CCHelper.getChatEmotionNode(msg, () => { node.active = false; });
			emotionNode.parent = node;
			emotionNode.setPosition(-70, 0);
			emotionNode.scaleX = node.scaleX;
			emotionNode.name = 'emotion';
			node.setContentSize(130, 110);
			node.active = true; // 与原逻辑一致: 节点立刻激活, 不影响表情节点自身的加载/动画/结束回调
			// 资源未就绪时只把气泡设为透明(不改 active), 避免先看到空背景框; 就绪或最多 2 秒后恢复
			this._emoToken = this._emoToken || {};
			let token = this._emoToken[index] = (this._emoToken[index] || 0) + 1; // 按座位区分, 互不影响
			let t0 = Date.now();
			let ready = false;
			try { ready = this._isEmotionReady(emotionNode); } catch (e) { cc.warn('[PDK] _isEmotionReady err', e); ready = true; }
			cc.log('[PDK] onGameChat 表情 msg=' + msg + ' ready=' + ready);
			if (!ready) {
				node.opacity = 0;
				let tries = 0;
				let check = () => {
					tries++;
					let done = tries >= 40;
					if (this._emoToken[index] !== token || !node.isValid) { this.unschedule(check); return; }
					try { done = done || this._isEmotionReady(emotionNode); } catch (e) { done = true; }
					if (done) {
						this.unschedule(check);
						node.opacity = 255;
						cc.log('[PDK] 表情资源就绪 msg=' + msg + ' 等待 ' + (Date.now() - t0) + 'ms');
					}
				};
				this.schedule(check, 0.05);
			}
		}
		else if(type == 2) {
			let audioindex = ['快点啊，等到花儿都谢了！', '不要吵了，不要吵了。专心玩游戏吧！', '怎么又断线了，网络怎么这么差啊！', '不要走，决战到天亮！', '底牌亮出来绝对吓死你！', '风水轮流转，底裤都输光！', '看我通杀全场，这些钱都是我的！', '不好意思啊，我要离开一会！'].indexOf(msg);
			Global.AudioManager.playSound('Game/ChatAudio/' + ((user.userInfo.sex == 0)? 'man/':'woman/') +audioindex);
			label.getComponent(cc.Label).string = msg;
			this.scheduleOnce(() => {
				node.width = label.width+50;
				node.height = 58;
			}, 0);
			label.active = true;
			node.active = true;
			node.stopAllActions(); 
			node.runAction(cc.sequence(
				cc.delayTime(2),
				cc.callFunc(() => {
					node.active = false;
				})
			));
		}
	},


	onSwitchClick: function () {
		Global.AudioManager.playCommonSoundClickButton();
		let sprite = cc.find('Setting/bg/DismissButton/Sprite', this.node).getComponent(cc.Sprite);
		if (this.gameStarted) {
			Global.CCHelper.updateSpriteFrame('Game/Glob/dismiss', sprite);
		}
		else {
			Global.CCHelper.updateSpriteFrame('Game/Glob/leaveroom', sprite);
		}

		let bg = cc.find('Setting/bg', this.node);
		let url = 'Game/Glob/button1';
		let node = cc.find('Setting/Button/Background', this.node);
		if (!bg.active) {
			url = 'Game/Glob/button2';
			bg.active = true;
			Global.CCHelper.updateSpriteFrame(url, node.getComponent(cc.Sprite));
		}
		else {
			Global.CCHelper.updateSpriteFrame(url, node.getComponent(cc.Sprite));
			bg.active = false;
		}
	},

	onTrustClick: function () {
		Global.AudioManager.playCommonSoundClickButton();
		Global.NetworkManager.notify(GameMessageRouter, gameProto.gameTrushNotify(true));
	},

	onCancelTuoguan: function () {
		Global.AudioManager.playCommonSoundClickButton();
		Global.NetworkManager.notify(GameMessageRouter, gameProto.gameTrushNotify(false));
	},

	onSettingClick: function () {
		Global.AudioManager.playCommonSoundClickButton();
		Global.DialogManager.createDialog("UI/Setting/SettingDialog");
		this.onSwitchClick();
	},

	onRuleClick: function () {
		Global.AudioManager.playCommonSoundClickButton();
		let node = cc.find('Sprite/bg1/RuleButton', this.node);
		if (node.lastClick && Date.now()-node.lastClick < 500) { /* 防止重复点击 */ 
			return;
		}
		node.lastClick = Date.now();
		Global.DialogManager.createDialog('Game/RuleNode', this.getRule());
	},

	getRule: function () {
		let gameRule = this.gameRule;
		console.log('[PDKMainDialog.getRule] gameRule:', gameRule);
		// 参与人数: 取创建房间时的 maxPlayerCount, 缺省按 3 人局
		let maxP = (gameRule && Number(gameRule.maxPlayerCount)) ? Number(gameRule.maxPlayerCount) : 3;
		let rule = {
			'人数：': maxP + '人',
			'玩法：': ['', '经典玩法', '15张玩法', '平江玩法'][gameRule.gameFrameType] + (gameRule.showCardsCount? ' 显示牌数':' 不显示牌数') + (gameRule.fangzuobi? ' 防作弊':'') + (gameRule.heitao3? ' 首局出黑桃3':''),
			'出牌：': (gameRule.bichu? '必须出牌':'可不出牌'),
			'高级：': (gameRule.canTrust? '托管':'不托管') + (gameRule.fourTakeTwo? ' 允许4带2':'') + (gameRule.fourTakeThree? ' 允许4带3':'') + (gameRule.ThreeABomb? ' 三A算炸':'') + (gameRule.chaizhadan? ' 可拆炸弹':'不可拆炸弹') + (gameRule.hongtao10? ' 红桃10双倍':''),
		};
		return rule;
	},

	// 设置弹窗里的"解散房间"(SettingRequestExitGame). 设置弹窗已二次确认, 这里不再弹确认框
	onSettingRequestExit: function () {
		if (!this.gameInited) return;
		if (!this.gameStarted) {
			Global.NetworkManager.notify(RoomMessageRouter, roomProto.userLeaveRoomNotify());
		} else {
			Global.NetworkManager.notify(RoomMessageRouter, roomProto.getAskForDismissNotifyData(true));
		}
		Global.DialogManager.addLoadingCircle();
	},

	onExitClick: function (event, param) {
		Global.AudioManager.playCommonSoundClickButton();
		if (param != 'backhall') {
			this.onSwitchClick();
		}

		if (!this.gameStarted) {
			Global.DialogManager.addPopDialog('确认退出游戏?', function() {
				Global.NetworkManager.notify(RoomMessageRouter, roomProto.userLeaveRoomNotify());
				Global.DialogManager.addLoadingCircle();
			}, function() {});
		}
		else {
			Global.DialogManager.addPopDialog('是否确定发出解散申请？', function() {
				Global.NetworkManager.notify(RoomMessageRouter, roomProto.getAskForDismissNotifyData(true));
				Global.DialogManager.addLoadingCircle();
			}, function() {});
		} 
	},

	hasHeitao3: function (cards) {
		for (let card of cards) {
			if (card == 0x33) {
				return true;
			}
		}
		return false;
	},

	onReadyClick: function () {
		Global.AudioManager.playCommonSoundClickButton();
		this.onBtnClick(null, 'ready');
		cc.find('ready', this.node).active = false;
	},

	onCopyRoomID: function () {
		Global.AudioManager.playCommonSoundClickButton();
		Global.PlatformHelper.copyText(this.getRoomShareText());
	},

	// 复制房号 / 邀请好友 共用同一份文案, 保证两处内容一致
	getRoomShareText: function () {
		let str = '跑得快---房间号：' + this.roomIDLabel.string.slice(3) + ' ';
		let rule = this.getRule();
		for (let key in rule) {
			str += key + rule[key] + ' ';
		}
		// 邀请文案额外带上当前已入座人数, 方便好友判断还差几人
		try {
			let maxP = (this.gameRule && Number(this.gameRule.maxPlayerCount)) ? Number(this.gameRule.maxPlayerCount) : 3;
			let seated = 0;
			for (let i = 0; i < this.roomUserInfoArr.length && i < maxP; ++i) {
				if (this.roomUserInfoArr[i]) seated++;
			}
			if (seated > 0) {
				str += '当前：' + seated + '/' + maxP + '人 ';
			}
		} catch (e) {
			cc.warn('[PDKMainDialog.getRoomShareText] seated count err:', e);
		}
		return str;
	},

	onInviteFriend: function () {
		Global.AudioManager.playCommonSoundClickButton();
		// 邀请好友: 在原生平台调用微信分享, 在 Web 平台回退到复制邀请文案
		let description = this.getRoomShareText();
		let url = Global.ConfigModel.downloadUrl || (Global.Constant.gateServerAddress + '/download');
		let title = '跑得快';
		let imgPath = Global.ConfigModel.iconUrl || (Global.Constant.gateServerAddress + '/icon.png');
		if (cc.sys.isNative) {
			Global.PlatformHelper.wxShareUrl(url, imgPath, title, description, 0);
		} else {
			Global.PlatformHelper.copyText(description);
			Global.DialogManager.addTipDialog('邀请信息已复制到剪贴板，快去粘贴给好友吧！');
		}
	},

	onReview: function () {
		Global.AudioManager.playCommonSoundClickButton();
		Global.NetworkManager.notify(GameMessageRouter, gameProto.gamePreTurnCardsNotify());
	},

	getGameRule: function () {
		return this.gameRule || {};
	},

	onChat: function(fromChairID, toChairID, msg) {
		if (fromChairID == toChairID) {
			let url = 'Chat/vipEmoj/bailaoye/';
			let audio = 'Chat/ChatAnimSound/bailaoye_nan';
			let begin = 1, end = 11;
			if (msg == 22) {
				url = 'Chat/vipEmoj/caishen/';
				audio = 'Chat/ChatAnimSound/caishen_nan';
				begin = 1; end = 22;
			}
			else if (msg == 23) {
				url = 'Chat/vipEmoj/dajidali/';
				audio = 'Chat/ChatAnimSound/dajidali_nan';
				begin = 1; end = 23;
			}
			else if (msg == 24) {
				url = 'Chat/vipEmoj/haoqiyo/';
				audio = 'Chat/ChatAnimSound/haoqiyo_nan';
				begin = 1; end = 12;
			}
			else if (msg == 25) {
				url = 'Chat/vipEmoj/shengqile/';
				audio = 'Chat/ChatAnimSound/shengqile_nan';
				begin = 1; end = 8;
			}
			Global.AudioManager.playSound(audio);

			let node = new cc.Node();
			let sprite = node.addComponent(cc.Sprite);
			let animation = node.addComponent(cc.Animation);
			let urls = [];
			for (let i = begin; i <= end; ++i) {
				urls.push(url+i);
			}
			cc.loader.loadResArray(urls, cc.SpriteFrame, (err, frames) => {
				if (err) {
					console.log(urls, 'load error');
					return;
				}
				let clip = cc.AnimationClip.createWithSpriteFrames(frames, frames.length);
				clip.name = 'emotion';
				clip.speed = 0.5;
				animation.addClip(clip);
				animation.play('emotion');
				node.parent = this.node;
				node.runAction(cc.sequence(
					cc.delayTime(clip.duration+1),
					cc.removeSelf()
				));
			});
		}
		else {
			let node = cc.instantiate(this.chatAnim);
			node.parent = this.node;
			let logic = node.getComponent('ChatAnimal');
			logic.playAnimal(msg);
			let startIndex = this.getUserChairIndex(fromChairID);
			let startPos = cc.find('Head'+(startIndex+1), this.node).getPosition();
			let endIndex = this.getUserChairIndex(toChairID);
			let endPos = cc.find('Head'+(endIndex+1), this.node).getPosition();
			node.setPosition(startPos);
			node.runAction(cc.moveTo(0.5, endPos));
		}
	},

	onVoice: function () {
		Global.AudioManager.playCommonSoundClickButton();
		console.log('onVoice');
	},

	/*
	 * 首轮获取必须先出的牌
	 */
	getFirstOutCard: function (cards) {
		for (let i = 0x33; i <= 0x3C; ++i) {
			for (let j = i; j >= 0x01; j-=0x10) {
				for (let k = 0; k < cards.length; ++k) {
					if (cards[k] == j) {
						return cards[k];
					}
				}
			}
		}
		return null;
	},

	isDismissing: function () {
		return !!this.askForExitArr;
	},

	onRefrush: function (event) {
		if(!this.gameInited) { return; }
		if (event.target.lastClick && Date.now()-event.target.lastClick < 10*1000) {
			Global.DialogManager.addTipDialog('请勿频繁操作');
			return;
		}
		Global.DialogManager.addTipDialog('刷新界面可以修复游戏显示问题');
		event.target.lastClick = Date.now();
		Global.AudioManager.playCommonSoundClickButton();
		console.log("paodekuai-onRefrush", this.getRoomData());
		this.messageCallbackHandler('ReConnectSuccess');
	},

	getIsFirstTurnByChairID: function (chairID) {
		return this.isFirstTurnArray[chairID];
	},

	setTwoPlayerHeadPos: function () {
		let head2 = cc.find('Head2', this.node);
		head2.setPosition(cc.v2(396, 205));
		// let showHandCardNode = cc.find('showHandCardNode', head2);
		// let showOutCardNode = cc.find('showOutCard', head2);
		// showHandCardNode.setPosition(showOutCardNode.getPosition());

		let head3 = cc.find('Head3', this.node);
		head3.setPosition(cc.v2(-396, 205));
		// showHandCardNode = cc.find('showHandCardNode', head3);
		// showOutCardNode = cc.find('showOutCard', head3);
		// showHandCardNode.setPosition(showOutCardNode.getPosition());
	},

	setBanker: function (chairID) {
		let index = this.getUserChairIndex(chairID);
		for (let i = 0; i < 3; ++i) {
			let bankNode = cc.find("Head"+(i+1)+"/banker", this.node);
			if (bankNode) bankNode.active = (i == index);
		}
	},

	// ========== 新功能: 轮到出牌时, 对应玩家头像 light 子节点高亮 ==========
	// 收敛为唯一写入入口 setTurnLight, 防止多处写入导致的回滚.
	// - chairID < 0 或 undefined: 所有 light 关闭 (重置/结算)
	// - 做 cc.find null 防御, 无节点时跳过不 crash
	setTurnLight: function (chairID) {
		let activeIndex = -1;
		if (chairID != null && chairID >= 0 && chairID < 3) {
			try { activeIndex = this.getUserChairIndex(chairID); } catch (e) { activeIndex = -1; }
		}
		for (let i = 0; i < 3; ++i) {
			let lightNode = cc.find('Head'+(i+1)+'/light', this.node);
			if (lightNode) {
				lightNode.active = (i === activeIndex);
			}
		}
	},

});
