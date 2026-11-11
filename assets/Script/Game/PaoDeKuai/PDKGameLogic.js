let logic     = module.exports;
let gameProto = require('./PDKProto');


//数值掩码
let MASK_COLOR = 				    0xF0;								//花色掩码
let MASK_VALUE =					0x0F;								//数值掩码

logic.getCardValue = function(cardData) {
    return cardData&MASK_VALUE;
};

//获取花色
logic.getCardColor = function(cardData) {
    return cardData&MASK_COLOR;
};

//逻辑数值
logic.getCardLogicValue = function (cardData) {
    //扑克属性
    let cardValue = this.getCardValue(cardData);
    if (cardValue <= 0 || cardValue > (MASK_VALUE&0x4f)){
        return 0;
    }
    return (cardValue<=2)?(cardValue+13):cardValue;
};

logic.getCardLogicValueArr = function (cardDataArr) {
    let arr = [];
    for (let i = 0; i < cardDataArr.length; ++i){
        arr.push(logic.getCardLogicValue(cardDataArr[i]));
    }
    return arr;
};

/*
 * 根据牌，判断先出牌的玩家
 * @param cardsArray Array 玩家手牌数
 * @param exceptID Number 需要刨除的chairID，空位
 * @return Number 先出牌的玩家chairID
 */
logic.getFirstOutChairID = function (cardsArray, exceptID) {
	for (let i = 0x33; i <= 0x3C; ++i) {
		for (let j = i; j >= 0x01; j-=0x10) {
			for (let k = 0; k < cardsArray.length; ++k) {
				if (k == exceptID) { continue; }
				let cards = cardsArray[k];
				if ((cards.indexOf(j) != -1)) {
					return k;
				}
			}
		}
	}
	return 0;
};

/*
 * 获取牌堆 
 * @param gameType Number 游戏类型
 * @return Array 牌数组
 */
logic.getRandCardList= function(gameType) {
	let cards = [ /* 扑克数据（去掉两王，三个2，1个A） */
		0x01,     0x03,0x04,0x05,0x06,0x07,0x08,0x09,0x0A,0x0B,0x0C,0x0D,	//方块 A - K
		0x11,     0x13,0x14,0x15,0x16,0x17,0x18,0x19,0x1A,0x1B,0x1C,0x1D,	//梅花 A - K
		0x21,     0x23,0x24,0x25,0x26,0x27,0x28,0x29,0x2A,0x2B,0x2C,0x2D,	//红桃 A - K
		     0x02,0x33,0x34,0x35,0x36,0x37,0x38,0x39,0x3A,0x3B,0x3C,0x3D,	//黑桃 A - K
	];
	if (gameType == gameProto.gameType.CARDS15) {
		cards = [
			          0x03,0x04,0x05,0x06,0x07,0x08,0x09,0x0A,0x0B,0x0C,      // 方块A-K
			          0x13,0x14,0x15,0x16,0x17,0x18,0x19,0x1A,0x1B,0x1C,0x1D, // 梅花A-K
			          0x23,0x24,0x25,0x26,0x27,0x28,0x29,0x2A,0x2B,0x2C,0x0D, // 红桃A-K
			0x01,0x02,0x33,0x34,0x35,0x36,0x37,0x38,0x39,0x3A,0x3B,0x3C,0x3D, // 黑桃A-K
		];
	}
	for (let i = 0; i < 100; ++i) {
		let random1 = Math.floor(Math.random()*cards.length);
		let random2 = Math.floor(Math.random()*cards.length);
		if (random1 != random2) {
			let temp = cards[random1];
			cards[random1] = cards[random2];
			cards[random2] = temp;
		}
	}
    return cards;
};

