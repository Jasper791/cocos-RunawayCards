var RoomProto         = require('../API/RoomProto');
var RoomMessageRouter = 'game.gameHandler.roomMessageNotify';

cc.Class({
	extends: cc.Component,
	properties: {
	},

	onLoad: function () {
		Global.MessageCallback.addListener('RoomMessagePush', this);
		this._closing = false;
		this.refrush(this.dialogParameters);
	},

	refrush: function (data) {
		console.log('[DismissNode] refrush', JSON.stringify(data));
		if (data.tm != null) this.tm = data.tm;

		let nameArr    = data.nameArr    || [];
		let chairIDArr = data.chairIDArr || [];
		let onlineArr  = data.onlineArr  || [];
		let avatarArr  = data.avatarArr  || [];

		let item = cc.find('item1', this.node);
		let layout = cc.find('Layout', this.node);
		for (let node of layout.children) {
			node.destroy();
		}

		let refuser = null;
		for (let i = 0; i < nameArr.length; ++i) {
			if (nameArr[i] == null) {
				continue;
			}
			let node = cc.instantiate(item);
			node.parent = layout;
			node.active = true;
			node.y = 0;

			cc.find('name', node).getComponent(cc.Label).string = nameArr[i] || '';

			// null/undefined = 未表态, true = 同意, 其它(false 等) = 拒绝
			let st = chairIDArr[i];
			let agree  = (st == true);
			let refuse = (st != null && st != true);

			let jiesan = cc.find('jiesan', node);
			jiesan.active = agree;

			// 拒绝图标: item1/jujue (同意=jiesan 对勾, 拒绝=jujue 红叉, 未表态=都隐藏)
			let jujueIcon = cc.find('jujue', node);
			if (jujueIcon) jujueIcon.active = refuse;
			if (refuse && refuser == null) {
				refuser = nameArr[i] || '有玩家';
			}

			cc.find('online', node).getComponent(cc.Label).string = onlineArr[i] ? '在线' : '离线';
			if (avatarArr[i]) {
				try {
					Global.CCHelper.updateSpriteFrame(avatarArr[i], cc.find('head', node).getComponent(cc.Sprite));
				} catch (e) {
					console.error('[DismissNode] updateSpriteFrame err', e);
				}
			}
		}

		// 有人拒绝: 展示拒绝状态, 隐藏按钮, 稍后自动关闭
		if (refuser != null) {
			this._closing = true;
			cc.find('jujue', this.node).active = false;
			cc.find('tongyi', this.node).active = false;
			Global.DialogManager.addTipDialog(refuser + ' 拒绝解散房间');
			this.scheduleOnce(() => {
				if (Global.DialogManager.isDialogExit('Game/DismissNode')) {
					Global.DialogManager.destroyDialog('Game/DismissNode');
				}
			}, 1.2);
			return;
		}

		if (chairIDArr[this.dialogParameters.myChairID] == true) {
			cc.find('jujue', this.node).active = false;
			cc.find('tongyi', this.node).active = false;
		}
		this.scheduleOnce(() => {
			if (layout.width >= 500) {
				cc.find('bg', this.node).width = layout.width + 100;
			}
		}, 0);
	},

	messageCallbackHandler: function(router, msg) {
		if (router === 'RoomMessagePush') {
			if(msg.type === RoomProto.ASK_FOR_DISMISS_PUSH) {
				this.refrush(msg.data);
			}
			else if(msg.type === RoomProto.ROOM_DISMISS_PUSH) {
				Global.DialogManager.destroyDialog('Game/DismissNode');
			}
		}
	},

	onButtonClick: function (event, param) {
		if (param == 'tongyi') {
			Global.NetworkManager.notify(RoomMessageRouter, RoomProto.getAskForDismissNotifyData(true));
		}
		else if (param == 'jujue') {
			Global.NetworkManager.notify(RoomMessageRouter, RoomProto.getAskForDismissNotifyData(false));
			Global.DialogManager.addTipDialog('已拒绝解散房间');
			Global.DialogManager.destroyDialog('Game/DismissNode');   // 本地立即关闭, 不等服务端
		}
	},

	onDestroy: function () {
		Global.MessageCallback.removeListener('RoomMessagePush', this);
	},

	update: function (dt) {
		if (this.tm == null) return;
		this.tm -= dt;
		let label = cc.find('second', this.node).getComponent(cc.Label);
		label.string = Math.max(0, Math.floor(this.tm)) + '秒';
		if (this.tm < 0 && !this._closing) {
			this._closing = true;
			Global.DialogManager.destroyDialog('Game/DismissNode');
		}
	},
});
