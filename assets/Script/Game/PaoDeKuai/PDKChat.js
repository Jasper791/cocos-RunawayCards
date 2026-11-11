var PDKProto           = require('./PDKProto');
var GameMessageRouter = 'game.gameHandler.gameMessageNotify';
var LOG_TAG = '[PDKChat]';
var EMOTION_COUNT = 24; // 表情数量: 0 ~ 23

cc.Class({
	extends: cc.Component,
	properties: {
	},

	onLoad: function () {
		// 只缓存节点引用, 不在这里创建表情 / 加载图片 (避免拖慢进房间).
		// 表情列表在第一次打开聊天面板时才构建, 见 _buildEmotionList().
		this.emotionLayout = cc.find('Panel/EmotionScrollView/view/content', this.node);
		this.emotionNode = cc.find('emotion', this.node);
		this._emotionBuilt = false;
		cc.log(`${LOG_TAG} onLoad emotionLayout=${!!this.emotionLayout} emotionNode=${!!this.emotionNode} (表情延迟到首次打开面板时加载)`);
	},

	/**
	 * 构建表情列表 (只执行一次).
	 */
	_buildEmotionList: function () {
		if (this._emotionBuilt) {
			return;
		}
		if (!this.emotionLayout || !this.emotionNode) {
			cc.warn(`${LOG_TAG} _buildEmotionList 失败: emotionLayout=${!!this.emotionLayout} emotionNode=${!!this.emotionNode}`);
			return;
		}
		this._emotionBuilt = true;
		let t0 = Date.now();
		for (let i = 0; i < EMOTION_COUNT; ++i) {
			let node = cc.instantiate(this.emotionNode);
			let path = `Chat/Emotion/${i}/${i}_se`;
			Global.CCHelper.updateSpriteFrame(path, node.getComponent(cc.Sprite));
			node.on(cc.Node.EventType.TOUCH_END, this.onEmotionClick.bind(this, i), this);
			node.parent = this.emotionLayout;
			node.active = true;
		}
		cc.log(`${LOG_TAG} _buildEmotionList 完成, 发起 ${EMOTION_COUNT} 个表情加载, 耗时 ${Date.now() - t0}ms`);
	},

	onEmotionClick: function (param) {
        Global.AudioManager.playCommonSoundClickButton();
		let id = parseInt(param);
		let canSend = this.getCanSendChat();
		cc.log(`${LOG_TAG} onEmotionClick param=${param} (type=${typeof param}), parseInt=${id}, isNaN=${isNaN(id)}, canSend=${canSend}`);
		if (canSend) {
			let msg = PDKProto.gameChatNotify(1, id, null);
			cc.log(`${LOG_TAG} 发送表情 router=${GameMessageRouter}, msg=${JSON.stringify(msg)}`);
			Global.NetworkManager.notify(GameMessageRouter, msg);
		}
		else {
			cc.warn(`${LOG_TAG} 表情发送被冷却限制, chatCool=${Global.Constant.chatCool}`);
			Global.DialogManager.addTipDialog(`聊天太频繁，请${Global.Constant.chatCool}秒后再发！`);
		}
		this.onCloseClick();
	},

	onTextClick: function (event, param) {
        Global.AudioManager.playCommonSoundClickButton();
		let text = [ '',
			'快点啊，等到花儿都谢了！',
			'不要吵了，不要吵了。专心玩游戏吧！',
			'怎么又断线了，网络怎么这么差啊！',
			'不要走，决战到天亮！',
			'底牌亮出来绝对吓死你！',
			'风水轮流转，底裤都输光！',
			'看我通杀全场，这些钱都是我的！',
			'不好意思啊，我要离开一会！',
		][parseInt(param)];
		let canSend = this.getCanSendChat();
		cc.log(`${LOG_TAG} onTextClick param=${param}, text=${text}, canSend=${canSend}`);
		if (canSend) {
			let msg = PDKProto.gameChatNotify(2, text, null);
			cc.log(`${LOG_TAG} 发送快捷文字 router=${GameMessageRouter}, msg=${JSON.stringify(msg)}`);
			Global.NetworkManager.notify(GameMessageRouter, msg);
		}
		else {
			cc.warn(`${LOG_TAG} 文字发送被冷却限制, chatCool=${Global.Constant.chatCool}`);
			Global.DialogManager.addTipDialog(`聊天太频繁，请${Global.Constant.chatCool}秒后再发！`);
		}
		this.onCloseClick();
	},

	onButtonClick: function (event, param) {
        Global.AudioManager.playCommonSoundClickButton();
		cc.log(`${LOG_TAG} onButtonClick 打开聊天面板`);
		cc.find('bg', this.node).active = true;
		cc.find('Panel', this.node).active = true;
		cc.find('Button', this.node).active = false;
		// 首次打开面板时才创建表情并加载图片
		this._buildEmotionList();
	},

	onChatClick: function (event, param) {
        Global.AudioManager.playCommonSoundClickButton();
		let edit = cc.find('Panel/EditBox', this.node);
		let text = edit.getComponent(cc.EditBox).string;
		cc.log(`${LOG_TAG} onChatClick text="${text}", length=${text.length}`);
		if (text.length > 0) {
			let canSend = this.getCanSendChat();
			if (canSend) {
				let msg = PDKProto.gameChatNotify(2, text, null);
				cc.log(`${LOG_TAG} 发送输入文字 router=${GameMessageRouter}, msg=${JSON.stringify(msg)}`);
				Global.NetworkManager.notify(GameMessageRouter, msg);
			}
			else {
				cc.warn(`${LOG_TAG} 输入文字发送被冷却限制, chatCool=${Global.Constant.chatCool}`);
				Global.DialogManager.addTipDialog(`聊天太频繁，请${Global.Constant.chatCool}秒后再发！`);
			}
			this.onCloseClick();
		}
	},

	onCloseClick: function (event, param) {
		if (event) {
			Global.AudioManager.playCommonSoundClickButton();
		}
		cc.log(`${LOG_TAG} onCloseClick 关闭聊天面板`);
		cc.find('bg', this.node).active = false;
		cc.find('Panel', this.node).active = false;
		cc.find('Button', this.node).active = true;
		let edit = cc.find('Panel/EditBox', this.node);
		edit.getComponent(cc.EditBox).string = '';
	},

	onToggleClick: function (event, param) {
		cc.log(`${LOG_TAG} onToggleClick param=${param}`);
		if (param == 'emotion') {
			cc.find('Panel/EmotionScrollView', this.node).active = true;
			cc.find('Panel/MsgScrollView', this.node).active = false;
			// 兜底: 若面板是被其它路径打开的, 切到表情页时也保证已构建
			this._buildEmotionList();
		}
		else if (param == 'msg') {
			cc.find('Panel/EmotionScrollView', this.node).active = false;
			cc.find('Panel/MsgScrollView', this.node).active = true;
		}
	},

	getCanSendChat: function () {
		if (this.chatRecord == null) {
			this.chatRecord = Date.now();
			return true;
		}
		else if (Date.now()-this.chatRecord >= Global.Constant.chatCool*1000) {
			this.chatRecord = Date.now();
			return true;
		}
		cc.log(`${LOG_TAG} getCanSendChat=false, 距上次发送 ${Date.now()-this.chatRecord}ms, 需要 ${Global.Constant.chatCool*1000}ms`);
		return false;
	},
});