logic.sortCardList = function (cardDataArr, isOrderByCount) {
    //数目过虑
    if (!cardDataArr || cardDataArr.length <= 1) return cardDataArr;
    let cardCount = cardDataArr.length;
    //转换数值
    let sortValueArr = [];
    for (let i = 0; i < cardDataArr.length; i++) {
        sortValueArr[i]= this.getCardLogicValue(cardDataArr[i]);
    }
    //排序操作
    for (let i = 0; i < cardCount; ++i){
        let sortValue = sortValueArr[i];
        let cardData = cardDataArr[i];
        for (let j = i+1; j < cardCount; ++j){
            if ((sortValueArr[j] > sortValue) || ((sortValue === sortValueArr[j]) && (cardDataArr[j] > cardData))){
                // 交换位置]
                sortValueArr[i] = sortValueArr[j];
                sortValueArr[j] = sortValue;
                sortValue = sortValueArr[i];
                cardDataArr[i] = cardDataArr[j];
                cardDataArr[j] = cardData;
                cardData = cardDataArr[i];
            }
        }
    }
    //数目排序
    if (!!isOrderByCount){
        //分析扑克
        let analyseResult = this.analyseCardDataArr(cardDataArr);

        cardDataArr = [];
        //拷贝四牌
        cardDataArr = cardDataArr.concat(analyseResult.fourCardData);
        //拷贝三牌
        cardDataArr = cardDataArr.concat(analyseResult.threeCardData);
        //拷贝对牌
        cardDataArr = cardDataArr.concat(analyseResult.doubleCardData);
        //拷贝单牌
        cardDataArr = cardDataArr.concat(analyseResult.singleCardData);
    }
    return cardDataArr;
};

/*
 * 获取牌型
 * @param cardDataArr 牌数组
 * @param gameRule 游戏规则，判断某些特殊牌型
 * @return Number 牌类型
 */
logic.getCardType = function (cardDataArr, gameRule) {
    if (!cardDataArr) { return gameProto.cardType.ERROR; }
    cardDataArr = cardDataArr.slice();
    logic.sortCardList(cardDataArr);
    let cardCount = cardDataArr.length;
    //简单牌型
    switch (cardCount) {
        case 0: {
            return gameProto.cardType.ERROR;
        }
        case 1: { //单牌
            return gameProto.cardType.SINGLE;
        }
        case 2:	{ //对牌
            if (this.getCardLogicValue(cardDataArr[0]) === this.getCardLogicValue(cardDataArr[1])) {
				return gameProto.cardType.DOUBLE;
			}
            return gameProto.cardType.ERROR;
        }
    }

    //分析扑克
    let analyseResult = this.analyseCardDataArr(cardDataArr);
    if (!analyseResult) {
		return gameProto.cardType.ERROR;
	}

    // 四牌判断
    if (analyseResult.fourCardData.length > 0) {
        //牌型判断
        if ((analyseResult.fourCardData.length === 4)&&(cardCount === 4)) {
			return gameProto.cardType.BOMB_CARD;
		}
        if (analyseResult.fourCardData.length === 4 && cardCount >= 5 && cardCount <= 8){
			if(cardCount == 6 && gameRule.fourTakeTwo) {
				return gameProto.cardType.FOUR_LINE_TAKE_X;
			}
			else if(cardCount == 7 && gameRule.fourTakeThree) {
				return gameProto.cardType.FOUR_LINE_TAKE_X;
			}
        }
        return gameProto.cardType.ERROR;
    }

    // 三牌判断
    if (analyseResult.threeCardData.length > 0) {
		let threeCount = analyseResult.threeCardData.length/3;
		let maxLineCount = 1;
		//连牌判断
		if (threeCount > 1) {
			let arr = [];
			for (let i = 0; i < threeCount; ++i) {
				arr.push(this.getCardLogicValue(analyseResult.threeCardData[i*3]));
			}
			for (let i = 0; i < arr.length; ++i) {
				let count = 1;
				for (let j = i+1; j < arr.length; ++j) {
					if (arr[i] == arr[j]+j-i) {
						++ count;
					}
					else {
						break;
					}
				}
				if (count > maxLineCount) {
					maxLineCount = count;
				}
			}
		}

		//牌形判断
		if (maxLineCount * 3 === cardCount) {
			// 3A算炸: 必须恰好是3张A (AAA+KKK 这类飞机不能算炸)
			if (cardCount === 3 && this.getCardValue(cardDataArr[0]) == 0x01 && gameRule && gameRule.ThreeABomb) {
				return gameProto.cardType.BOMB_CARD;
			}
			return gameProto.cardType.THREE_LINE;
		}
		if (maxLineCount * 4 === cardCount) {
			return gameProto.cardType.THREE_LINE_TAKE_ONE;
		}
		if (maxLineCount * 5 === cardCount) {
			// ========== 三带二 = 三张 + 等量"对子" (与 getRestCardsType 保持一致) ==========
			// 原先未校验带牌成对, 333+5+7 被判为三带二, 客户端放行后被服务端拒绝, 造成界面不同步.
			if (analyseResult.doubleCardData.length === maxLineCount*2) {
				return gameProto.cardType.THREE_LINE_TAKE_TWO;
			}
			return gameProto.cardType.ERROR;
		}
		return gameProto.cardType.ERROR;
	}

	//两张类型
	if (analyseResult.doubleCardData.length/2 >= 2) {
		let doubleCount = analyseResult.doubleCardData.length/2;
		//变量定义
		let cardData = analyseResult.doubleCardData[0];
		let firstLogicValue = this.getCardLogicValue(cardData);
		//错误过虑
		if (firstLogicValue >= 15) return gameProto.cardType.ERROR;
		//连牌判断
		for (let i = 1; i < doubleCount; i++){
			let cardData = analyseResult.doubleCardData[i*2];
			if (firstLogicValue !== (this.getCardLogicValue(cardData)+i)) return gameProto.cardType.ERROR;
		}
		//二连判断
		if ((doubleCount*2) === cardCount) return gameProto.cardType.DOUBLE_LINE;
		return gameProto.cardType.ERROR;
	}

	//单张判断
	if ((analyseResult.singleCardData.length >= 5)&&(analyseResult.singleCardData.length === cardCount)) {
		//变量定义
		let cardData = analyseResult.singleCardData[0];
		let firstLogicValue = this.getCardLogicValue(cardData);
		//错误过虑
		if (firstLogicValue>=15) return gameProto.cardType.ERROR;
		//连牌判断
		for (let i = 1; i < analyseResult.singleCardData.length; i++){
			let cardData = analyseResult.singleCardData[i];
			if (firstLogicValue !== (this.getCardLogicValue(cardData)+i)) return gameProto.cardType.ERROR;
		}
		return gameProto.cardType.SINGLE_LINE;
	}

	return gameProto.cardType.ERROR;
};

