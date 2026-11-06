let proto = module.exports;

// 斗地主协议
//-----------------------------玩家操作----------------------------------------
proto.GAME_USER_OUT_CARD_NOTIFY             = 302;      // 用户出牌通知
proto.GAME_USER_OUT_CARD_PUSH               = 402;      // 用户出牌推送

proto.GAME_USER_PASS_NOTIFY                 = 303;      // 用户不出通知
proto.GAME_USER_PASS_PUSH                   = 403;      // 用户不出通知

proto.GAME_USER_BOMB_WIN_PUSH               = 407;      // 用户炸弹赢的推送

//-----------------------------游戏状态----------------------------------------
proto.GAME_START_PUSH                       = 405;      // 游戏开始推送
proto.GAME_RESULT_PUSH				        = 406;		// 游戏结果推送
proto.GAME_CHAT_NOTIFY                      = 310;      /* 游戏聊天 */ 
proto.GAME_CHAT_PUSH                        = 410;

proto.GAME_DISMISS_PUSH                     = 411;      /* 解散房间 */ 

proto.GAME_TRUST_NOTIFY                     = 312; /* 托管 */ 
proto.GAME_TRUST_PUSH                       = 412; /* 托管 */ 

proto.GAME_PRETURN_CARDS_NOTIFY                 = 313; /* 上一轮牌 */
proto.GAME_PRETURN_CARDS_PUSH                   = 413;

proto.GAME_END_PUSH                             = 409; /* 房间所有局数结束,最终大结算 */

proto.GAME_OP_REJECT_PUSH                       = 414; /* 操作被拒回执 (只推给操作发起人): {op:'outCard'|'pass'|'trust', code, reason} */

// 414 错误码 (只增不改). 前端直接展示 reason 即可, 这里仅供按 code 做特殊处理时查阅.
proto.opRejectCode = {
    NOT_YOUR_TURN:      1,   // 不是你的回合
    GAME_NOT_RUNNING:   2,   // 游戏未在进行中
    SEAT_NOT_IN_GAME:   3,   // 该座位不在牌局中
    NOT_SEAT_PLAYER:    4,   // 不是本局该座位的玩家
    ALREADY_FINISHED:   5,   // 你已经出完牌了
    NO_CARD_SELECTED:   6,   // 没有选择要出的牌
    CARD_NOT_IN_HAND:   7,   // 出的牌不在手牌中
    INVALID_CARD_TYPE:  8,   // 牌型不合法
    NEXT_BAODAN:        9,   // 下家报单, 必须出最大单牌
    FIRST_HEITAO3:      10,  // 首手必须包含黑桃3
    BAIWEI:             11,  // 摆尾规则: 必须一次出完三带二(5张)
    CANNOT_BEAT:        12,  // 压不过上一手牌
    MUST_PLAY:          13,  // 新一轮必须出牌, 不能过牌
    TRUST_DISABLED:     14,  // 本房间未开启托管
};

//-----------------------------游戏状态----------------------------------------
proto.gameStatus = {
    NONE: 0,
    OUT_CARD: 1,
    GAME_END: 2
};

//-----------------------------时间状态----------------------------------------
proto.OPREATION_TIME                = 15;        // 操作时间
proto.OUT_CARD_TIME                 = 15;        // 显示结果的时间


proto.cardType = {
    ERROR: 0,                   // 错误
    SINGLE: 1,                  // 单牌
    DOUBLE: 2,                  // 对子
    SINGLE_LINE: 3,             // 单连
    DOUBLE_LINE: 4,             // 对连
    THREE_LINE: 5,              // 三连
    THREE_LINE_TAKE_ONE: 6,     // 三连带1
    THREE_LINE_TAKE_TWO: 7,     // 三连带2
    FOUR_LINE_TAKE_X: 8,        // 四带X
    BOMB_CARD: 9               // 炸弹
};

proto.gameType = { /* 游戏玩法 */ 
	JINGDIAN:  1, /* 经典玩法 */
	CARDS15:   2, /* 15张玩法 */
	PINGJIANG: 3, /* 平江玩法 */
};

