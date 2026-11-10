let roomAPI           = require('../../API/RoomAPI');
var RoomProto         = require('../../API/RoomProto');
var RoomMessageRouter = 'game.gameHandler.roomMessageNotify';
var enumeration       = require('../../Constant/enumeration');

cc.Class({
	extends: cc.Component,
	properties: {
	},

	onLoad: function () {
		let data = this.dialogParameters;
		this.init(data.userArray, data.creator);
		if (!this.dialogParameters.isUnionCreate || !this.dialogParameters.isBureauFull) {
			cc.find('ButtonContinue', this.node).active = false;
		}
		if (data.hongBaoList && data.hongBaoList[data.myChairID] >= 0) {
			Global.DialogManager.createDialog("Game/GameHongBaoDialog", {
				score: data.hongBaoList[data.myChairID],
				hongBaoList: data.hongBaoList,
			});
		}
	},

	init: function (userArray, creator) {
		userArray = userArray || [];
		let itemArray = [cc.find('Item1', this.node), cc.find('Item2', this.node), cc.find('Item3', this.node)];
		for (let i = 0; i < userArray.length; ++i) {
			let data = userArray[i];
			let item = itemArray[i];
			cc.find('name', item).getComponent(cc.Label).string = data.nickname;
			let head = cc.find('head', item);
			if (data.winScore >= 0) {
				cc.find('win', item).getComponent(cc.Label).string = '+'+parseInt(data.winScore);
				cc.find('lose', item).active = false;
				cc.find('losemost', item).active = false;
			}
			else {
				cc.find('lose', item).getComponent(cc.Label).string = parseInt(data.winScore);
				cc.find('win', item).active = false;
				cc.find('winmost', item).active = false;
			}
			Global.CCHelper.updateSpriteFrame(data.avatar, head.getComponent(cc.Sprite));
			cc.find('singlescore', item).getComponent(cc.Label).string = data.singleMaxScore;
			cc.find('boomcount', item).getComponent(cc.Label).string = data.boomCount;
			cc.find('wincount', item).getComponent(cc.Label).string = data.winCount;
			cc.find('losecount', item).getComponent(cc.Label).string = data.loseCount;
		}
		if (userArray.length == 2) {
			itemArray[2].active = false;
			itemArray[0].x += 125;
			itemArray[1].x += 125;
		}


		let createrNode = cc.find('Creater', this.node);
		if (creator) {
			let name = cc.find('name', createrNode);
			let id = cc.find('id', createrNode);
			let head = cc.find('head', createrNode);
			name.getComponent(cc.Label).string = creator.nickname;
			id.getComponent(cc.Label).string = creator.uid;
			Global.CCHelper.updateSpriteFrame(creator.avatar, head.getComponent(cc.Sprite));
		}
		else {
			createrNode.active = false;
		}
	},

	onButtonClick: function (event, param) {
        Global.AudioManager.playCommonSoundClickButton();
		if (param == 'back') {
			Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKAllResult');
			// 联盟房间且非盟主解散时, 先通知服务端离开房间
			// fromGameEnd: 由 409 构造的总结算, 任何房间类型都通知服务端离房 (否则大厅会把玩家重新拉回房间)
			if (this.dialogParameters.fromGameEnd ||
				(this.dialogParameters.isUnionCreate &&
				this.dialogParameters.roomDismissReason != enumeration.gameRoomDismissReason.UNION_OWNER_DISMISS)) {
				Global.NetworkManager.notify(RoomMessageRouter, RoomProto.userLeaveRoomNotify());
			}
			// 【修复】无论哪种房间, 都直接 enterHall (关闭所有弹窗 + 销毁 PDKMainDialog + 回大厅/联盟主界面).
			// 原逻辑联盟分支只发 leave 通知, 依赖 USER_LEAVE_ROOM_PUSH → _autoEnterHall 回大厅,
			// 但 _allResultShowing 标记一直为 true 导致 _autoEnterHall 被拦截, 玩家停留在房间界面.
			if (typeof this.dialogParameters.enterHall === 'function') {
				this.dialogParameters.enterHall();
			}
			else {
				cc.error('[PDKAllResult] enterHall 未传入');
			}
		}
		else if(param == 'share') {
			let imgPath = Global.CCHelper.capScreen(this.node);
			Global.PlatformHelper.wxShareImg(imgPath, 0);
		}
		else if(param == 'continue') {
			Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKAllResult'); 
			roomAPI.roomMessageNotify(RoomProto.getRoomSceneInfoNotify()); 
		}
	},
});