logic.analyseCardDataArr = function (cardDataArr) {
	let cardCount = cardDataArr.length;
	let analyseResult = {
		fourCardData: [],
		threeCardData: [],
		doubleCardData: [],
		singleCardData: []
	};

	//扑克分析
	for (let i = 0; i < cardCount; i++) {
		//变量定义
		let sameCount = 1;
		let logicValue = this.getCardLogicValue(cardDataArr[i]);
		if(logicValue <= 0) return null;
		//搜索同牌
		for (let j=i+1; j < cardCount;j++){
			//获取扑克
			if (this.getCardLogicValue(cardDataArr[j]) !== logicValue) break;
			//设置变量
			sameCount++;
		}

		//设置结果
		switch (sameCount) {
			case 1:		//单张
				{
					analyseResult.singleCardData.push(cardDataArr[i]);
					break;
				}
			case 2:		//两张
				{
					analyseResult.doubleCardData.push(cardDataArr[i]);
					analyseResult.doubleCardData.push(cardDataArr[i + 1]);
					break;
				}
			case 3:		//三张
				{
					analyseResult.threeCardData.push(cardDataArr[i]);
					analyseResult.threeCardData.push(cardDataArr[i + 1]);
					analyseResult.threeCardData.push(cardDataArr[i + 2]);
					break;
				}
			case 4:		//四张
				{
					analyseResult.fourCardData.push(cardDataArr[i]);
					analyseResult.fourCardData.push(cardDataArr[i + 1]);
					analyseResult.fourCardData.push(cardDataArr[i + 2]);
					analyseResult.fourCardData.push(cardDataArr[i + 3]);
					break;
				}
		}

		//设置索引
		i+=(sameCount-1);
	}
	return analyseResult;
};