proto.gameStartPush = function (curChairID, selfCardArr, curBureau) {
    return {
        type: this.GAME_START_PUSH,
        data: {
            curChairID: curChairID,
            selfCardArr: selfCardArr,
			curBureau: curBureau,
        }
    };
};

proto.gameUserOutCardNotify = function (outCardArr) {
    return {
        type: this.GAME_USER_OUT_CARD_NOTIFY,
        data: {
            outCardArr: outCardArr
        }
    }
};

proto.gameUserOutCardPush = function (chairID, curChairID, outCardArr, leftCardCount, enablePass, handCardArr) {
    return {
        type: this.GAME_USER_OUT_CARD_PUSH,
        data: {
            chairID: chairID,
            curChairID: curChairID,
            outCardArr: outCardArr,
            leftCardCount: leftCardCount,
            enablePass: enablePass,
			handCardArr: handCardArr,
        }
    }
};

proto.gameUserPassNotify = function () {
    return {
        type: this.GAME_USER_PASS_NOTIFY,
        data: {
        }
    }
};

proto.gameUserPassPush = function (chairID, curChairID, enablePass, isNewTurn, handCardArr) {
    return {
        type: this.GAME_USER_PASS_PUSH,
        data: {
            chairID: chairID,
            curChairID: curChairID,
            enablePass: enablePass,
            isNewTurn: isNewTurn,
			handCardArr: handCardArr,
        }
    }
};

// 游戏结果推送
proto.gameResultPush = function(allCardArr, winChairID, winArr, nicknameArr, allHandCards, headArr, idArr, bombArr) {
	return {
		type: this.GAME_RESULT_PUSH,
		data: {
            allCardArr: allCardArr,
            winChairID: winChairID,
			winArr: winArr,
            nicknameArr: nicknameArr,
			allHandCards: allHandCards,
			headArr: headArr,
			idArr: idArr,
			bombArr: bombArr,
		}
	};
};

// 炸弹赢推送
proto.gameUserBombWinPush = function(chairID) {
    return {
        type: this.GAME_USER_BOMB_WIN_PUSH,
        data: {
            chairID: chairID
        }
    };
};

proto.gameChatNotify = function (type, msg, recipientID) {
	return {
		type: this.GAME_CHAT_NOTIFY,
		data: {
			type: type,
			msg: msg,
			recipientID: recipientID,
		},
	};
};

proto.gameChatPush = function (chairID, type, msg, recipientID) {
	return {
		type: this.GAME_CHAT_PUSH,
		data: {
			chairID: chairID,
			type: type,
			msg: msg,
			recipientID: recipientID,
		},
	};
};

proto.gameDismissPush = function (userArray, creator, reason) {
	return {
		type: this.GAME_DISMISS_PUSH,
		data: {
			userArray: userArray,
			creator: creator,
			reason: reason,
		},
	};
};

proto.gameTrushNotify = function (trust) {
	return {
		type: this.GAME_TRUST_NOTIFY,
		data: {
			trust: trust,
		},
	};
};

proto.gameTrushPush = function (chairID, trust) {
	return {
		type: this.GAME_TRUST_PUSH,
		data: {
			chairID: chairID,
			trust: trust,
		},
	};
};

proto.gamePreTurnCardsNotify = function () {
	return {
		type: this.GAME_PRETURN_CARDS_NOTIFY,
		data: {
		},
	};
};

proto.gamePreTurnCardsPush = function (list) {
	return {
		type: this.GAME_PRETURN_CARDS_PUSH,
		data: {
			list: list,
		},
	};
};

// 房间所有局数结束(达到最大局数), 最终大结算
proto.gameEndPush = function (result, winMost, loseMost, creater) {
	return {
		type: this.GAME_END_PUSH,
		data: {
			result: result,
			winMost: winMost,
			loseMost: loseMost,
			creater: creater,
		},
	};
};
