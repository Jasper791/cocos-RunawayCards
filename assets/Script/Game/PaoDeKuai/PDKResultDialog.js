let roomProto         = require('../../API/RoomProto');
let roomAPI           = require('../../API/RoomAPI');
var RoomMessageRouter = 'game.gameHandler.roomMessageNotify';

cc.Class({
    extends: cc.Component,

    properties: {
        rowTitleNode: cc.Node,
        resultInfoItemArr: [cc.Node],
        lostNode: cc.Node,
        winNode: cc.Node,
        frameBg: cc.Node,
        btnNode: cc.Node,
        rowTitleGold: cc.Label,
        // ========== 需求: 最后一局单局结算按钮文案改为"关闭" ==========
        // 如果预制体中"返回大厅"是美术图片(Sprite)而不是 Label, 在编辑器里把"关闭"文字按钮图拖到这里;
        // 如果是 Label 则无需配置, 代码会直接改文字.
        closeSpriteFrame: {
            default: null,
            type: cc.SpriteFrame,
        },
    },

    onLoad () {
		// 【修复】主界面已销毁/已回大厅时, 本弹窗不应再出现 (异步加载完成时才发现已回大厅的情况)
		let _main = this.dialogParameters && this.dialogParameters.pdkMainDialog;
		if (!_main || !_main.isValid || _main._hallEntered) {
			this._dead = true;
			this.node.destroy();
			return;
		}
		this.tick = 30;
        let resultData = this.dialogParameters.resultData;
        let myChairID = this.dialogParameters.myChairID;
        this.showAnimation(resultData.winChairID === myChairID);

        if (resultData.winChairID === myChairID){
            this.lostNode.active = false;
            this.winNode.active = true;
        } 
		else {
            this.lostNode.active = true;
            this.winNode.active = false;
        }

		let item = cc.find('Item', this.node);
		for (let i = 0; i < 3; ++i) {
			if (resultData.nicknameArr[i] == null) {
				continue;
			}
			let node = cc.instantiate(item);
			node.parent = cc.find('Layout', this.node);
			node.active = true;

			let nameLabel = cc.find('name', node).getComponent(cc.Label);
			nameLabel.string = Global.UserModel.convertNickname(resultData.nicknameArr[i]);

			let idLabel = cc.find('id', node).getComponent(cc.Label);
			idLabel.string = 'ID:' + (resultData.idArr[i] || '');

			let headSprite = cc.find('head', node).getComponent(cc.Sprite);
			Global.CCHelper.updateSpriteFrame(resultData.headArr[i], headSprite);

			let card = cc.find('Card', node);
			// ========== 修复: resultData.allHandCards[i].concat is not a function ==========
			// 跑得快服务端 allHandCards[i] 是一维牌值数组(number 元素), 原代码按斗地主二维
			// (按手数分组)遍历 → number.concat 抛 TypeError 中断 onLoad → 结算面板内容显示不全.
			let handCards = (resultData.allHandCards && Array.isArray(resultData.allHandCards[i])) ? resultData.allHandCards[i] : [];
			for (let j = 0; j < handCards.length; ++j) {
				if (handCards[j] == null) { continue; }
				let cardNode = cc.instantiate(card);
				cardNode.parent = cc.find('Layout', node);
				cardNode.active = true;
				cardNode.y = 0;
				Global.CCHelper.updateSpriteFrame('Game/Cards/' + handCards[j], cardNode.getComponent(cc.Sprite));
			}

			// ========== 修复: 本局得分显示防御 ==========
			// 原代码 gold 为 undefined 时 loseLabel.string = undefined → Cocos 2.4 显示为空白,
			// 且 win/lose 节点 active 状态可能残留. 现明确三态互斥: 正数显示 +N / 负数显示 -N / 无数据隐藏.
			let gold = (resultData.winArr && resultData.winArr[i] != null) ? resultData.winArr[i] : null;
			let winLabel = cc.find('win', node).getComponent(cc.Label);
			let loseLabel = cc.find('lose', node).getComponent(cc.Label);
			if (gold != null && gold > 0) {
				winLabel.node.active = true;
				loseLabel.node.active = false;
				winLabel.string = '+' + gold;
			}
			else if (gold != null && gold < 0) {
				winLabel.node.active = false;
				loseLabel.node.active = true;
				loseLabel.string = String(gold);
			}
			else {
				winLabel.node.active = false;
				loseLabel.node.active = false;
			}

			let restArr = (resultData.allCardArr && Array.isArray(resultData.allCardArr[i])) ? resultData.allCardArr[i] : [];
			let restLabel = cc.find('rest', node).getComponent(cc.Label);
			restLabel.string = '剩余牌数：' + restArr.length;

			// ========== 修复: "炸弹数：undefined" ==========
			// 原代码读 resultData.bombArr[i], 但服务端 bombArr=BombChairIDs 是"出过炸弹的 chairID 去重列表",
			// 按座位索引取值语义完全错位 → 大多数座位取到 undefined.
			// 服务端已新增 bombCountArr(每人实际出炸弹次数), 此处改读它, 缺失时兜底 0.
			let bombCount = (resultData.bombCountArr && resultData.bombCountArr[i] != null) ? resultData.bombCountArr[i] : 0;
			let bombLabel = cc.find('bomb', node).getComponent(cc.Label);
			bombLabel.string = '炸弹数：' + bombCount;

			cc.find('icon', node).active = (resultData.winChairID == i);
		}

		// if (resultData.idArr[2] == null) { /* 两个玩家 */
		// 	// ========== 防御: 2 人局 chair2 不存在, allCardArr[2] 为 undefined 时 for...of 抛 TypeError 中断 onLoad ==========
		// 	let restCards = (resultData.allCardArr && Array.isArray(resultData.allCardArr[2])) ? resultData.allCardArr[2] : [];
		// 	let restLayout = cc.find('Rest/RestCards', this.node);
		// 	let item = cc.find('card', restLayout);
		// 	for (let card of restCards) {
		// 		let node = cc.instantiate(item);
		// 		Global.CCHelper.updateSpriteFrame('Game/Cards/'+card, node.getComponent(cc.Sprite));
		// 		node.parent = restLayout;
		// 		node.active = true;
		// 	}
		// 	cc.find('Rest', this.node).active = true;
		// }

		let cancelBtn = cc.find('btnNode/btn_cancel_n', this.node);
		if (this.dialogParameters.isBureauFull) {
			// ========== 需求: 局数已满时显示按钮 ==========
			// btnNode 保持显示, 只保留该按钮, 隐藏"准备"按钮和倒计时
			cc.find('btnNode', this.node).active = true;
			if (cancelBtn) {
				cancelBtn.active = true;
				// 按钮实际行为是关闭本弹窗并进入总结算(并非直接回大厅), 文案改为"关闭"
				this.setCancelBtnToClose(cancelBtn);
			}
			let readyBtn = cc.find('btnNode/btn_continue_n', this.node);
			if (readyBtn) { readyBtn.active = false; }
			let clock = cc.find('btnNode/Clock', this.node);
			if (clock) { clock.active = false; }
			// 满局时不显示"继续"按钮
			let continueBtn = cc.find('ContinueBtn', this.node);
			if (continueBtn) { continueBtn.active = false; }
		}
		else {
			// ========== 需求: 局数未用完时隐藏"返回大厅"按钮, 只能继续下一局 ==========
			if (cancelBtn) { cancelBtn.active = false; }
		}
    },

	// ========== 需求: 最后一局单局结算按钮文案 "返回大厅" → "关闭" ==========
	// 兼容两种预制体结构:
	//   1) 按钮文字是 cc.Label (含 RichText): 直接改文字
	//   2) 按钮文字是美术图 (Sprite): 使用编辑器配置的 closeSpriteFrame 替换
	setCancelBtnToClose: function (cancelBtn) {
		let label = cancelBtn.getComponentInChildren(cc.Label);
		if (label) {
			label.string = '关闭';
			return;
		}
		let richText = cancelBtn.getComponentInChildren(cc.RichText);
		if (richText) {
			richText.string = '关闭';
			return;
		}
		if (!this.closeSpriteFrame) {
			cc.warn('[PDKResultDialog] btn_cancel_n 未找到 Label, 且未配置 closeSpriteFrame, 按钮文案未修改');
			return;
		}
		// 优先替换按钮子节点上的文字图, 没有子 Sprite 则替换按钮本身
		let sprites = cancelBtn.getComponentsInChildren(cc.Sprite);
		let target = null;
		for (let i = 0; i < sprites.length; ++i) {
			// getComponentsInChildren 包含自身, 子节点优先
			if (sprites[i].node !== cancelBtn) {
				target = sprites[i];
				break;
			}
		}
		if (!target) {
			target = cancelBtn.getComponent(cc.Sprite);
		}
		if (target) {
			target.spriteFrame = this.closeSpriteFrame;
		}
	},

    // 满局时进入总结算; 回调未就绪由 PDKMainDialog._finalResultFallback 兜底(补弹或回大厅)
    _showAllResult: function () {
		let main = this.dialogParameters.pdkMainDialog;
		if (!main) { return; }
		if (typeof main.showPDKAllResultFuc === 'function') {
			main.showPDKAllResultFuc();
		}
		else if (!main._allResultShowing) {
			cc.warn('[PDKResultDialog] showPDKAllResultFuc 尚未就绪, 交给主界面兜底');
		}
	},

    onBtnClick: function (event, parameters) {
		Global.AudioManager.playCommonSoundClickButton();
		try {
			if (parameters === 'ready') {
				if (!this.dialogParameters.isBureauFull) {
					roomAPI.roomMessageNotify(roomProto.userReadyNotify());
				}
				else {
					this._showAllResult();
				}
			}
			else if (parameters === 'exit') {
				if (this.dialogParameters.isBureauFull) {
					this._showAllResult();
				}
			}
		}
		finally {
			// 无论上面是否抛错, 都保证弹窗被关闭
			// 【修复】DialogManager 未登记时(孤儿节点)destroyDialog 只会报错不会销毁, 这里直接销毁自身节点兜底
			try {
				if (Global.DialogManager.isDialogExit('Game/PaoDeKuai/PDKResultDialog')) {
					Global.DialogManager.destroyDialog('Game/PaoDeKuai/PDKResultDialog');
				}
			} catch (e) {}
			if (this.node && this.node.isValid) { this.node.destroy(); }
		}
	},

    showAnimation: function (isWin) {
        {
            let title = null;
            if (isWin){
                title = this.winNode.getChildByName('titleBg');
            }else{
                title = this.lostNode.getChildByName('titleBg');
            }
            title.scale = 3;
            let action = cc.scaleTo(0.3, 1);
            action.easing(cc.easeIn(3));
            title.runAction(action);
        }
        {
            // ========== 用户反馈: 结算面板内容显示太快前延迟过长 (原 0.3~0.7s 起步渐显, 玩家感觉"很长时间才显示") ==========
            // 压缩: 背景立即淡入 / 表头 0.1s / 结果行 0.15s 起步, 全部内容 0.3s 内可见; 标题缩放保留 (0.3s 视觉冲击)
            this.frameBg.opacity = 0;
            this.frameBg.runAction(cc.sequence([cc.delayTime(0.05), cc.fadeTo(0.2, 100)]));
        }
        {
            this.rowTitleNode.runAction(cc.sequence([cc.hide(), cc.delayTime(0.1), cc.show()]));
            for (let i = 0; i < this.resultInfoItemArr.length; ++i){
                let node = this.resultInfoItemArr[i];
                if (!node) { continue; }
                node.opacity = 0;
                node.runAction(cc.sequence([cc.delayTime(0.15 + i * 0.05), cc.fadeIn(0.15)]));
            }
        }
        /*{
            this.btnNode.scale = 0.1;
            let action1 = cc.scaleTo(0.3, 1);
            action1.easing(cc.easeBackIn());
            this.btnNode.runAction(cc.sequence([cc.delayTime(1.5), action1]));
        }*/
    },

	update: function (dt) {
		if (this._dead) { return; }
		if (this.dialogParameters.isDismissing && this.dialogParameters.isDismissing()) { return; }
		this.tick -= dt;
		let second = Math.floor(this.tick);
		if (second <= 0) {
			cc.find('btnNode/Clock', this.node).active = false;
		}
		else {
			cc.find('btnNode/Clock/Label', this.node).getComponent(cc.Label).string = second;
		}
	},
});