logic.compareCard = function (firstCardArr, nextCardArr, gameRule, lastTurn) {
	firstCardArr = firstCardArr.slice();
	logic.sortCardList(firstCardArr);
	nextCardArr = nextCardArr.slice();
	logic.sortCardList(nextCardArr);
	//获取类型
	let nextType = this.getCardType(nextCardArr, gameRule);
	//类型判断
	if (nextType === gameProto.cardType.ERROR) {
		return false;
	}
	let firstType = this.getCardType(firstCardArr, gameRule);

	//炸弹判断
	if ((firstType !== gameProto.cardType.BOMB_CARD)&&(nextType === gameProto.cardType.BOMB_CARD)) {
		return true;
	}
	if ((firstType === gameProto.cardType.BOMB_CARD)&&(nextType !== gameProto.cardType.BOMB_CARD)) {
		return false;
	}

	//规则判断
	if ((nextType == gameProto.cardType.THREE_LINE || nextType == gameProto.cardType.THREE_LINE_TAKE_ONE || nextType == gameProto.cardType.THREE_LINE_TAKE_TWO) && (firstType == gameProto.cardType.THREE_LINE || firstType == gameProto.cardType.THREE_LINE_TAKE_ONE || firstType == gameProto.cardType.THREE_LINE_TAKE_TWO) && lastTurn && !gameRule.baiwei) {
		/* null */
	}
	else if ((firstType !== nextType) || (firstCardArr.length !== nextCardArr.length)) {
		return false;
	}

	//开始对比
	switch (nextType) {
		case gameProto.cardType.SINGLE:
		case gameProto.cardType.DOUBLE:
		case gameProto.cardType.SINGLE_LINE:
		case gameProto.cardType.DOUBLE_LINE:
		case gameProto.cardType.BOMB_CARD: {
			//获取数值
			let nextLogicValue = this.getCardLogicValue(nextCardArr[0]);
			let firstLogicValue = this.getCardLogicValue(firstCardArr[0]);
			//对比扑克
			return nextLogicValue > firstLogicValue;
		}
		case gameProto.cardType.THREE_LINE:
		case gameProto.cardType.THREE_LINE_TAKE_ONE:
		case gameProto.cardType.THREE_LINE_TAKE_TWO: {
			//分析扑克
			let nextResult = this.analyseCardDataArr(nextCardArr);
			let firstResult = this.analyseCardDataArr(firstCardArr);
			//获取数值
			let nextLogicValue = this.getCardLogicValue(nextResult.threeCardData[0]);
			let firstLogicValue = this.getCardLogicValue(firstResult.threeCardData[0]);
			//对比扑克
			return nextLogicValue > firstLogicValue;
		}
		case gameProto.cardType.FOUR_LINE_TAKE_X:{
			//分析扑克
			let nextResult = this.analyseCardDataArr(nextCardArr);
			let firstResult = this.analyseCardDataArr(firstCardArr);
			//获取数值
			let nextLogicValue = this.getCardLogicValue(nextResult.fourCardData[0]);
			let firstLogicValue = this.getCardLogicValue(firstResult.fourCardData[0]);

			//对比扑克
			return nextLogicValue > firstLogicValue;
		}
	}
	return false;
};

logic.removeCard = function (removeCardArr, cardDataArr) {
	if (removeCardArr.length > cardDataArr.length) return false;

	let tempCardDataArr = cardDataArr.slice();

	//置零扑克
	let deleteCount = 0;
	for (let i = 0; i < removeCardArr.length; i++){
		for (let j = 0; j < cardDataArr.length; j++){
			if (removeCardArr[i] === tempCardDataArr[j]) {
				tempCardDataArr[j] = 0;
				deleteCount++;
				break;
			}
		}
	}
	if(deleteCount !== removeCardArr.length) return false;

	let index = 0;
	for(let i = 0; i < tempCardDataArr.length; ++i){
		if (tempCardDataArr[i] !== 0){
			cardDataArr[index++] = tempCardDataArr[i];
		}
	}
	cardDataArr.splice(index, cardDataArr.length - index);
	return true;
};

