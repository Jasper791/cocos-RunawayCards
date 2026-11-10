let PDKProto    = require('../../Game/PaoDeKuai/PDKProto');
let enumeration = require('../../Constant/enumeration');

// ========== 出牌时限 (30s/60s/120s) 所在 ToggleContainer 路径 (相对 ruleNode) ==========
// 该行 UI 已从"高级"移到"出牌时限"一行, 旧的"高级"里 不托管/30/60/120 不再使用.
// 若编辑器里新 ToggleContainer 的节点路径不同, 只需改这里. 容器下子节点: toggle1=30s, toggle2=60s, toggle3=120s
// TODO: 填"出牌时限"(30s/60s/120s)那一行 ToggleContainer 的真实路径. 注意 gaoji/ToggleContainer 是 不托管/小局托管/全局托管, 不能用在这里!
const PDK_TIME_LIMIT_PATH = '';
const PDK_TIME_LIMIT_LIST = [30, 60, 120];

cc.Class({
    extends: cc.Component,

    properties: {
		ruleNode: cc.Node,
		nnRuleNode: cc.Node,
		dgnRuleNode: cc.Node,
		sgRuleNode: cc.Node,
		szRuleNode: cc.Node,
		znmjRuleNode: cc.Node,
		nnRulePanel: cc.Node,
		dgnRulePanel: cc.Node,
		xiaojuNode: cc.Node,
		nnAALabel: cc.Label,
		nnDYJLabel: cc.Label,
		nnWZFLabel: cc.Label,

		nnFangFeiNode: cc.Node,
		dgnFangFeiNode: cc.Node,
		sgFangFeiNode: cc.Node,
		szFangFeiNode: cc.Node,
		pdkFangFeiNode: cc.Node,
		nnRobBankEdit: cc.EditBox,
		nnXiazhuangfenEdit: cc.EditBox,

		addRuleBtnNode: cc.Node,
        addRuleTitleNode: cc.Node,

        createRoomTitleNode: cc.Node,
		diamondCount: cc.Label,

		leftPdkToggle: cc.Toggle,
		leftPszToggle: cc.Toggle,
		leftNnToggle: cc.Toggle,
		leftDgnToggle: cc.Toggle,
		leftSgToggle: cc.Toggle,
		leftZNMJToggle: cc.Toggle,
		maxPourScoreEdit: cc.EditBox,
    },

    start () {
		// ========== PDK 独立端 (已从集合游戏分离, 目前只有跑得快一款游戏):
		//  - 不再要求用户手动点击左侧"PDK"分类, 直接默认选中跑得快
		//  - 隐藏左侧其它游戏分类 Toggle (NN/SZ/SG/DGN/ZNMJ)
		//  - 隐藏其它游戏的规则面板/房费节点 / NN 相关 UI
		//  - 显示跑得快规则面板 + 激活创建按钮 + 正常计算钻石数
		// 保留原"集合游戏"代码结构的原因: 若日后合并回集合游戏, 此分支可回退.
		//
		// _isInitializing 保护: 编程式设置 Toggle.isChecked 不应触发 onGameTypeClick.
		this._isInitializing = true;
		this.nnCostBase = 1;
		// ========== PDK 独立端默认值: 固定 this.gameType = PDK (不再 = null) ==========
		this.gameType = Global.Enum.gameType.PDK;

		this.isAddGameRule = !!this.dialogParameters && !!this.dialogParameters.isAddGameRule;
		this.pdkGameRule = { /* 跑得快默认规则 */ 
			bureau:         10, 
			minPlayerCount: 2,
			maxPlayerCount: 2,
			gameType:       Global.Enum.gameType.PDK,
			gameFrameType:  PDKProto.gameType.JINGDIAN,
			fangzuobi:      false, /* 防作弊 */
			showCardsCount: true,  /* 显示牌数 */
			heitao3:        false, /* 黑桃3必出 */
			baiwei:         true,  /* 必须3带2摆尾 */
			chaizhadan:     false, /* 炸弹不可拆 */
			hongtao10:      false, /* 红桃10双倍 */
			bichu:          true,  /* 必须出牌 */
			zhinengshunzi:  false, /* 智能顺子 */
			canTrust:       false, /* 能否托管: 不托管=false; 小局/全局托管=true */
			trustTm:        30,    /* 出牌时限 */
			xiaojuTrust:    false, /* 小局托管; canTrust=true 且 xiaojuTrust=false 即全局托管 */
			canWatch:       false,
			payType:        Global.Enum.roomPayType.WOZHIFU, /* P1 修复: PDK 分支明确默认支付方式 */
			fourTakeTwo:    false, /* 四代二 */
			fourTakeThree:  false, /* 四代三 */
			ThreeABomb:     false, /* 三A算炸 */ 
			threeABomb:     false, /* 双写兜底(与服务端 json tag"ThreeABomb"/"threeABomb"都能匹配) */ 
			yuyin:          false,
			isChat:         true,  /* 聊天对话开关 */
			isReview:       true,  /* 牌局回放开关 */
			baseScore:      1,     /* 基础分 */
			// ========== P2 修复: 智能顺子 (zhineng) 目前 前后端 0 处业务实现, 强制禁用.
			// 此 flag 配合初始化阶段 勾选框置灰, 避免用户以为勾了生效; 服务端反序列化会丢弃, 不影响规则.
			zhinengshunziForceDisabled: true,
		};
		// this.nnGameRule = { /* 牛牛默认规则 */ 
		// 	bureau:         10,
		// 	minPlayerCount: 2,
		// 	maxPlayerCount: 6,
		// 	gameType:       Global.Enum.gameType.NN, 
		// 	gameFrameType:  PDKProto.gameType.NIUNIU,
		// 	sendCardType:   PDKProto.sendCardType.QUANAN,
		// 	scaleType:      PDKProto.scaleType.LITTLE,
		// 	tuiScale:       [3, 10],
		// 	canPourScores:  [1, 2],
		// 	payType:        1,
		// 	canTrust:       false,
		// 	trustTm:        10,
		// 	canEnter:       false,
		// 	cuopai:         false,
		// 	cardsType: {
		// 		MEINIU: PDKProto.cardsType.MEINIU,
		// 		YOUNIU: PDKProto.cardsType.YOUNIU,
		// 		NIUNIU: PDKProto.cardsType.NIUNIU,
		// 	},
		// 	canWatch:   false, /* 允许观战 */
		// 	payDiamond: 1,
		// 	yuyin:      false,
		// 	baseScore:      1,
		// 	tuizhu:     false,
		// 	robBankLimit: 0,
		// };
		// this.dgnGameRule = { /* 牛牛默认规则 */ 
		// 	bureau:         10,
		// 	minPlayerCount: 2,
		// 	maxPlayerCount: 6,
		// 	gameType:       Global.Enum.gameType.DGN,
		// 	scaleType:      PDKProto.scaleType.LITTLE,
		// 	payType:        1,
		// 	canTrust:       false,
		// 	trustTm:        10,
		// 	canEnter:       false,
		// 	cuopai:         false,
		// 	cardsType: {
		// 		MEINIU: PDKProto.cardsType.MEINIU,
		// 		YOUNIU: PDKProto.cardsType.YOUNIU,
		// 		NIUNIU: PDKProto.cardsType.NIUNIU,
		// 	},
		// 	firstBureauRate: 0.1, /* 首局下分最小比例 */ 
		// 	bureauRate: 0.1, /* 下分最小比例 */ 
		// 	beBankerScores: [50, 100, 200, 400, 500, 1000, 2000, 4000],
		// 	shouzhuang: 200, /* 首庄大小 */ 
		// 	lianzhuangType: DGNProto.lianzhuangType.SHENGZHUANG, /* 连庄类型 */ 
		// 	lianzhuangCount: 1, /* 连庄次数 */ 
		// 	canWatch:   false, /* 允许观战 */
		// 	payDiamond: 1,
		// 	yuyin:      false,
		// 	baseScore:      1,
		// 	xiazhuangfen: 0,
		// };
		// this.sgGameRule = { /* 三公默认规则 */ 
		// 	bureau:         10,
		// 	minPlayerCount: 2,
		// 	maxPlayerCount: 6,
		// 	gameType:       Global.Enum.gameType.SG,
		// 	gameFrameType:  SGProto.gameType.QIANGZHUANG,
		// 	sendCardType:   SGProto.sendCardType.QUANAN,
		// 	scaleType:      SGProto.scaleType.LITTLE,
		// 	canPourScores:  [1, 2, 3, 4],
		// 	canTrust:       false,
		// 	trustTm:        15,
		// 	canEnter:       false,
		// 	cuopai:         false,
		// 	canWatch:       false,
		// 	yuyin:          false,
		// 	baseScore:      1,
		// 	maxCanPourGold: 4,
		// };
		// this.szGameRule = { /* 三张默认规则 */ 
		// 	bureau:         6,
		// 	minPlayerCount: 2,
		// 	maxPlayerCount: 6,
		// 	gameType:       Global.Enum.gameType.SZ,
		// 	gameFrameType:  SZProto.gameType.NONE,
		// 	roundType:      SZProto.roundType.ROUND10,
		// 	fangzuobi:      false, /* 防作弊 */
		// 	addScores:      [1], /* 加注分 */
		// 	// ========== 修复"问题2: 3 6 9 之后加不了注": maxScore(单玩家闷基准档位上限) 太小 ==========
		// 	// 原值 4 → 4*baseScore=4 闷基准档位封顶, 3 人各加注 1 手(Δ=1) 后 CurScore 立即达到 4,
		// 	// 接下来任何 Δ≥1 的加注 targetMeng=5~8 都会 > maxPour=4 → 客户端所有 Add1/2/3/4 档位
		// 	// 节点 active=false, 用户点开加注主按钮看到空面板误以为"系统封加注了".
		// 	// 标准炸金花规则: 单注档位封顶 (maxScore × base) 一般要能支持 8~12 手加注, 给玩家足够博弈空间.
		// 	// 这里调整默认到 20 (配合 ROUND10+maxRaiseRound=5, 即使全按最小增量加注, 5 手 × 1Δ = 5 < 20, 也不会因为档封顶而按钮消失).
		// 	maxScore:       20, /* 最大加注分 (闷基准档位上限倍数): 20 * baseScore */
		// 	canTrust:       false,
		// 	canEnter:       false,
		// 	cuopai:         false,
		// 	canWatch:       false,
		// 	yuyin:          false,
		// 	baseScore:      1,
		// };
		// this.znmjGameRule = { /* 麻将默认规则 */ 
		// 	bureau:         8,
		// 	minPlayerCount: 4,
		// 	maxPlayerCount: 4,
		// 	gameType:       Global.Enum.gameType.ZNMJ,
		// 	gameFrameType:  MJProto.gameType.HONGZHONG4,
		// 	ma:             2,
		// 	canTrust:       false,
		// 	trustTm:        0,    /* 托管时间 */
		// 	canEnter:       false,
		// 	yuyin:          false,
		// 	baseScore:      1,
		// 	qidui:          false,
		// 	chunniunai:     false,
		// };

        if (!!this.isAddGameRule){
            this.addGameRuleCallback = this.dialogParameters.cb;

            this.nnFangFeiNode.active = false;
            this.dgnFangFeiNode.active = false;
            this.sgFangFeiNode.active = false;
            this.szFangFeiNode.active = false;
            this.pdkFangFeiNode.active = false;

            this.addRuleBtnNode.active = true;
            this.addRuleTitleNode.active = true;

            this.createRoomTitleNode.active = false;

            let gameRule = this.dialogParameters.gameRule;
            if (!!gameRule){
                this.setGameRule(gameRule);
            } else {
				// ========== PDK 独立端: 即使添加规则无 gameRule 也默认 PDK (不再要求手动选) ==========
				this._applyStandalonePdkDefaultUi();
			}
        } else {
			// ========== PDK 独立端: 普通"创建房间"路径 → 直接默认选中 PDK ==========
			this._applyStandalonePdkDefaultUi();
		}
		// 初始化完成后再解除保护, 后续用户点击才能切换
		this._isInitializing = false;

		// PDK 独立端: 创建/添加规则按钮按当前 PDK 规则正常计算钻石数
		try { this.updateDiamondCount(Global.Enum.gameType.PDK); } catch(e) { cc.warn('[CreateRoomDialog] updateDiamondCount err:', e); }
    },

	// ========== PDK 独立端: 统一设置"默认选中 PDK 分类"的 UI 状态 ==========
	_applyStandalonePdkDefaultUi: function () {
		try {
			// 1) 隐藏左侧其它游戏分类 (界面只保留 PDK 一个 Toggle)
			if (this.leftNnToggle && this.leftNnToggle.node)    this.leftNnToggle.node.active = false;
			if (this.leftPszToggle && this.leftPszToggle.node)  this.leftPszToggle.node.active = false;
			if (this.leftDgnToggle && this.leftDgnToggle.node)  this.leftDgnToggle.node.active = false;
			if (this.leftSgToggle && this.leftSgToggle.node)    this.leftSgToggle.node.active = false;
			if (this.leftZNMJToggle && this.leftZNMJToggle.node)this.leftZNMJToggle.node.active = false;
			// 2) 选中左侧 PDK Toggle (保持 _isInitializing=true 以避免触发 checkEvents)
			if (this.leftPdkToggle) this.leftPdkToggle.isChecked = true;
			// 3) 隐藏所有非 PDK 的规则面板/房费节点/冗余 UI
			this._hideAllRulePanels();
			if (this.nnRulePanel)   this.nnRulePanel.active = false;
			if (this.dgnRulePanel)  this.dgnRulePanel.active = false;
			if (this.nnFangFeiNode) this.nnFangFeiNode.active = false;
			if (this.dgnFangFeiNode)this.dgnFangFeiNode.active = false;
			if (this.sgFangFeiNode) this.sgFangFeiNode.active = false;
			if (this.szFangFeiNode) this.szFangFeiNode.active = false;
			// 4) 显示 PDK 规则面板 + PDK 房费节点 + 高级小局托管节点(按 canTrust 默认值显隐)
			if (this.ruleNode)      this.ruleNode.active = true;
			if (this.pdkFangFeiNode)this.pdkFangFeiNode.active = true;
			if (this.xiaojuNode)    this.xiaojuNode.active = true; // 出牌时限始终生效, 小局托管选项始终显示
			// 5) 激活创建/添加规则按钮 (不再灰置)
			this._updateCreateButtonState(true);
			// 6) 钻石数量: 留空, 让外层 updateDiamondCount 统一计算并填充 (避免"请先选择游戏"残留)
			if (this.diamondCount)  this.diamondCount.string = '';
		} catch(e) { cc.warn('[CreateRoomDialog] _applyStandalonePdkDefaultUi err:', e); }
	},

	// ================ 新增: 未选游戏时的 UI 干净重置辅助函数 ================
	// 所有分类面板隐藏, 避免上次打开残留 PDK 面板还在
	_hideAllRulePanels: function () {
		try {
			if (this.ruleNode)      this.ruleNode.active = false;
			if (this.nnRuleNode)    this.nnRuleNode.active = false;
			if (this.dgnRuleNode)   this.dgnRuleNode.active = false;
			if (this.sgRuleNode)    this.sgRuleNode.active = false;
			if (this.szRuleNode)    this.szRuleNode.active = false;
			if (this.znmjRuleNode)  this.znmjRuleNode.active = false;
			if (this.xiaojuNode)    this.xiaojuNode.active = false;
			if (this.nnRulePanel)   this.nnRulePanel.active = false;
			if (this.dgnRulePanel)  this.dgnRulePanel.active = false;
		} catch(e) { cc.warn('[CreateRoomDialog] _hideAllRulePanels err:', e); }
	},

	// 所有左侧 Toggle.isChecked = false (Cocos Toggle 设置 isChecked 会触发 checkEvents,
	// 所以必须放在 _isInitializing=true 保护下调用).
	_uncheckAllLeftToggles: function () {
		try {
			if (this.leftPdkToggle)   this.leftPdkToggle.isChecked   = false;
			if (this.leftPszToggle)   this.leftPszToggle.isChecked   = false;
			if (this.leftNnToggle)    this.leftNnToggle.isChecked    = false;
			if (this.leftDgnToggle)   this.leftDgnToggle.isChecked   = false;
			if (this.leftSgToggle)    this.leftSgToggle.isChecked    = false;
			if (this.leftZNMJToggle)  this.leftZNMJToggle.isChecked  = false;
		} catch(e) { cc.warn('[CreateRoomDialog] _uncheckAllLeftToggles err:', e); }
	},

	// 创建按钮(右下角第一个橙色 btn_common_orange) 状态: enabled=false 灰置 + touch 不响应
	_updateCreateButtonState: function (enabled) {
		try {
			// 优先通过 cc.find 找 right 容器下第一个橙色按钮 (创建房间/添加规则 主按钮)
			var createBtnNode = null;
			var rightNode = cc.find('bg/frameBg/right', this.node);
			if (rightNode && rightNode.children && rightNode.children.length > 0) {
				// 所有叫 btn_common_orange 的子节点按 y 从大到小排序, 最靠下 (y 最大) 的是创建按钮
				var oranges = [];
				for (var ci = 0; ci < rightNode.children.length; ci++) {
					var ch = rightNode.children[ci];
					if (ch && ch.name === 'btn_common_orange') oranges.push(ch);
				}
				if (oranges.length === 1) {
					createBtnNode = oranges[0];
				} else if (oranges.length > 1) {
					oranges.sort(function (a, b) { return (b.y || 0) - (a.y || 0); });
					createBtnNode = oranges[0];
				}
			}
			this._createBtnNode = createBtnNode || this._createBtnNode;
			var btnComp = null;
			if (this._createBtnNode) {
				btnComp = this._createBtnNode.getComponent(cc.Button);
				if (btnComp) btnComp.interactable = !!enabled;
				// 同时让整个节点半透明, 提示"当前不可用"
				this._createBtnNode.opacity = enabled ? 255 : 140;
			}
			// title 节点上"添加规则"按钮节点本身不可被禁用, 但能通过 interactable 控制
			if (this.isAddGameRule && this.addRuleBtnNode) {
				var addBtnComp = this.addRuleBtnNode.getComponent(cc.Button);
				if (!addBtnComp) {
					// 有些 addRuleBtnNode 是 Node 但 button 在子节点里
					var innerBtn = this.addRuleBtnNode.getComponentInChildren ?
						this.addRuleBtnNode.getComponentInChildren(cc.Button) : null;
					if (innerBtn) addBtnComp = innerBtn;
				}
				if (addBtnComp) addBtnComp.interactable = !!enabled;
			}
		} catch(e) { cc.warn('[CreateRoomDialog] _updateCreateButtonState err:', e); }
	},

	setGameRule: function (gameRule) {
		// 初始化保护: 避免编程式 isChecked 设置触发 onGameTypeClick 覆盖正确值
		var wasInit = !!this._isInitializing;
		this._isInitializing = true;
		// ========== PDK 独立端兜底: 兼容联盟房回传 gameRule 里 gameType 为空/为旧集合游戏未知值 → 强制默认 PDK ==========
		var knownTypes = [Global.Enum.gameType.PDK]; // 独立端唯一合法类型
		var gt = gameRule && gameRule.gameType;
		if (gt === null || gt === undefined || knownTypes.indexOf(gt) === -1) {
			if (gameRule) gameRule.gameType = Global.Enum.gameType.PDK;
			gt = Global.Enum.gameType.PDK;
		}
		this.gameType = gt;
		// ========== PDK 独立端: 同时隐藏左侧其它游戏分类 Toggle (setGameRule 是 setPDKGameRule 前的入口, 这里也执行一次保证干净) ==========
		try {
			if (this.leftNnToggle && this.leftNnToggle.node)    this.leftNnToggle.node.active = false;
			if (this.leftPszToggle && this.leftPszToggle.node)  this.leftPszToggle.node.active = false;
			if (this.leftDgnToggle && this.leftDgnToggle.node)  this.leftDgnToggle.node.active = false;
			if (this.leftSgToggle && this.leftSgToggle.node)    this.leftSgToggle.node.active = false;
			if (this.leftZNMJToggle && this.leftZNMJToggle.node)this.leftZNMJToggle.node.active = false;
			if (this.nnRulePanel)   this.nnRulePanel.active = false;
			if (this.dgnRulePanel)  this.dgnRulePanel.active = false;
			if (this.nnFangFeiNode) this.nnFangFeiNode.active = false;
			if (this.dgnFangFeiNode)this.dgnFangFeiNode.active = false;
			if (this.sgFangFeiNode) this.sgFangFeiNode.active = false;
			if (this.szFangFeiNode) this.szFangFeiNode.active = false;
		} catch (_) {}
		this.ruleNode.active = (this.gameType == Global.Enum.gameType.PDK);
		this.szRuleNode.active = (this.gameType == Global.Enum.gameType.SZ);
		this.nnRuleNode.active = (this.gameType == Global.Enum.gameType.NN);
		this.dgnRuleNode.active = (this.gameType == Global.Enum.gameType.DGN);
		this.sgRuleNode.active = (this.gameType == Global.Enum.gameType.SG);
		this.znmjRuleNode.active = (this.gameType == Global.Enum.gameType.ZNMJ);
		if (this.gameType == Global.Enum.gameType.PDK) {
			this.setPDKGameRule(gameRule);
			this.leftPdkToggle.isChecked = true;
		}
		else if (this.gameType == Global.Enum.gameType.SZ) {
			this.setSZGameRule(gameRule);
			this.leftPszToggle.isChecked = true;
		}
		else if (this.gameType == Global.Enum.gameType.NN) {
			this.setNNGameRule(gameRule);
			this.leftNnToggle.isChecked = true;
		}
		else if (this.gameType == Global.Enum.gameType.DGN) {
			this.setDGNGameRule(gameRule);
			this.leftDgnToggle.isChecked = true;
		}
		else if (this.gameType == Global.Enum.gameType.SG) {
			this.setSGGameRule(gameRule);
			this.leftSgToggle.isChecked = true;
		}
		else if (this.gameType == Global.Enum.gameType.ZNMJ) {
			this.setZNMJGameRule(gameRule);
			this.leftZNMJToggle.isChecked = true;
		}
		if (!wasInit) this._isInitializing = false;
		// 规则确定后: 创建按钮可用 + 钻石数字正确
		try { this.updateDiamondCount(this.gameType); } catch(_) {}
		this._updateCreateButtonState(true);
	},

	/*
	 * 跑得快规则按钮
	 */
	onPDKRuleButtonClick: function (event, param) {
		console.log('onPDKRuleButtonClick', param);
		if (param.indexOf('bureau') != -1) {
			this.pdkGameRule.bureau = parseInt(param.split('_')[1]);
            this.updateDiamondCount(Global.Enum.gameType.PDK);
		}
		else if(['JINGDIAN', 'CARDS15', 'PINGJIANG'].indexOf(param) != -1) {
			this.pdkGameRule.gameFrameType = PDKProto.gameType[param];
		}
		else if(param == 'fangzuobi') {
			this.pdkGameRule.fangzuobi = event.isChecked;
		}
		else if (param == 'xianshipai') {
			this.pdkGameRule.showCardsCount = true;
		}
		else if(param == 'buxianshipai') {
			this.pdkGameRule.showCardsCount = false;
		}
		else if(param == 'heitao3') {
			this.pdkGameRule.heitao3 = event.isChecked;
		}
		else if(param == 'bubaiwei') {
			this.pdkGameRule.baiwei = !event.isChecked;
		}
		else if(param.indexOf('member') != -1) {
			this.pdkGameRule.maxPlayerCount = parseInt(param.slice(6));
			this.pdkGameRule.minPlayerCount = parseInt(param.slice(6));
            this.updateDiamondCount(Global.Enum.gameType.PDK);
		}
		else if(param == 'kechai') {
			this.pdkGameRule.chaizhadan = true;
		}
		else if(param == 'bukechai') {
			this.pdkGameRule.chaizhadan = false;
		}
		else if(param == 'hongtao10') {
			this.pdkGameRule.hongtao10 = event.isChecked;
		}
		else if(param == 'bichu') {
			this.pdkGameRule.bichu = true;
		}
		else if(param == 'bubichu') {
			this.pdkGameRule.bichu = false;
		}
		else if(param == 'zhineng') {
			this.pdkGameRule.zhinengshunzi = event.isChecked;
		}
		// 出牌时限: 30s / 60s / 120s (只改时间, 不影响托管类型)
		else if(['tuoguan30', 'tuoguan60', 'tuoguan120'].indexOf(param) != -1) {
			this.pdkGameRule.trustTm = parseInt(param.slice(7));
		}
		// 高级: 不托管 / 小局托管 / 全局托管 (三选一, 全局 = canTrust 且非小局, 不新增字段)
		else if(param == 'butuoguan' || param == 'xiaoju' || param == 'quanju') {
			if (event && event.isChecked === false) return; // 忽略取消选中的回调
			this.pdkGameRule.canTrust    = (param != 'butuoguan');
			this.pdkGameRule.xiaojuTrust = (param == 'xiaoju');
		}
		else if(param == '4dai2') {
			this.pdkGameRule.fourTakeTwo = event.isChecked;
		}
		else if(param == '4dai3') {
			this.pdkGameRule.fourTakeThree = event.isChecked;
		}
		else if(param == '3Azha') {
			this.pdkGameRule.ThreeABomb = event.isChecked;
			this.pdkGameRule.threeABomb = event.isChecked; // 双写兜底(兼容服务端任一json tag大小写)
		}
		else if(param == 'yuyin') {
			this.pdkGameRule.yuyin = event.isChecked;
		}
		else if(param == 'chat') {
			this.pdkGameRule.isChat = event.isChecked;
		}
		else if(param == 'huifang') {
			this.pdkGameRule.isReview = event.isChecked;
		}
		console.log('this.pdkGameRule', this.pdkGameRule);
	},

	onGameTypeClick: function (event, param) {
		// ========== 初始化保护: 编程式 isChecked 设置不激活此点击 ==========
		if (this._isInitializing) { return; }
		if (param == 'PDK') {
			this.gameType = Global.Enum.gameType.PDK;
		}
		else if (param == 'NN') {
			this.gameType = Global.Enum.gameType.NN;
			this.nnRulePanel.active = false;
		}
		else if (param == 'SG') {
			this.gameType = Global.Enum.gameType.SG;
		}
		else if (param == 'SZ') {
			this.gameType = Global.Enum.gameType.SZ;
		}
		else if (param == 'ZNMJ') {
			this.gameType = Global.Enum.gameType.ZNMJ;
		}
		else if (param == 'DGN') {
			this.gameType = Global.Enum.gameType.DGN;
		} else {
			// 未知分类字符串: 拦截并保持 gameType 不变
			cc.warn('[CreateRoomDialog] onGameTypeClick unknown param:', param);
			return;
		}
		this.ruleNode.active = (param == 'PDK');
		this.nnRuleNode.active = (param == 'NN');
		this.sgRuleNode.active = (param == 'SG');
		this.szRuleNode.active = (param == 'SZ');
		this.znmjRuleNode.active = (param == 'ZNMJ');
		this.dgnRuleNode.active = (param == 'DGN');
		// ========== 新增: 明确选中后激活创建按钮 + 更新钻石数 ==========
		this._updateCreateButtonState(true);
		this.updateDiamondCount(this.gameType);
	},

    onBtnClk: function (event, param) {
        Global.AudioManager.playCommonSoundClickButton();
		switch (param) {
			case 'close':
				Global.DialogManager.destroyDialog(this);
				break;
			case 'createRoom':
				// ========== PDK 独立端兜底: 集合游戏的"请先选择游戏分类"拦截已不合时宜 (此工程只有跑得快一款).
				// 如果某些路径(初始化/回调时序)下 gameType 仍为 null, 默认归位 PDK, 禁止再弹 tip 拦截用户. ==========
				if (this.gameType == null || this.gameType === undefined) {
					this.gameType = Global.Enum.gameType.PDK;
				}
				let gameRule = {};
				if (this.gameType == Global.Enum.gameType.NN) {
					gameRule = this.nnGameRule;
				}
				else if (this.gameType == Global.Enum.gameType.DGN) {
					gameRule = this.dgnGameRule;
					if (gameRule.xiazhuangfen <= 0) {
						Global.DialogManager.addTipDialog("您还没有设置下庄分！");
						return;
					}
				}
				else if (this.gameType == Global.Enum.gameType.SG) {
					gameRule = this.sgGameRule;
				}
				else if (this.gameType == Global.Enum.gameType.SZ) {
					gameRule = this.szGameRule;
				}
				else if (this.gameType == Global.Enum.gameType.PDK) {
					gameRule = this.pdkGameRule;
				}
				else if (this.gameType == Global.Enum.gameType.ZNMJ) {
					gameRule = this.znmjGameRule;
				} else {
					// 双重保险: gameType 不在已知列表里
					Global.DialogManager.addTipDialog("请先选择正确的游戏分类");
					return;
				}
				if (!!this.isAddGameRule){
					this.addGameRuleCallback(this.gameType, gameRule);
					Global.DialogManager.destroyDialog(this);
				} else{
					Global.DialogManager.addLoadingCircle();
					gameRule.roomType = this.gameType;
					if (!gameRule.payType) gameRule.payType = Global.Enum.roomPayType.AAZHIFU;
					// 测试使用，实际所需钻石数量需要做计算
					// 计算需要的钻石数量
					Global.API.hall.createRoomRequest(gameRule, null, 1);
				}
				break;
		}
	},

	/*
	 * 牛牛规则按钮
	 */
	onNNRuleButtonClick: function (event, param) {
		console.log('onNNRuleButtonClick', param);
		if (param.indexOf('bureau') != -1) {
			let bureau = parseInt(param.split('_')[1]);
			this.nnGameRule.bureau = bureau;
			this.nnCostBase = 1;
			if (bureau == 20) {
				this.nnCostBase = 2;
			}
			else if (bureau == 30) {
				this.nnCostBase = 3;
			}
			this.nnAALabel.string = 'AA支付 x' + this.nnCostBase*1;
			this.nnDYJLabel.string = '大赢家支付 x' + this.nnCostBase*6;
			this.nnWZFLabel.string = '我支付 x' + this.nnCostBase*5;
			if (this.nnGameRule.payType == enumeration.roomPayType.AAZHIFU) {
				this.nnGameRule.payDiamond = this.nnCostBase*1;
			}
			else if (this.nnGameRule.payType == enumeration.roomPayType.YINGJIAZHIFU) {
				this.nnGameRule.payDiamond = this.nnCostBase*6;
			}
			else if (this.nnGameRule.payType == enumeration.roomPayType.WOZHIFU) {
				this.nnGameRule.payDiamond = this.nnCostBase*5;
			}

            this.updateDiamondCount(Global.Enum.gameType.NN);
		}
		else if(['BIG', 'LITTLE', 'DIANZI'].indexOf(param) != -1) {
			this.nnGameRule.scaleType = PDKProto.scaleType[param];
		}
		else if(['NIUNIU', 'ZHIYOUQZ', 'LUNZHUANG', 'TONGBI', 'FANGZHU', 'MINGPAIQZ'].indexOf(param) != -1) {
			this.nnGameRule.gameFrameType = PDKProto.gameType[param];
		}
		else if(param.indexOf('member') != -1) {
			this.nnGameRule.maxPlayerCount = parseInt(param.slice(6));
            this.updateDiamondCount(Global.Enum.gameType.NN);
		}
		else if(['AAZHIFU', 'YINGJIAZHIFU', 'WOZHIFU'].indexOf(param) != -1) {
			// ========== P1 修复: PDK 独立端 支付选项 必须写入 pdkGameRule.payType ==========
			// 原实现仅写 nnGameRule, 导致 PDK 分支完全靠 L588 创建前兜底为 AAZHIFU
			// 用户切换大赢家/我支付 时无任何效果, 需补上明确分支.
			if (this.gameType === Global.Enum.gameType.PDK) {
				if (param === 'AAZHIFU') {
					this.pdkGameRule.payType = enumeration.roomPayType.AAZHIFU;
				} else if (param === 'YINGJIAZHIFU') {
					this.pdkGameRule.payType = enumeration.roomPayType.YINGJIAZHIFU;
				} else if (param === 'WOZHIFU') {
					this.pdkGameRule.payType = enumeration.roomPayType.WOZHIFU;
				}
				// 支付方式 切换时, 房费同步重算
				try { this.updateDiamondCount(this.gameType); } catch (_) {}
			} else {
				this.nnGameRule.payType = enumeration.roomPayType[param];
				if (param == 'AAZHIFU') {
					this.nnGameRule.payDiamond = this.nnCostBase * 1;
				}
				else if (param == 'YINGJIAZHIFU') {
					this.nnGameRule.payDiamond = this.nnCostBase * 6;
				}
				else if (param == 'WOZHIFU') {
					this.nnGameRule.payDiamond = this.nnCostBase * 5;
				}
			}
		}
		else if(param == 'ming3an2') {
			this.nnGameRule.sendCardType = PDKProto.sendCardType.MING3AN2;
		}
		else if(param == 'ming4an1') {
			this.nnGameRule.sendCardType = PDKProto.sendCardType.MING4AN1;
		}
		else if(param == 'quanan') {
			this.nnGameRule.sendCardType = PDKProto.sendCardType.QUANAN;
		}
		else if(['SHUNZINIU', 'YINNIU', 'TONGHUANIU', 'WUHUANIU', 'HULUNIU', 'WUXIAONIU', 'ZHADANNIU', 'YITIAOLONG', 'TONGHUASHUN'].indexOf(param) != -1) {
			this.nnGameRule.cardsType[param] = (event.isChecked)? PDKProto.cardsType[param]:null;
		}
		else if(param == 'jinren') {
			this.nnGameRule.canEnter = event.isChecked;
		}
		else if(param == 'guanzhan') {
			this.nnGameRule.canWatch = event.isChecked;
		}
		else if(param == 'cuopai') {
			this.nnGameRule.cuopai = event.isChecked;
		}
		else if(param == 'butuoguan') {
			this.nnGameRule.canTrust = false;
		}
		else if(param == 'tuoguan10') {
			this.nnGameRule.canTrust = true;
			this.nnGameRule.trustTm = 10;
		}
		else if(param == 'tuoguan15') {
			this.nnGameRule.canTrust = true;
			this.nnGameRule.trustTm = 15;
		}
		else if(param == 'tuoguan20') {
			this.nnGameRule.canTrust = true;
			this.nnGameRule.trustTm = 20;
		}
		else if(param == 'tuoguan30') {
			this.nnGameRule.canTrust = true;
			this.nnGameRule.trustTm = 30;
		}
		else if(param == 'yuyin') {
			this.nnGameRule.yuyin = event.isChecked;
		}
		else if(param == 'tuizhu') {
			this.nnGameRule.tuizhu = event.isChecked;
		}
		else if(param == 'tui10') {
			this.nnGameRule.tuiScale = [3, 10];
		}
		else if(param == 'tui20') {
			this.nnGameRule.tuiScale = [6, 20];
		}
		else if(param == 'fen12') {
			this.nnGameRule.canPourScores = [1, 2];
		}
		else if(param == 'fen24') {
			this.nnGameRule.canPourScores = [2, 4];
		}
		else if(param == 'fen48') {
			this.nnGameRule.canPourScores = [4, 8];
		}
		else if(param == 'rulepanel') {
			this.nnRulePanel.active = !this.nnRulePanel.active;
			if (this.nnGameRule.scaleType == PDKProto.scaleType.DIANZI) {
				cc.find("tonghuashun/label", this.nnRulePanel).getComponent(cc.Label).string = "同花顺(16倍)";
				cc.find("yitiaolong/label", this.nnRulePanel).getComponent(cc.Label).string = "一条龙(15倍)";
				cc.find("zhadan/label", this.nnRulePanel).getComponent(cc.Label).string = "炸弹牛(14倍)";
				cc.find("wuxiaoniu/label", this.nnRulePanel).getComponent(cc.Label).string = "五小牛(13倍)";
				cc.find("huluniu/label", this.nnRulePanel).getComponent(cc.Label).string = "葫芦牛(12倍)";
				cc.find("wuhuaniu/label", this.nnRulePanel).getComponent(cc.Label).string = "五花牛(11倍)";
				cc.find("tonghuaniu/label", this.nnRulePanel).getComponent(cc.Label).string = "同花牛(11倍)";
				cc.find("shunziniu/label", this.nnRulePanel).getComponent(cc.Label).string = "顺子牛(11倍)";
			}
			else {
				cc.find("tonghuashun/label", this.nnRulePanel).getComponent(cc.Label).string = "同花顺(10倍)";
				cc.find("yitiaolong/label", this.nnRulePanel).getComponent(cc.Label).string = "一条龙(9倍)";
				cc.find("zhadan/label", this.nnRulePanel).getComponent(cc.Label).string = "炸弹牛(8倍)";
				cc.find("wuxiaoniu/label", this.nnRulePanel).getComponent(cc.Label).string = "五小牛(7倍)";
				cc.find("huluniu/label", this.nnRulePanel).getComponent(cc.Label).string = "葫芦牛(6倍)";
				cc.find("wuhuaniu/label", this.nnRulePanel).getComponent(cc.Label).string = "五花牛(6倍)";
				cc.find("tonghuaniu/label", this.nnRulePanel).getComponent(cc.Label).string = "同花牛(6倍)";
				cc.find("shunziniu/label", this.nnRulePanel).getComponent(cc.Label).string = "顺子牛(4倍)";
			}
		}
		else if(param == "banklimit") {
			let num = parseInt(this.nnRobBankEdit.string);
			if (isNaN(num) || num < 0) {
				Global.DialogManager.addTipDialog("输入格式不正确！");
			}
			else {
				this.nnGameRule.robBankLimit = num;
			}
		}
		console.log('this.nnGameRule', this.nnGameRule);
	},

	/*
	 * 斗公牛规则
	 */
	onDGNRuleButtonClick: function (event, param) {
		console.log('onDGNRuleButtonClick', param);
		if (param.indexOf('bureau') != -1) {
			let bureau = parseInt(param.split('_')[1]);
			this.dgnGameRule.bureau = bureau;
			this.dgnCostBase = 1;
			if (bureau == 20) {
				this.dgnCostBase = 2;
			}
			else if (bureau == 30) {
				this.dgnCostBase = 3;
			}
			/* this.dgnAALabel.string = 'AA支付 x' + this.dgnCostBase*1;
			this.dgnDYJLabel.string = '大赢家支付 x' + this.dgnCostBase*6;
			this.dgnWZFLabel.string = '我支付 x' + this.dgnCostBase*5; */
			if (this.dgnGameRule.payType == enumeration.roomPayType.AAZHIFU) {
				this.dgnGameRule.payDiamond = this.dgnCostBase*1;
			}
			else if (this.dgnGameRule.payType == enumeration.roomPayType.YINGJIAZHIFU) {
				this.dgnGameRule.payDiamond = this.dgnCostBase*6;
			}
			else if (this.dgnGameRule.payType == enumeration.roomPayType.WOZHIFU) {
				this.dgnGameRule.payDiamond = this.dgnCostBase*5;
			}

            this.updateDiamondCount(Global.Enum.gameType.DGN);
		}
		else if(['BIG', 'LITTLE', 'DIANZI'].indexOf(param) != -1) {
			this.dgnGameRule.scaleType = DGNProto.scaleType[param];
		}
		else if(param.indexOf('member') != -1) {
			this.dgnGameRule.maxPlayerCount = parseInt(param.slice(6));
            this.updateDiamondCount(Global.Enum.gameType.DGN);
		}
		else if(['AAZHIFU', 'YINGJIAZHIFU', 'WOZHIFU'].indexOf(param) != -1) {
			this.dgnGameRule.payType = enumeration.roomPayType[param];
			if (param == 'AAZHIFU') {
				this.dgnGameRule.payDiamond = this.dgnCostBase * 1;
			}
			else if (param == 'YINGJIAZHIFU') {
				this.dgnGameRule.payDiamond = this.dgnCostBase * 6;
			}
			else if (param == 'WOZHIFU') {
				this.dgnGameRule.payDiamond = this.dgnCostBase * 5;
			}
		}
		else if(['SHUNZINIU', 'YINNIU', 'TONGHUANIU', 'WUHUANIU', 'HULUNIU', 'WUXIAONIU', 'ZHADANNIU', 'YITIAOLONG', 'TONGHUASHUN'].indexOf(param) != -1) {
			this.dgnGameRule.cardsType[param] = (event.isChecked)? DGNProto.cardsType[param]:null;
		}
		else if(param == 'jinren') {
			this.dgnGameRule.canEnter = event.isChecked;
		}
		else if(param == 'guanzhan') {
			this.dgnGameRule.canWatch = event.isChecked;
		}
		else if(param == 'cuopai') {
			this.dgnGameRule.cuopai = event.isChecked;
		}
		else if(param == 'butuoguan') {
			this.dgnGameRule.canTrust = false;
		}
		else if(param == 'tuoguan10') {
			this.dgnGameRule.canTrust = true;
			this.dgnGameRule.trustTm = 10;
		}
		else if(param == 'tuoguan15') {
			this.dgnGameRule.canTrust = true;
			this.dgnGameRule.trustTm = 15;
		}
		else if(param == 'tuoguan20') {
			this.dgnGameRule.canTrust = true;
			this.dgnGameRule.trustTm = 20;
		}
		else if(param == 'tuoguan30') {
			this.dgnGameRule.canTrust = true;
			this.dgnGameRule.trustTm = 30;
		}
		else if(param == 'yuyin') {
			this.dgnGameRule.yuyin = event.isChecked;
		}
		else if(param == 'tuizhu') {
			this.dgnGameRule.tuizhu = event.isChecked;
		}
		else if(param == 'rulepanel') {
			this.dgnRulePanel.active = !this.dgnRulePanel.active;
			if (this.dgnGameRule.scaleType == DGNProto.scaleType.DIANZI) {
				cc.find("tonghuashun/label", this.dgnRulePanel).getComponent(cc.Label).string = "同花顺(16倍)";
				cc.find("yitiaolong/label", this.dgnRulePanel).getComponent(cc.Label).string = "一条龙(15倍)";
				cc.find("zhadan/label", this.dgnRulePanel).getComponent(cc.Label).string = "炸弹牛(14倍)";
				cc.find("wuxiaoniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "五小牛(13倍)";
				cc.find("huluniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "葫芦牛(12倍)";
				cc.find("wuhuaniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "五花牛(11倍)";
				cc.find("tonghuaniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "同花牛(11倍)";
				cc.find("shunziniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "顺子牛(11倍)";
			}
			else {
				cc.find("tonghuashun/label", this.dgnRulePanel).getComponent(cc.Label).string = "同花顺(10倍)";
				cc.find("yitiaolong/label", this.dgnRulePanel).getComponent(cc.Label).string = "一条龙(9倍)";
				cc.find("zhadan/label", this.dgnRulePanel).getComponent(cc.Label).string = "炸弹牛(8倍)";
				cc.find("wuxiaoniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "五小牛(7倍)";
				cc.find("huluniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "葫芦牛(6倍)";
				cc.find("wuhuaniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "五花牛(6倍)";
				cc.find("tonghuaniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "同花牛(6倍)";
				cc.find("shunziniu/label", this.dgnRulePanel).getComponent(cc.Label).string = "顺子牛(4倍)";
			}
		}
		else if(param == "xiazhuangfen") {
			let num = parseInt(this.nnXiazhuangfenEdit.string);
			if (isNaN(num) || num < 0) {
				Global.DialogManager.addTipDialog("输入格式不正确！");
			}
			else {
				this.dgnGameRule.xiazhuangfen = num;
			}
		}
		else if(["shouzhuang_50", "shouzhuang_100", "shouzhuang_200", "shouzhuang_400", "shouzhuang_500", "shouzhuang_1000", "shouzhuang_2000", "shouzhuang_4000"].indexOf(param) != -1) {
			this.dgnGameRule.shouzhuang = parseInt(param.split("_")[1]);
		}
		else if(["shouju_10", "shouju_20"].indexOf(param) != -1) {
			this.dgnGameRule.firstBureauRate = parseInt(param.split("_")[1])/100;
		}
		else if(["shoujuhou_10", "shoujuhou_5"].indexOf(param) != -1) {
			this.dgnGameRule.bureauRate = parseInt(param.split("_")[1])/100;
		}
		else if(param == "shengzhuang") {
			this.dgnGameRule.lianzhuangType = DGNProto.lianzhuangType.SHENGZHUANG;
		}
		else if(param == "lunzhuang") {
			this.dgnGameRule.lianzhuangType = DGNProto.lianzhuangType.LUNZHUANG;
		}
		else if (param == "lianzhuang_1") {
			this.dgnGameRule.lianzhuangCount = 1;
		}
		else if (param == "lianzhuang_2") {
			this.dgnGameRule.lianzhuangCount = 2;
		}
		console.log('this.dgnGameRule', this.dgnGameRule);
	},

	/*
	 * 三公规则按钮
	 */
	onSGRuleButtonClick: function (event, param) {
		console.log('onSGRuleButtonClick', param);
		if (param.indexOf('bureau') != -1) {
			this.sgGameRule.bureau = parseInt(param.split('_')[1]);
            this.updateDiamondCount(Global.Enum.gameType.SG);
		}
		else if(param.indexOf('member') != -1) {
			this.sgGameRule.maxPlayerCount = parseInt(param.slice(6));
            this.updateDiamondCount(Global.Enum.gameType.SG);
		}
		else if(['BIG', 'LITTLE'].indexOf(param) != -1) {
			this.sgGameRule.scaleType = SGProto.scaleType[param];
		}
		else if(['QIANGZHUANG', 'DACHIXIAOZHUANG', 'BAWANGZHUANG', 'LUNZHUANG', 'SANGONGZHUANG', 'PAIDAZHUANG'].indexOf(param) != -1) {
			this.sgGameRule.gameFrameType = SGProto.gameType[param];
		}
		else if (['QUANAN', 'MING1AN2', 'MING2AN1'].indexOf(param) != -1) {
			this.sgGameRule.sendCardType = SGProto.sendCardType[param];
		}
		else if(param.indexOf('/') != -1) {
			let array = param.split('/');
			for (let i = 0; i < array.length; ++i) {
				array[i] = parseInt(array[i]);
			}
			this.sgGameRule.canPourScores = array;
			this.sgGameRule.maxCanPourGold = array[3];
			this.maxPourScoreEdit.string = ""+array[3];
		}
		else if(param == 'cuopai') {
			this.sgGameRule.cuopai = event.isChecked;
		}
		else if(param == 'jinren') {
			this.sgGameRule.canEnter = event.isChecked;
		}
		else if(param == 'guanzhan') {
			this.sgGameRule.canWatch = event.isChecked;
		}
		else if(param == 'tuoguan') {
			this.sgGameRule.canTrust = event.isChecked;
		}
		else if(param == 'yuyin') {
			this.sgGameRule.yuyin = event.isChecked;
		}
		else if(param == 'editbox') {
			let num = parseInt(this.maxPourScoreEdit.string);
			if (isNaN(num) || num <= 0) {
				Global.DialogManager.addTipDialog("输入格式不正确！");
				this.maxPourScoreEdit.string = ""+this.sgGameRule.canPourScores[3];
			}
			else if(num < this.sgGameRule.canPourScores[3]) {
				Global.DialogManager.addTipDialog("下限必须不小于"+this.sgGameRule.canPourScores[3]+"!");
				this.maxPourScoreEdit.string = ""+this.sgGameRule.canPourScores[3];
			}
			else {
				this.sgGameRule.maxCanPourGold = num;
			}
		}
		console.log('this.sgGameRule', this.sgGameRule);
	},

	/*
	 * 三张规则
	 */
	onSZRuleButtonClick: function (event, param) {
		console.log('onSZRuleButtonClick', param);
		if (param.indexOf('bureau') != -1) {
			this.szGameRule.bureau = parseInt(param.split('_')[1]);
			this.updateDiamondCount(Global.Enum.gameType.SZ);
		}
		else if(param.indexOf('member') != -1) {
			this.szGameRule.maxPlayerCount = parseInt(param.slice(6));
            this.updateDiamondCount(Global.Enum.gameType.SZ);
		}
		else if (param.indexOf('ROUND') != -1) {
			this.szGameRule.roundType = SZProto.roundType[param];
		}
		else if(['1-4', '3-12', '5-20'].indexOf(param) != -1) {
			let array = param.split('-');
			for (let i = 0; i < array.length; ++i) {
				array[i] = parseInt(array[i]);
			}
			this.szGameRule.maxScore = array.pop();
			this.szGameRule.addScores = array;
		}
		else if(param == 'jinren') {
			this.szGameRule.canEnter = event.isChecked;
		}
		else if(param == 'guanzhan') {
			this.szGameRule.canWatch = event.isChecked;
		}
		else if(param == 'cuopai') {
			this.szGameRule.cuopai = event.isChecked;
		}
		else if(param == 'tuoguan') {
			this.szGameRule.canTrust = event.isChecked;
		}
		else if(['NONE', 'MEN1', 'MEN2', 'MEN3'].indexOf(param) != -1) {
			this.szGameRule.gameFrameType = SZProto.gameType[param];
		}
		else if(param == 'yuyin') {
			this.szGameRule.yuyin = event.isChecked;
		}
		else if(param == 'fangzuobi') {
			this.szGameRule.fangzuobi = event.isChecked;
		}
		console.log('this.sgGameRule', this.szGameRule);
	},

	/*
	 * 麻将规则
	 */
	onMJRuleButtonClick: function (event, param) {
		console.log('onMJRuleButtonClick', param);
		if (param.indexOf('bureau') != -1) {
			this.znmjGameRule.bureau = parseInt(param.split('_')[1]);
			this.updateDiamondCount(Global.Enum.gameType.ZNMJ);
		}
		else if(param.indexOf('member') != -1) {
			this.znmjGameRule.maxPlayerCount = parseInt(param.slice(6));
            this.updateDiamondCount(Global.Enum.gameType.ZNMJ);
		}
		else if(param == 'hongzhong4') {
			this.znmjGameRule.gameFrameType = MJProto.gameType.HONGZHONG4;
		}
		else if(param == 'hongzhong8') {
			this.znmjGameRule.gameFrameType = MJProto.gameType.HONGZHONG8;
		}
		else if(param.indexOf('ma') != -1) {
			this.znmjGameRule.ma = parseInt(param.slice(2));
		}
		else if(['tuo_30', 'tuo_60', 'tuo_120'].indexOf(param) != -1) {
			this.znmjGameRule.canTrust = true;
			this.znmjGameRule.trustTm = parseInt(param.slice(4));
		}
		else if(param == 'tuo_0') {
			this.znmjGameRule.canTrust = false;
			this.znmjGameRule.trustTm = 0;
		}
		else if(param == 'qidui') {
			this.znmjGameRule.qidui = event.isChecked;
		}
		else if(param == 'chunniunai') {
			this.znmjGameRule.chunniunai = event.isChecked;
		}
		console.log(this.znmjGameRule);
	},

	updateDiamondCount: function (gameType) {
		let gameRule = null;
		if (gameType === Global.Enum.gameType.SG){
            gameRule = this.sgGameRule;
            let maxPlayerCount = gameRule.maxPlayerCount;
            let bureau = gameRule.bureau;
            let diamondCount = maxPlayerCount * (Math.floor(bureau/10));
            gameRule.payDiamond = diamondCount;
            this.diamondCount.string = diamondCount;
		} 
		else if (gameType === Global.Enum.gameType.SZ){
			gameRule = this.szGameRule;
            let maxPlayerCount = gameRule.maxPlayerCount;
            let bureau = gameRule.bureau;
			let diamondCount = 0;
			if (bureau === 6){
                diamondCount = maxPlayerCount;
			} else if (bureau === 10){
                diamondCount = maxPlayerCount * 2;
			} else if (bureau === 15){
                diamondCount = maxPlayerCount * 3;
			} else if (bureau === 20){
                diamondCount = maxPlayerCount * 4;
			}
            gameRule.payDiamond = diamondCount;
            this.diamondCount.string = diamondCount;
		}
		else if (gameType === Global.Enum.gameType.NN){
            gameRule = this.nnGameRule;
            let maxPlayerCount = gameRule.maxPlayerCount;
            let bureau = gameRule.bureau;
            let diamondCount = maxPlayerCount * (Math.floor(bureau/10));
            gameRule.payDiamond = diamondCount;
            this.diamondCount.string = diamondCount;
        }
		else if (gameType === Global.Enum.gameType.DGN){
            gameRule = this.dgnGameRule;
            let maxPlayerCount = gameRule.maxPlayerCount;
            let bureau = gameRule.bureau;
            let diamondCount = maxPlayerCount * (Math.floor(bureau/10));
            gameRule.payDiamond = diamondCount;
            this.diamondCount.string = diamondCount;
        }
		else if (gameType === Global.Enum.gameType.PDK){
            gameRule = this.pdkGameRule;
            let maxPlayerCount = gameRule.maxPlayerCount;
            let bureau = gameRule.bureau;
            let diamondCount = maxPlayerCount * (Math.floor(bureau/10));
            gameRule.payDiamond = diamondCount;
            this.diamondCount.string = diamondCount;
        }
		else if (gameType === Global.Enum.gameType.ZNMJ){
            gameRule = this.znmjGameRule;
            let maxPlayerCount = gameRule.maxPlayerCount;
            let bureau = gameRule.bureau;
            let diamondCount = maxPlayerCount * (Math.floor(bureau/8));
            gameRule.payDiamond = diamondCount;
            this.diamondCount.string = diamondCount;
		}
    },

	setPDKGameRule: function (gameRule) {
		// ========== 双保险: threeABomb(小t) / ThreeABomb(大T) 任一有值都归一化到 ThreeABomb ==========
		//  兼容旧服务端tag `json:"threeABomb"` 和新服务端 `json:"ThreeABomb"` 两种序列化输出.
		if (gameRule) {
			if (gameRule.ThreeABomb === undefined && gameRule.threeABomb !== undefined) {
				gameRule.ThreeABomb = !!gameRule.threeABomb;
			}
			if (gameRule.threeABomb === undefined && gameRule.ThreeABomb !== undefined) {
				gameRule.threeABomb = !!gameRule.ThreeABomb;
			}
		}
		this.pdkGameRule = gameRule;
		/* 局数 */
		let toggle = cc.find('bureauNumber/ToggleContainer/toggle1', this.ruleNode);
		if (this.pdkGameRule.bureau == 20) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle3', this.ruleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 人数 */
		toggle = cc.find('renshu/ToggleContainer/toggle1', this.ruleNode);
		if (this.pdkGameRule.maxPlayerCount == 3) {
			toggle = cc.find('renshu/ToggleContainer/toggle2', this.ruleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 玩法 */
		toggle = cc.find('wanfa/ToggleContainer1/toggle1', this.ruleNode);
		if (this.pdkGameRule.gameFrameType == PDKProto.gameType.CARDS15) {
			toggle = cc.find('wanfa/ToggleContainer1/toggle2', this.ruleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 显示牌数 */
		toggle = cc.find('wanfa/ToggleContainer2/toggle1', this.ruleNode);
		if (this.pdkGameRule.showCardsCount == false) {
			toggle = cc.find('wanfa/ToggleContainer2/toggle2', this.ruleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 出牌时限 (原"高级"托管, 现为出牌时限一行; 不再有"不托管") */
		// 兼容旧规则: canTrust=false 或 trustTm 不在 30/60/120 内 → 统一归位 30s, 同步回 pdkGameRule 保证 UI 与提交值一致
		if (PDK_TIME_LIMIT_LIST.indexOf(this.pdkGameRule.trustTm) === -1) {
			this.pdkGameRule.trustTm = 30;
		}
		if (PDK_TIME_LIMIT_PATH) {
			toggle = cc.find(PDK_TIME_LIMIT_PATH + '/toggle' + (PDK_TIME_LIMIT_LIST.indexOf(this.pdkGameRule.trustTm) + 1), this.ruleNode);
			if (toggle) toggle.getComponent(cc.Toggle).isChecked = true;
			else cc.warn('[CreateRoomDialog] 出牌时限 toggle 未找到, 请检查 PDK_TIME_LIMIT_PATH:', PDK_TIME_LIMIT_PATH);
		}
		// 托管类型: toggle0=不托管, toggle1=小局托管, toggle2=全局托管
		let trustIdx = !this.pdkGameRule.canTrust ? 0 : (this.pdkGameRule.xiaojuTrust ? 1 : 2);
		toggle = cc.find('gaoji/ToggleContainer/toggle' + trustIdx, this.ruleNode);
		if (toggle) toggle.getComponent(cc.Toggle).isChecked = true;
		cc.find('gaoji/4dai2', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.fourTakeTwo;
		cc.find('gaoji/4dai3', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.fourTakeThree;
		cc.find('gaoji/3Azha', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.ThreeABomb;
		cc.find('gaoji/yuyin', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.yuyin;
		cc.find('gaoji/chat', this.ruleNode).getComponent(cc.Toggle).isChecked = (this.pdkGameRule.isChat !== false);
		cc.find('gaoji/huifang', this.ruleNode).getComponent(cc.Toggle).isChecked = (this.pdkGameRule.isReview !== false);
		/* 拆炸弹 */
		toggle = cc.find('gaoji/ToggleContainer2/toggle1', this.ruleNode);
		if (this.pdkGameRule.chaizhadan) {
			toggle = cc.find('gaoji/ToggleContainer2/toggle2', this.ruleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		cc.find('gaoji/shuangbei', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.hongtao10;
		cc.find('gaoji/fangzuobi', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.fangzuobi;
		cc.find('gaoji/heitao', this.ruleNode).getComponent(cc.Toggle).isChecked = this.pdkGameRule.heitao3;
		cc.find('gaoji/baiwei', this.ruleNode).getComponent(cc.Toggle).isChecked = !this.pdkGameRule.baiwei;
	},

	setSZGameRule: function (gameRule) {
		this.szGameRule = gameRule;
		/* 局数 */
		let toggle = cc.find('bureauNumber/ToggleContainer/toggle1', this.szRuleNode);
		if (this.szGameRule.bureau == 10) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle2', this.szRuleNode);
		}
		else if (this.szGameRule.bureau == 15) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle3', this.szRuleNode);
		}
		else if (this.szGameRule.bureau == 20) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle4', this.szRuleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 人数 */
		toggle = cc.find('renshu/ToggleContainer/toggle1', this.szRuleNode);
		if (this.szGameRule.maxPlayerCount == 8) {
			toggle = cc.find('renshu/ToggleContainer/toggle2', this.szRuleNode);
		}
		else if (this.szGameRule.maxPlayerCount == 10) {
			toggle = cc.find('renshu/ToggleContainer/toggle3', this.szRuleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 下注分 */
		toggle = cc.find('difen/ToggleContainer/toggle1', this.szRuleNode);
		if (this.szGameRule.maxScore == 12) {
			toggle = cc.find('difen/ToggleContainer/toggle2', this.szRuleNode);
		}
		else if (this.szGameRule.maxScore == 20) {
			toggle = cc.find('difen/ToggleContainer/toggle3', this.szRuleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 轮数 */
		toggle = cc.find('lunshu/ToggleContainer/toggle1', this.szRuleNode);
		if (this.szGameRule.roundType == SZProto.roundType.ROUND15) {
			toggle = cc.find('lunshu/ToggleContainer/toggle2', this.szRuleNode);
		}
		else if (this.szGameRule.roundType == SZProto.roundType.ROUND20) {
			toggle = cc.find('lunshu/ToggleContainer/toggle3', this.szRuleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 玩法 */
		toggle = cc.find('wanfa/ToggleContainer/toggle0', this.szRuleNode);
		if (this.szGameRule.gameFrameType == SZProto.gameType.MEN1) {
			toggle = cc.find('wanfa/ToggleContainer/toggle1', this.szRuleNode);
		}
		else if (this.szGameRule.gameFrameType == SZProto.gameType.MEN2) {
			toggle = cc.find('wanfa/ToggleContainer/toggle2', this.szRuleNode);
		}
		else if (this.szGameRule.gameFrameType == SZProto.gameType.MEN3) {
			toggle = cc.find('wanfa/ToggleContainer/toggle3', this.szRuleNode);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 高级 */
		cc.find('gaoji/cuopai', this.szRuleNode).getComponent(cc.Toggle).isChecked = this.szGameRule.cuopai;
		cc.find('gaoji/tuoguan', this.szRuleNode).getComponent(cc.Toggle).isChecked = this.szGameRule.canTrust;
		cc.find('gaoji/jinren', this.szRuleNode).getComponent(cc.Toggle).isChecked = this.szGameRule.canEnter;
		cc.find('gaoji/guanzhan', this.szRuleNode).getComponent(cc.Toggle).isChecked = this.szGameRule.canWatch;
		cc.find('gaoji/yuyin', this.szRuleNode).getComponent(cc.Toggle).isChecked = this.szGameRule.yuyin;
		cc.find('gaoji/fangzuobi', this.szRuleNode).getComponent(cc.Toggle).isChecked = this.szGameRule.fangzuobi;
	},

	setSGGameRule: function (gameRule) {
		this.sgGameRule = gameRule;
		/* 局数 */
		let content = cc.find('view/content', this.sgRuleNode);
		let toggle = cc.find('bureauNumber/ToggleContainer/toggle1', content);
		if (this.sgGameRule.bureau == 20) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle3', content);
		}
		else if (this.sgGameRule.bureau == 30) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle4', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 人数 */
		toggle = cc.find('renshu/ToggleContainer/toggle1', content);
		if (this.sgGameRule.maxPlayerCount == 8) {
			toggle = cc.find('renshu/ToggleContainer/toggle2', content);
		}
		else if (this.sgGameRule.maxPlayerCount == 10) {
			toggle = cc.find('renshu/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 翻倍 */
		toggle = cc.find('scales/ToggleContainer/toggle1', content);
		if (this.sgGameRule.scaleType == SGProto.scaleType.BIG) {
			toggle = cc.find('scales/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 玩法 */
		toggle = cc.find('sendCardType/ToggleContainer/toggle3', content);
		if (this.sgGameRule.sendCardType == SGProto.sendCardType.MING2AN1) {
			toggle = cc.find('sendCardType/ToggleContainer/toggle1', content);
		}
		else if (this.sgGameRule.sendCardType == SGProto.sendCardType.MING1AN2) {
			toggle = cc.find('sendCardType/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 模式 */
		toggle = cc.find('gameType/ToggleContainer/toggle1', content);
		if (this.sgGameRule.gameFrameType == SGProto.gameType.DACHIXIAOZHUANG) {
			toggle = cc.find('gameType/ToggleContainer/toggle2', content);
		}
		else if (this.sgGameRule.gameFrameType == SGProto.gameType.BAWANGZHUANG) {
			toggle = cc.find('gameType/ToggleContainer/toggle3', content);
		}
		else if (this.sgGameRule.gameFrameType == SGProto.gameType.LUNZHUANG) {
			toggle = cc.find('gameType/ToggleContainer/toggle4', content);
		}
		else if (this.sgGameRule.gameFrameType == SGProto.gameType.SANGONGZHUANG) {
			toggle = cc.find('gameType/ToggleContainer/toggle5', content);
		}
		else if (this.sgGameRule.gameFrameType == SGProto.gameType.PAIDAZHUANG) {
			toggle = cc.find('gameType/ToggleContainer/toggle6', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 下注分 */
		toggle = cc.find('scores/ToggleContainer/toggle1', content);
		if (this.sgGameRule.canPourScores[0] == 1 && this.sgGameRule.canPourScores[1] == 3) {
			toggle = cc.find('scores/ToggleContainer/toggle2', content);
		}
		else if (this.sgGameRule.canPourScores[0] == 1 && this.sgGameRule.canPourScores[1] == 5) {
			toggle = cc.find('scores/ToggleContainer/toggle3', content);
		}
		else if (this.sgGameRule.canPourScores[0] == 2 && this.sgGameRule.canPourScores[1] == 10) {
			toggle = cc.find('scores/ToggleContainer/toggle4', content);
		}
		else if (this.sgGameRule.canPourScores[0] == 5 && this.sgGameRule.canPourScores[1] == 20) {
			toggle = cc.find('scores/ToggleContainer/toggle5', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		this.maxPourScoreEdit.string = ""+this.sgGameRule.maxCanPourGold;
		/* 高级 */
		cc.find('gaoji/cuopai', content).getComponent(cc.Toggle).isChecked = this.sgGameRule.cuopai;
		cc.find('gaoji/tuoguan', content).getComponent(cc.Toggle).isChecked = this.sgGameRule.canTrust;
		cc.find('gaoji/jinren', content).getComponent(cc.Toggle).isChecked = this.sgGameRule.canEnter;
		cc.find('gaoji/guanzhan', content).getComponent(cc.Toggle).isChecked = this.sgGameRule.canWatch;
		cc.find('gaoji/yuyin', content).getComponent(cc.Toggle).isChecked = this.sgGameRule.yuyin;
	},

	setNNGameRule: function (gameRule) {
		this.nnGameRule = gameRule;
		/* 局数 */
		let content = cc.find('view/content', this.nnRuleNode);
		let toggle = cc.find('bureauNumber/ToggleContainer/toggle1', content);
		if (this.nnGameRule.bureau == 20) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle3', content);
		}
		else if (this.nnGameRule.bureau == 30) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle4', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 人数 */
		toggle = cc.find('renshu/ToggleContainer/toggle1', content);
		if (this.nnGameRule.maxPlayerCount == 8) {
			toggle = cc.find('renshu/ToggleContainer/toggle2', content);
		}
		else if (this.nnGameRule.maxPlayerCount == 10) {
			toggle = cc.find('renshu/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 推注 */
		toggle = cc.find('tuizhu/ToggleContainer/toggle1', content);
		if (this.nnGameRule.tuiScale.indexOf(20) != -1) {
			toggle = cc.find('tuizhu/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 模式 */
		toggle = cc.find('gameType/ToggleContainer/toggle1', content);
		if (this.nnGameRule.gameFrameType == PDKProto.gameType.MINGPAIQZ) {
			toggle = cc.find('gameType/ToggleContainer/toggle2', content);
		}
		else if (this.nnGameRule.gameFrameType == PDKProto.gameType.FANGZHU) {
			toggle = cc.find('gameType/ToggleContainer/toggle3', content);
		}
		else if (this.nnGameRule.gameFrameType == PDKProto.gameType.TONGBI) {
			toggle = cc.find('gameType/ToggleContainer/toggle4', content);
		}
		else if (this.nnGameRule.gameFrameType == PDKProto.gameType.ZHIYOUQZ) {
			toggle = cc.find('gameType/ToggleContainer/toggle5', content);
		}
		else if (this.nnGameRule.gameFrameType == PDKProto.gameType.LUNZHUANG) {
			toggle = cc.find('gameType/ToggleContainer/toggle6', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 玩法 */
		toggle = cc.find('sendCardType/ToggleContainer/toggle3', content);
		if (this.nnGameRule.sendCardType == PDKProto.sendCardType.MING3AN2) {
			toggle = cc.find('sendCardType/ToggleContainer/toggle1', content);
		}
		else if (this.nnGameRule.sendCardType == PDKProto.sendCardType.MING4AN1) {
			toggle = cc.find('sendCardType/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 翻倍 */
		toggle = cc.find('scales/ToggleContainer/toggle1', content);
		if (this.nnGameRule.scaleType == PDKProto.scaleType.BIG) {
			toggle = cc.find('scales/ToggleContainer/toggle2', content);
		}
		else if (this.nnGameRule.scaleType == PDKProto.scaleType.DIANZI) {
			toggle = cc.find('scales/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 特殊 */
		cc.find('other/rule/tonghuashun', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.TONGHUASHUN;
		cc.find('other/rule/yitiaolong', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.YITIAOLONG;
		cc.find('other/rule/zhadan', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.ZHADANNIU;
		cc.find('other/rule/wuxiaoniu', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.WUXIAONIU;
		cc.find('other/rule/huluniu', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.HULUNIU;
		cc.find('other/rule/wuhuaniu', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.WUHUANIU;
		cc.find('other/rule/tonghuaniu', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.TONGHUANIU;
		cc.find('other/rule/shunziniu', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cardsType.SHUNZINIU;
		cc.find('tuizhu/tuizhu', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.tuizhu;

		/* 高级 */
		cc.find('gaoji/cuopai', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.cuopai;
		cc.find('gaoji/jinren', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.canEnter;
		cc.find('gaoji/guanzhan', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.canWatch;
		cc.find('gaoji/yuyin', content).getComponent(cc.Toggle).isChecked = this.nnGameRule.yuyin;
		/* 托管 */
		toggle = cc.find('gaoji/ToggleContainer/toggle0', content);
		if (this.nnGameRule.canTrust != false) {
			if (this.nnGameRule.trustTm == 10) {
				toggle = cc.find('gaoji/ToggleContainer/toggle1', content);
			}
			else if (this.nnGameRule.trustTm == 15) {
				toggle = cc.find('gaoji/ToggleContainer/toggle2', content);
			}
			else if (this.nnGameRule.trustTm == 20) {
				toggle = cc.find('gaoji/ToggleContainer/toggle3', content);
			}
			else if (this.nnGameRule.trustTm == 30) {
				toggle = cc.find('gaoji/ToggleContainer/toggle4', content);
			}
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		if (this.nnGameRule.robBankLimit > 0) {
			this.nnRobBankEdit.string = ""+this.nnGameRule.robBankLimit;
		}
	},

	setDGNGameRule: function (gameRule) {
		this.dgnGameRule = gameRule;
		/* 局数 */
		let content = cc.find('view/content', this.dgnRuleNode);
		let toggle = cc.find('bureauNumber/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.bureau == 20) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle3', content);
		}
		else if (this.dgnGameRule.bureau == 30) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle4', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 人数 */
		toggle = cc.find('renshu/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.maxPlayerCount == 8) {
			toggle = cc.find('renshu/ToggleContainer/toggle2', content);
		}
		else if (this.dgnGameRule.maxPlayerCount == 10) {
			toggle = cc.find('renshu/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 首庄大小 */
		var scoreToToggle = { 200: "toggle1", 400: "toggle2", 500: "toggle3", 1000: "toggle4", 100: "toggle5", 50: "toggle6", 4000: "toggle7", 2000: "toggle8", };
		for (let key in scoreToToggle) {
			cc.find("shouzhuang/ToggleContainer/"+scoreToToggle[key], content).getComponent(cc.Toggle).isChecked = (key == this.dgnGameRule.shouzhuang);
		}

		/* 首局底注 */
		toggle = cc.find('shouju/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.firstBureauRate == 0.2) {
			toggle = cc.find('shouju/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 非首局底注 */
		toggle = cc.find('shoujuhou/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.bureauRate == 0.05) {
			toggle = cc.find('shoujuhou/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 连庄模式 */
		toggle = cc.find('lianzhuangmoshi/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.lianzhuangType == DGNProto.lianzhuangType.LUNZHUANG) {
			toggle = cc.find('lianzhuangmoshi/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 连庄次数 */
		toggle = cc.find('lianzhuangshu/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.lianzhuangCount == 2) {
			toggle = cc.find('lianzhuangshu/ToggleContainer/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;


		/* 翻倍 */
		toggle = cc.find('scales/ToggleContainer/toggle1', content);
		if (this.dgnGameRule.scaleType == DGNProto.scaleType.BIG) {
			toggle = cc.find('scales/ToggleContainer/toggle2', content);
		}
		else if (this.dgnGameRule.scaleType == DGNProto.scaleType.DIANZI) {
			toggle = cc.find('scales/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		/* 特殊 */
		cc.find('other/rule/tonghuashun', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.TONGHUASHUN;
		cc.find('other/rule/yitiaolong', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.YITIAOLONG;
		cc.find('other/rule/zhadan', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.ZHADANNIU;
		cc.find('other/rule/wuxiaoniu', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.WUXIAONIU;
		cc.find('other/rule/huluniu', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.HULUNIU;
		cc.find('other/rule/wuhuaniu', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.WUHUANIU;
		cc.find('other/rule/tonghuaniu', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.TONGHUANIU;
		cc.find('other/rule/shunziniu', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cardsType.SHUNZINIU;

		/* 高级 */
		cc.find('gaoji/cuopai', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.cuopai;
		cc.find('gaoji/jinren', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.canEnter;
		cc.find('gaoji/guanzhan', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.canWatch;
		cc.find('gaoji/yuyin', content).getComponent(cc.Toggle).isChecked = this.dgnGameRule.yuyin;
		/* 托管 */
		toggle = cc.find('gaoji/ToggleContainer/toggle0', content);
		if (this.dgnGameRule.canTrust != false) {
			if (this.dgnGameRule.trustTm == 10) {
				toggle = cc.find('gaoji/ToggleContainer/toggle1', content);
			}
			else if (this.dgnGameRule.trustTm == 15) {
				toggle = cc.find('gaoji/ToggleContainer/toggle2', content);
			}
			else if (this.dgnGameRule.trustTm == 20) {
				toggle = cc.find('gaoji/ToggleContainer/toggle3', content);
			}
			else if (this.dgnGameRule.trustTm == 30) {
				toggle = cc.find('gaoji/ToggleContainer/toggle4', content);
			}
		}
		toggle.getComponent(cc.Toggle).isChecked = true;

		if (this.dgnGameRule.xiazhuangfen > 0) {
			this.nnXiazhuangfenEdit.string = ""+this.dgnGameRule.xiazhuangfen;
		}
	},

	setZNMJGameRule: function (gameRule) {
		this.znmjGameRule = gameRule;
		/* 局数 */
		let content = this.znmjRuleNode;
		let toggle = cc.find('bureauNumber/ToggleContainer/toggle1', content);
		if (this.znmjGameRule.bureau == 16) {
			toggle = cc.find('bureauNumber/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 人数 */
		toggle = cc.find('renshu/ToggleContainer/toggle1', content);
		if (this.znmjGameRule.maxPlayerCount == 3) {
			toggle = cc.find('renshu/ToggleContainer/toggle2', content);
		}
		else if (this.znmjGameRule.maxPlayerCount == 4) {
			toggle = cc.find('renshu/ToggleContainer/toggle3', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 玩法 */
		toggle = cc.find('wanfa/ToggleContainer1/toggle1', content);
		if (this.znmjGameRule.gameFrameType == MJProto.gameType.HONGZHONG8) {
			toggle = cc.find('wanfa/ToggleContainer1/toggle2', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 扎马 */
		toggle = cc.find('zhama/ToggleContainer1/toggle1', content);
		if (this.znmjGameRule.ma == 4) {
			toggle = cc.find('zhama/ToggleContainer1/toggle2', content);
		}
		else if (this.znmjGameRule.ma == 6) {
			toggle = cc.find('zhama/ToggleContainer1/toggle3', content);
		}
		else if (this.znmjGameRule.ma == 8) {
			toggle = cc.find('zhama/ToggleContainer1/toggle4', content);
		} else if (this.znmjGameRule.ma == 1){
            toggle = cc.find('zhama/ToggleContainer1/toggle5', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 托管 */
		toggle = cc.find('tuoguan/ToggleContainer1/toggle1', content);
		if (this.znmjGameRule.trustTm == 30) {
			toggle = cc.find('tuoguan/ToggleContainer1/toggle2', content);
		}
		else if (this.znmjGameRule.trustTm == 60) {
			toggle = cc.find('tuoguan/ToggleContainer1/toggle3', content);
		}
		else if (this.znmjGameRule.trustTm == 120) {
			toggle = cc.find('tuoguan/ToggleContainer1/toggle4', content);
		}
		toggle.getComponent(cc.Toggle).isChecked = true;
		/* 高级 */
		if (this.znmjGameRule.qidui) {
			toggle = cc.find('gaoji/qidui', content).getComponent(cc.Toggle);
			toggle.isChecked = true;
		}
		if (this.znmjGameRule.chunniunai) {
			toggle = cc.find('gaoji/chunniunai', content).getComponent(cc.Toggle);
			toggle.isChecked = true;
		}
	},
});
