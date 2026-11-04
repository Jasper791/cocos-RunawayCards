cc.Class({
    extends: cc.Component,

    properties: {
        outCardNode: cc.Node,
        readyNode: cc.Node
    },

    onLoad () {},

    startReady: function () {
        this.outCardNode.active = false;
        this.readyNode.active = true;
    },
    
    startOutCard: function (isNewTurn, enablePass, bichu, hasPlayable) {
        this.outCardNode.active = true;
        this.readyNode.active = false;

        // ========== 按钮显示由"手牌能否压过当前牌面"决定 ==========
        // 新轮首出 (isNewTurn=true): 任何牌都能出 → 提示/不出/出牌 全部显示 (新轮必出, 无"不出")
        // 跟牌 (isNewTurn=false):
        //   hasPlayable=true  → 手牌有牌可压: 显示 提示/不出/出牌 完整按钮组
        //   hasPlayable=false → 手牌无牌可压: 只显示"不出"按钮, 提示/出牌一律隐藏
        //                       (即使开启必出规则, 物理上无牌可压也只能过, 由服务端强制 pass)
        // hasPlayable 为 undefined (旧调用未传) → 保持旧规则兜底
        if (isNewTurn) {
            this.outCardNode.getChildByName('buchu').active = false;
            this.outCardNode.getChildByName('tip').active = true;
            this.outCardNode.getChildByName('outCard').active = true;
        } else if (hasPlayable === false) {
            this.outCardNode.getChildByName('buchu').active = true;
            this.outCardNode.getChildByName('tip').active = false;
            this.outCardNode.getChildByName('outCard').active = false;
        } else {
            // 不出/过牌按钮: 非新轮, 且允许过 或 未开启必出规则 时显示
            this.outCardNode.getChildByName('buchu').active = enablePass || !bichu;
            // 提示按钮: 只要不是新轮必出都可以点"提示找牌/找最小可压"
            this.outCardNode.getChildByName('tip').active = true;
            // 出牌按钮: 有牌可压时显示
            this.outCardNode.getChildByName('outCard').active = true;
        }
    },

    clearWidget: function () {
        this.outCardNode.active = false;
        this.readyNode.active = false;
    },

    getClockNode: function () {
        if (this.outCardNode.active) return this.outCardNode.getChildByName('selfClockNode');
        if (this.readyNode.active) return this.readyNode.getChildByName('selfClockNode');
        return null;
    }
});