logic.removeCardByValue = function (removeCardValueArr, cardDataArr) {
	if (removeCardValueArr.length > cardDataArr.length) return false;

	let tempCardDataArr = cardDataArr.slice();

	//置零扑克
	let deleteCount = 0;
	for (let i = 0; i < removeCardValueArr.length; i++){
		let isDelete = false;
		for (let j = 0; j < cardDataArr.length; j++){
			if (removeCardValueArr[i] === this.getCardLogicValue(tempCardDataArr[j])) {
				tempCardDataArr[j] = 0;
				isDelete = true;
			}
		}
		if (isDelete) deleteCount++;
	}
	if(deleteCount !== removeCardValueArr.length) return false;

	let index = 0;
	for(let i = 0; i < tempCardDataArr.length; ++i){
		if (tempCardDataArr[i] !== 0){
			cardDataArr[index++] = tempCardDataArr[i];
		}
	}
	cardDataArr.splice(index, cardDataArr.length - index);
	return true;
};

//出牌搜索
logic.searchOutCard = function(handCardDataArr, turnCardDataArr, gameRule) {
	let resultCardArr = [];

	//构造扑克
	let cardDataArr = handCardDataArr.slice();
	let cardCount = handCardDataArr.length;

	cardDataArr = this.sortCardList(cardDataArr);

	let turnCardCount = turnCardDataArr.length;

	//获取类型
	let turnOutCardType = this.getCardType(turnCardDataArr, gameRule);

	//出牌分析
	switch (turnOutCardType) {
		case gameProto.cardType.ERROR: {
			return resultCardArr;
		}
		case gameProto.cardType.SINGLE:					//单牌类型
		case gameProto.cardType.DOUBLE:					//对牌类型
			{
				//获取数值
				let logicValue = this.getCardLogicValue(turnCardDataArr[0]);
				//分析扑克
				let analyseResult = this.analyseCardDataArr(cardDataArr);
				//寻找单牌
				if (turnCardCount <= 1) {
					for (let i = 0;i < analyseResult.singleCardData.length; i++) {
						let index = analyseResult.singleCardData.length-i-1;
						if (this.getCardLogicValue(analyseResult.singleCardData[index])>logicValue) {
							//设置结果
							resultCardArr.push(analyseResult.singleCardData[index]);
							return resultCardArr;
						}
					}
				}

				//寻找对牌
				if (turnCardCount <= 2) {
					for (let i=0;i<analyseResult.doubleCardData.length;i++){
						let index=(analyseResult.doubleCardData.length/2-i-1)*2;
						if (this.getCardLogicValue(analyseResult.doubleCardData[index])>logicValue) {
							//设置结果
							resultCardArr = analyseResult.doubleCardData.slice(index, index + turnCardCount);
							return resultCardArr;
						}
					}
				}

				//寻找三牌
				if (turnCardCount<=3) {
					for (let i=0;i<analyseResult.threeCardData.length;i++){
						let index=(analyseResult.threeCardData.length/3-i-1)*3;
						if (this.getCardLogicValue(analyseResult.threeCardData[index])>logicValue) {
							//设置结果
							resultCardArr = analyseResult.threeCardData.slice(index, index + turnCardCount);
							return resultCardArr;
						}
					}
				}
				break;
			}
		case gameProto.cardType.SINGLE_LINE:		//单连类型
			{
				//长度判断
				if (cardCount < turnCardCount) break;
				//获取数值
				let logicValue=this.getCardLogicValue(turnCardDataArr[0]);
				//搜索连牌
				for (let i=(turnCardCount-1);i<cardCount;i++){
					//获取数值
					let handLogicValue=this.getCardLogicValue(cardDataArr[cardCount-i-1]);
					//构造判断
					if (handLogicValue>=15) break;
					if (handLogicValue<=logicValue) continue;
					//搜索连牌
					let lineCount=0;
					for (let j=(cardCount-i-1);j<cardCount;j++){
						if ((this.getCardLogicValue(cardDataArr[j])+lineCount)===handLogicValue) {
							//增加连数
							resultCardArr[lineCount++] = cardDataArr[j];
							//完成判断
							if (lineCount===turnCardCount) {
								return resultCardArr;
							}
						}
					}
				}

				break;
			}
		case gameProto.cardType.DOUBLE_LINE:		//对连类型
			{
				//长度判断
				if (cardCount < turnCardCount) break;

				//获取数值
				let logicValue=this.getCardLogicValue(turnCardDataArr[0]);

				//搜索连牌
				for (let i=(turnCardCount-1);i<cardCount;i++){
					//获取数值
					let handLogicValue=this.getCardLogicValue(cardDataArr[cardCount-i-1]);

					//构造判断
					if (handLogicValue<=logicValue) continue;
					if ((handLogicValue>=15)) break;

					//搜索连牌
					let lineCount=0;
					for (let j=(cardCount-i-1);j<(cardCount-1);j++){
						if (((this.getCardLogicValue(cardDataArr[j])+lineCount)===handLogicValue)
							&&((this.getCardLogicValue(cardDataArr[j+1])+lineCount)===handLogicValue)) {
							//增加连数
							resultCardArr[lineCount * 2] = cardDataArr[j];
							resultCardArr[lineCount * 2 + 1] = cardDataArr[j + 1];
							lineCount++;
							//完成判断
							if (lineCount*2===turnCardCount) {
								return resultCardArr;
							}
						}
					}
				}
				break;
			}
		case gameProto.cardType.THREE_LINE:				//三连类型
		case gameProto.cardType.THREE_LINE_TAKE_ONE:	//三带1
		case gameProto.cardType.THREE_LINE_TAKE_TWO:	//三带2
			{
				//长度判断 不摆尾时，最后一手3张或3带1可以压3带2
				if (turnCardCount == 5 && !gameRule.baiwei && cardCount < 5) {
					if (logic.compareCard(turnCardDataArr, handCardDataArr, gameRule, true)) {
						return handCardDataArr.slice();
					}
				}
				else if (cardCount<turnCardCount) {
					break;
				}

				//获取数值
				let logicValue=0;
				for (let i = 0; i < turnCardCount - 2; i++){
					logicValue=this.getCardLogicValue(turnCardDataArr[i]);
					if (this.getCardLogicValue(turnCardDataArr[i+1])!==logicValue) continue;
					if (this.getCardLogicValue(turnCardDataArr[i+2])!==logicValue) continue;
					break;
				}

				//属性数值
				let turnLineCount=0;
				if (turnOutCardType === gameProto.cardType.THREE_LINE_TAKE_ONE) turnLineCount=turnCardCount/4;
				else if (turnOutCardType === gameProto.cardType.THREE_LINE_TAKE_TWO) turnLineCount=turnCardCount/5;
				else turnLineCount=turnCardCount/3;

				//搜索连牌
				for (let i=turnLineCount*3-1;i<cardCount;i++){
					//获取数值
					let handLogicValue=this.getCardLogicValue(cardDataArr[cardCount-i-1]);
					//构造判断
					if (handLogicValue<=logicValue) continue;
					if ((turnLineCount>1)&&(handLogicValue>=15)) break;

					//搜索连牌
					let lineCount=0;
					for (let j=(cardCount-i-1);j<(cardCount-2);j++){
						//三牌判断
						if ((this.getCardLogicValue(cardDataArr[j])+lineCount)!==handLogicValue) continue;
						if ((this.getCardLogicValue(cardDataArr[j+1])+lineCount)!==handLogicValue) continue;
						if ((this.getCardLogicValue(cardDataArr[j+2])+lineCount)!==handLogicValue) continue;

						//增加连数
						resultCardArr[lineCount*3]=cardDataArr[j];
						resultCardArr[lineCount*3+1]=cardDataArr[j+1];
						resultCardArr[lineCount*3+2]=cardDataArr[j+2];
						lineCount++;

						//完成判断
						if (lineCount === turnLineCount) {
							//构造扑克
							let leftCardDataArr = cardDataArr.slice();
							this.removeCard(resultCardArr, leftCardDataArr);

							//分析扑克
							let analyseResultLeft = this.analyseCardDataArr(leftCardDataArr);

							if (turnOutCardType === gameProto.cardType.THREE_LINE_TAKE_TWO) {
								// ========== 三带二: 带牌必须是"对子" ==========
								// 原逻辑先提取散单, 会给出 AAA+6+5 这类非法提示; 只从 doubleCardData 提取对子.
								for (let k = analyseResultLeft.doubleCardData.length/2 - 1; k >= 0; k--){
									if (resultCardArr.length >= turnCardCount) break;
									resultCardArr.push(analyseResultLeft.doubleCardData[k*2]);
									resultCardArr.push(analyseResultLeft.doubleCardData[k*2+1]);
								}
								if (resultCardArr.length === turnCardCount) return resultCardArr;
							} else if (turnOutCardType === gameProto.cardType.THREE_LINE_TAKE_ONE) {
								// 三带一: 带 turnLineCount 张单牌 (优先散单, 不足拆对)
								for (let k = analyseResultLeft.singleCardData.length - 1; k >= 0; k--){
									if (resultCardArr.length >= turnCardCount) break;
									resultCardArr.push(analyseResultLeft.singleCardData[k]);
								}
								for (let k = analyseResultLeft.doubleCardData.length - 1; k >= 0; k--){
									if (resultCardArr.length >= turnCardCount) break;
									resultCardArr.push(analyseResultLeft.doubleCardData[k]);
								}
								// 摆尾规则: 三带一 不能作为最后一手收尾 (提示牌不应给出会被拒绝的出法)
								if (resultCardArr.length === turnCardCount && !(gameRule.baiwei && turnCardCount === cardCount)) return resultCardArr;
							} else {
								// 纯飞机/三张 (THREE_LINE): 三张连牌已凑齐, 直接返回
								if (resultCardArr.length === turnLineCount*3) return resultCardArr.slice(0, turnLineCount*3);
							}
						}
					}
				}

				break;
			}
	}

	//搜索炸弹
	if ((cardCount>=4)) {
		//变量定义
		let logicValue=0;
		if (turnOutCardType === gameProto.cardType.BOMB_CARD) logicValue=this.getCardLogicValue(turnCardDataArr[0]);
		//搜索炸弹
		for (let i=3;i<cardCount;i++){
			//获取数值
			let handLogicValue=this.getCardLogicValue(cardDataArr[cardCount-i-1]);
			//构造判断
			if (handLogicValue<=logicValue) continue;
			//炸弹判断
			let j = 1;
			for (j = 1; j < 4; j++) {
				if (this.getCardLogicValue(cardDataArr[cardCount+j-i-1])!==handLogicValue) break;
			}
			if (j !== 4) continue;
			//设置结果
			resultCardArr = [];
			resultCardArr[0]=cardDataArr[cardCount-i-1];
			resultCardArr[1]=cardDataArr[cardCount-i];
			resultCardArr[2]=cardDataArr[cardCount-i+1];
			resultCardArr[3]=cardDataArr[cardCount-i+2];
			return resultCardArr;
		}
	}

	/* 3A炸弹 */
	if (gameRule && gameRule.ThreeABomb) {
		let aCards = cardDataArr.filter((c) => this.getCardValue(c) == 0x01);
		// 手牌排序后2排在A前面, 不能直接取前三张; 对方出的是炸弹时, 3A不能压(逻辑值已在compareCard里比较)
		if (aCards.length >= 3) {
			let bombArr = aCards.slice(0, 3);
			if (this.compareCard(turnCardDataArr, bombArr, gameRule)) {
				return bombArr;
			}
		}
	}
	return [];
};

