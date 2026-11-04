let gameLogic = require('./PDKGameLogic');
let gameProto = require('./PDKProto');
let analyseOutCard = require('./PDKAnalyseOutCard');

cc.Class({
    extends: cc.Component,

    properties: {
    },
    
    onLoad: function () {
		this.isTouchListening = false;
    },

    initWidget: function () {
        this.cardNodeArr = [];
        this.selectedCardArr = [];
        this.searchOutCardResultArr = [];
        this.ignoreCardValueArr = [];
    },

    resetWidget: function () {
		this.node.stopAllActions();
		this.unscheduleAllCallbacks();
        this.node.removeAllChildren();
        this.removeTouchCardEvent();
        this.cardNodeArr = [];
        this.selectedCardArr = [];
    },
    
    onSendCard: function (cardDataArr, isTween, cb) {
        for (let i = 0; i < cardDataArr.length; ++i){
            this.addCardNode(cardDataArr[i], i, isTween, function (index) {
                Global.Utils.invokeCallback(cb, index);
            }.bind(this));
        }
    },

    startGame: function () {
		this.addTouchCardEvent();
    },

    addCardNode: function (cardData, i, isTween, finishedAllCB) {
        let node = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Card/' + cardData);
        node.cardData = cardData;
        node.cardUp = false;
        node.zIndex = i + 1;
        this.cardNodeArr.push(node);
        if (isTween){
            this.scheduleOnce(function () {
                node.parent = this.node;
                Global.Utils.invokeCallback(finishedAllCB, i + 1);
            }.bind(this), (i + 1) * 0.1);
        }else{
            node.parent = this.node;
            Global.Utils.invokeCallback(finishedAllCB, i + 1);
        }
    },

    addTouchCardEvent: function () {
		if (!this.isTouchListening) {
			this.isTouchListening = true;
			this.node.on(cc.Node.EventType.TOUCH_START, this.onTouchCardStart, this);
			this.node.on(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
			this.node.on(cc.Node.EventType.TOUCH_END, this.onTouchCardEnd, this);
			this.node.on(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCardEnd, this);
		}
    },

    removeTouchCardEvent: function () {
		if (this.isTouchListening) {
			this.isTouchListening = false;
			this.node.off(cc.Node.EventType.TOUCH_START, this.onTouchCardStart, this);
			this.node.off(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
			this.node.off(cc.Node.EventType.TOUCH_END, this.onTouchCardEnd, this);
			this.node.off(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCardEnd, this);
		}
    },

    onTouchCard: function(node) {
        if (!node) return;
        node.cardUp = !node.cardUp;
        node.y = !node.cardUp?0:30;
        if (node.cardUp){
            this.selectedCardArr.push(node.cardData);
        }else{
            let index = this.selectedCardArr.indexOf(node.cardData);
            if (index >= 0){
                this.selectedCardArr.splice(index, 1);
            }
        }
    },

    onTouchCardStart: function (event) {
        let touchStartPos = this.node.convertToNodeSpaceAR(event.touch.getLocation());
        this.touchStartCardIndex = this.getTouchPosIndex(touchStartPos);
    },

    onTouchMove: function (event) {
        let curPos = this.node.convertToNodeSpaceAR(event.touch.getLocation());
        let index = this.getTouchPosIndex(curPos);
        for (let i = 0; i < this.cardNodeArr.length; ++i){
            let node = this.cardNodeArr[i];
			let preColor = node.color;
            node.color = ((i >= this.touchStartCardIndex && i <= index) || (i >= index && i <= this.touchStartCardIndex))?cc.Color.GRAY:cc.Color.WHITE;
			let curColor = node.color;
			if (preColor.r != curColor.r) {
				Global.AudioManager.playSound("Game/PaoDeKuai/Sound/sound_select_card");
			}
        }
    },

    onTouchCardEnd: function (event) {
        let curPos = this.node.convertToNodeSpaceAR(event.touch.getLocation());
        let index = this.getTouchPosIndex(curPos);
        let count = 0;
        for (let i = 0; i < this.cardNodeArr.length; ++i){
            let node = this.cardNodeArr[i];
            node.color = cc.Color.WHITE;
            if ((i >= this.touchStartCardIndex && i <= index) || (i >= index && i <= this.touchStartCardIndex)){
                this.onTouchCard(node);
                count++;
            }
        }
        Global.AudioManager.playSound("Game/PaoDeKuai/Sound/sound_select_card");

        if (this.selectedCardArr.length <= 4 || count <= 4) return;
		let pdkMainLogic = this.node.parent.getComponent('PDKMainDialog');
		let gameRule = pdkMainLogic.getGameRule();
        if (gameLogic.getCardType(this.selectedCardArr, gameRule) !== gameProto.cardType.ERROR) return;

        // ========== 自动筛选: 多选含干扰牌时, 匹配"保留张数最多"的合法牌型 ==========
        // 策略: 遍历 顺子/连对/纯飞机/三带一/三带二/炸弹 的所有组合, 取保留张数最多者
        // (剔除最少 = 最贴近玩家拖动意图), 再通过 setSelectedCard(toggle 语义) 取消其余干扰牌.
        // 例1: 拖 [3,3,4,4,5,5,6,6,7] 意图连对33-66 → 保留8张连对, 取消干扰牌7
        //      (旧逻辑固定顺子优先 → 只留5张顺子错剔4张好牌).
        // 例2: 拖 [333,444,5] 意图纯飞机 → 保留333444, 取消5 (旧逻辑缺 THREE_LINE 分支漏处理).
        let cardTypeResultArr = [];
        // 先点选后拖选会产生乱序 selectedCardArr, 部分分析函数(TAKE_ONE/TAKE_TWO等)不内部排序, 统一传排序副本
        analyseOutCard.analyseOutCardTypeActive(gameLogic.sortCardList(this.selectedCardArr.slice()), cardTypeResultArr);
        let priorityTypes = [
            gameProto.cardType.SINGLE_LINE,
            gameProto.cardType.DOUBLE_LINE,
            gameProto.cardType.THREE_LINE,
            gameProto.cardType.THREE_LINE_TAKE_ONE,
            gameProto.cardType.THREE_LINE_TAKE_TWO,
            gameProto.cardType.BOMB_CARD,
        ];
        let bestCardDataArr = null;
        for (let t = 0; t < priorityTypes.length; ++t){
            let result = cardTypeResultArr[priorityTypes[t]];
            if (!result || result.cardTypeCount <= 0) continue;
            for (let i = 0; i < result.cardTypeCount; ++i){
                let candidate = result.cardDataArr[i];
                if (!candidate || candidate.length === 0) continue;
                if (!bestCardDataArr || candidate.length > bestCardDataArr.length){
                    bestCardDataArr = candidate;
                }
            }
        }
        if (bestCardDataArr){
            // 从选中副本中移除最匹配牌型 → 剩余即干扰牌 → toggle 取消它们
            let selectedCardArr = this.selectedCardArr.slice();
            gameLogic.removeCard(bestCardDataArr, selectedCardArr);
            this.setSelectedCard(selectedCardArr);
        }
    },

    getTouchPosIndex: function (pos) {
		if (this.cardNodeArr.length > 0) {
			let lastNode = this.cardNodeArr[this.cardNodeArr.length - 1];
			if (pos.x >= lastNode.x - lastNode.width/2){
				return this.cardNodeArr.length - 1;
			}else{
				let len = lastNode.x - lastNode.width/2 - pos.x;
				let offset = lastNode.width - 105;
				let index = this.cardNodeArr.length - Math.floor(len/offset) - 2;
				if (index < 0) index = 0;
				return index;
			}
		}
	},

    getSelectedCard: function () {
        return this.selectedCardArr;
    },

    getAllCard: function () {
        let cardDataArr = [];
        for (let i = 0; i < this.cardNodeArr.length; ++i){
            cardDataArr.push(this.cardNodeArr[i].cardData);
        }
        return cardDataArr;
    },

    setSelectedCard: function (cardDataArr) {
        for (let i = 0; i < cardDataArr.length; ++i){
            let cardData = cardDataArr[i];
            for (let j = 0; j < this.cardNodeArr.length; ++j) {
                if (this.cardNodeArr[j].cardData === cardData) {
                    this.onTouchCard(this.cardNodeArr[j]);
                    break;
                }
            }
        }
    },

    resetCardPos: function () {
        for (let i = 0; i < this.cardNodeArr.length; ++i){
            let node = this.cardNodeArr[i];
            if (node.cardUp){
                node.cardUp = false;
                node.y = 0;
            }
        }
        this.selectedCardArr = [];
    },

    addCard: function (cardDataArr, cb) {
        function nodeMove(node) {
            node.runAction(cc.sequence([cc.delayTime(1), cc.callFunc(function () {
                node.cardUp = false;
                node.y = 0;
                Global.Utils.invokeCallback(cb);
            })]));
        }
        for (let i = 0; i < cardDataArr.length; ++i){
            let cardData = cardDataArr[i];
            let node = Global.CCHelper.createSpriteNode('Game/PaoDeKuai/Card/' + cardData);
            node.cardData = cardData;
            node.cardUp = true;
            node.y = 30;
            node.parent = this.node;
            let cardValue = gameLogic.getCardLogicValue(cardData);
            for (let j = 0; j < this.cardNodeArr.length; ++j){
                let tempCardData = this.cardNodeArr[j].cardData;
                let tempCardValue = gameLogic.getCardLogicValue(tempCardData);
                if (tempCardValue < cardValue || (tempCardValue === cardValue && tempCardData < cardData)){
                    this.cardNodeArr.splice(j, 0, node);
                    break;
                }
                if (j === this.cardNodeArr.length - 1){
                    this.cardNodeArr.push(node);
                    break;
                }
            }
            nodeMove(node, (i === (cardDataArr.length - 1))?cb:null);
        }
        // 重新设置数序
        for(let i = 0; i < this.cardNodeArr.length; ++i){
            this.cardNodeArr[i].zIndex = i + 1;
        }
    },
    
    removeCard: function (cardDataArr) {
        this.selectedCardArr = [];
        for (let i = 0; i < cardDataArr.length; ++i){
            let cardData = cardDataArr[i];
            for (let j = 0; j < this.cardNodeArr.length; ++j){
                if (this.cardNodeArr[j].cardData === cardData){
                    this.cardNodeArr[j].destroy();
                    this.cardNodeArr.splice(j, 1);
                    break;
                }
            }
        }
    },

    searchOutCard: function (turnCardDataArr) {
        let handCardDataArr = [];
        for (let i = 0; i < this.cardNodeArr.length; ++i){
            handCardDataArr.push(this.cardNodeArr[i].cardData);
        }

		let pdkMainLogic = this.node.parent.getComponent('PDKMainDialog');
		let gameRule = pdkMainLogic.getGameRule();
        if (this.searchOutCardResultArr.length > 0){
            // 移除牌
            let lastSearchOutCardResult = this.searchOutCardResultArr[this.searchOutCardResultArr.length - 1];
            let cardType = gameLogic.getCardType(lastSearchOutCardResult, gameRule);
            if (cardType === gameProto.cardType.THREE_LINE || cardType === gameProto.cardType.THREE_LINE_TAKE_ONE || cardType === gameProto.cardType.THREE_LINE_TAKE_TWO){
                let analyseResult = gameLogic.analyseCardDataArr(lastSearchOutCardResult);
                let firstCardValue = gameLogic.getCardLogicValue(analyseResult.threeCardData[analyseResult.threeCardData.length - 1]);
                this.ignoreCardValueArr.push(firstCardValue);
            }
			else {
                let firstCardValue = gameLogic.getCardLogicValue(lastSearchOutCardResult[lastSearchOutCardResult.length - 1]);
                this.ignoreCardValueArr.push(firstCardValue);
            }
            gameLogic.removeCardByValue(this.ignoreCardValueArr, handCardDataArr);
        }

        let resultCardArr = gameLogic.searchOutCard(handCardDataArr, turnCardDataArr, gameRule);
        if (resultCardArr.length === 0){
            if (this.searchOutCardResultArr.length === 0) {
				return false;
			}
            else {
                resultCardArr = this.searchOutCardResultArr[0];
                this.searchOutCardResultArr = [];
                this.ignoreCardValueArr = [];
            }
        }

        this.resetCardPos();

        this.setSelectedCard(resultCardArr);

        this.searchOutCardResultArr.push(resultCardArr);
        return true;
    },
    
    resetSearchOutCardState: function () {
        this.searchOutCardResultArr = [];
        this.ignoreCardValueArr = [];
    }
});