/*
 * 剩下的手牌的牌型
 */
logic.getRestCardsType = function (cardDataArr, gameRule) {
	if (!cardDataArr) { return gameProto.cardType.ERROR; }
	cardDataArr = cardDataArr.slice();
	logic.sortCardList(cardDataArr);
	let cardCount = cardDataArr.length;
	//简单牌型
	switch (cardCount) {
		case 0: {
			return gameProto.cardType.ERROR;
		}
		case 1: { //单牌
			return gameProto.cardType.SINGLE;
		}
		case 2:	{ //对牌
			if (this.getCardLogicValue(cardDataArr[0]) === this.getCardLogicValue(cardDataArr[1])) {
				return gameProto.cardType.DOUBLE;
			}
			return gameProto.cardType.ERROR;
		}
	}

	//分析扑克
	let analyseResult = this.analyseCardDataArr(cardDataArr);
	if (!analyseResult) { return gameProto.cardType.ERROR; }

	// 四牌判断
	if (analyseResult.fourCardData.length > 0) {
		//牌型判断
		if ((analyseResult.fourCardData.length === 4)&&(cardCount === 4)) {
			return gameProto.cardType.BOMB_CARD;
		}
		if (analyseResult.fourCardData.length === 4 && cardCount >= 5 && cardCount <= 8){
			if(cardCount == 6 && gameRule.fourTakeTwo) {
				return gameProto.cardType.FOUR_LINE_TAKE_X;
			}
			else if(cardCount == 7 && gameRule.fourTakeThree) {
				return gameProto.cardType.FOUR_LINE_TAKE_X;
			}
		}
		return gameProto.cardType.ERROR;
	}

	// 三牌判断
	if (analyseResult.threeCardData.length > 0) {
		let threeCount = analyseResult.threeCardData.length/3;
		let maxLineCount = 1;
		//连牌判断
		if (threeCount > 1) {
			let arr = [];
			for (let i = 0; i < threeCount; ++i) {
				arr.push(this.getCardLogicValue(analyseResult.threeCardData[i*3]));
			}
			for (let i = 0; i < arr.length; ++i) {
				let count = 1;
				for (let j = i+1; j < arr.length; ++j) {
					if (arr[i] == arr[j]+j-i) {
						++ count;
					}
					else {
						break;
					}
				}
				if (count > maxLineCount) {
					maxLineCount = count;
				}
			}
		}
		//牌形判断
		if (maxLineCount * 3 === cardCount) {
			// 3A算炸: 必须恰好是3张A (AAA+KKK 这类飞机不能算炸)
			if (cardCount === 3 && this.getCardValue(cardDataArr[0]) == 0x01 && gameRule && gameRule.ThreeABomb) {
				return gameProto.cardType.BOMB_CARD;
			}
			return gameProto.cardType.THREE_LINE;
		}
		if (maxLineCount * 4 === cardCount) {
			return gameProto.cardType.THREE_LINE_TAKE_ONE;
		}
		if (maxLineCount * 5 === cardCount) {
			// ========== 标准规则: 三带二 = 三张 + 等量"对子" ==========
			// 带散单不合法: 如 AAA+6+5 (三张A带两张单牌) 不是三带二, 之前未校验成对
			// 导致可以压 555+33 (违反规则), 此处必须校验 doubleCardData 数量匹配.
			if (analyseResult.doubleCardData.length === maxLineCount*2) {
				return gameProto.cardType.THREE_LINE_TAKE_TWO;
			}
			return gameProto.cardType.ERROR;
		}
		// ========== 删除原漏洞分支: cardCount 在 maxLineCount*3~*5 之间一律判 TAKE_TWO ==========
		// 该分支会把 7/9 张的非法组合 (如 AAA222+1单/AAA222+3单) 误判为三带二, 直接返回 ERROR.
		return gameProto.cardType.ERROR;
	}

	//两张类型
	if (analyseResult.doubleCardData.length/2 >= 2) {
		let doubleCount = analyseResult.doubleCardData.length/2;
		//变量定义
		let cardData = analyseResult.doubleCardData[0];
		let firstLogicValue = this.getCardLogicValue(cardData);
		//错误过虑
		if (firstLogicValue >= 15) return gameProto.cardType.ERROR;
		//连牌判断
		for (let i = 1; i < doubleCount; i++){
			let cardData = analyseResult.doubleCardData[i*2];
			if (firstLogicValue !== (this.getCardLogicValue(cardData)+i)) return gameProto.cardType.ERROR;
		}
		//二连判断
		if ((doubleCount*2) === cardCount) return gameProto.cardType.DOUBLE_LINE;
		return gameProto.cardType.ERROR;
	}

	//单张判断
	if ((analyseResult.singleCardData.length >= 5)&&(analyseResult.singleCardData.length === cardCount)) {
		//变量定义
		let cardData = analyseResult.singleCardData[0];
		let firstLogicValue = this.getCardLogicValue(cardData);
		//错误过虑
		if (firstLogicValue>=15) return gameProto.cardType.ERROR;
		//连牌判断
		for (let i = 1; i < analyseResult.singleCardData.length; i++){
			let cardData = analyseResult.singleCardData[i];
			if (firstLogicValue !== (this.getCardLogicValue(cardData)+i)) return gameProto.cardType.ERROR;
		}
		return gameProto.cardType.SINGLE_LINE;
	}


	return gameProto.cardType.ERROR;
};

