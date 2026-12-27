(function (AD) {
  'use strict';

  const KEYWORDS = {
    block: { name: '护盾', color: '#38bdf8', desc: '优先抵消即将受到的伤害，通常在你的下回合开始时清零。' },
    strength: { name: '火力', color: '#f97316', desc: '使你的每次攻击伤害永久提高对应数值（持续至本场战斗结束）。' },
    vulnerable: { name: '易伤', color: '#f43f5e', desc: '受到的攻击伤害提高 50%（每回合结束减少 1 层）。' },
    weak: { name: '干扰', color: '#c084fc', desc: '造成的攻击伤害降低 25%（每回合结束减少 1 层）。' },
    burn: { name: '灼烧', color: '#fb923c', desc: '回合结束时受到等同于层数的等离子伤害，随后层数减半（向下取整）。' },
    mark: { name: '标记', color: '#e879f9', desc: '【幽影专属】目标每有 1 层猎杀标记，受到你所有攻击的每次命中额外 +1 伤害（不衰减）！' },
    thorns: { name: '反制', color: '#22d3ee', desc: '每次受到敌人直接攻击时，向攻击者反弹等同于层数的伤害。' },
    drone: { name: '僚机', color: '#34d399', desc: '每回合结束时自动向随机敌舰发射脉冲激光，造成等同于层数的伤害；可被指令额外齐射！' },
    exhaust: { name: '消耗', color: '#94a3b8', desc: '打出后移入消耗堆，本场战斗不再参与抽牌循环。' },
    combo: { name: '连击', color: '#facc15', desc: '本回合内已打出的卡牌数。单回合打出第 4 张牌立刻触发「星辰谐振」+1 能量！' },
    resonance: { name: '星辰谐振', color: '#fde047', desc: '单回合打出第 4 张牌时爆发的谐振脉冲：立刻回复 +1 能量（每回合限 1 次）。' },
    retain: { name: '保盾', color: '#60a5fa', desc: '下回合开始时最多保留对应数值的未消耗护盾。' },
    doubleTap: { name: '同步', color: '#e879f9', desc: '本回合打出的下一张攻击牌将连续施放两次。' }
  };

  const DIFFICULTIES = [
    {
      id: 0, name: '标准航道', short: '标准', tag: '⭐', color: '#38bdf8',
      hpMult: 1.0, dmgMult: 1.0, scoreMult: 1.0, eliteBonus: 0, startCreditsMod: 0,
      restHealPct: 0.30, bossHealPct: 0.25,
      desc: '5 舰独立职业卡池 + 调优后的硬核标准肉鸽难度'
    },
    {
      id: 1, name: '高危星渊', short: '高危', tag: '⭐⭐', color: '#fb923c',
      hpMult: 1.22, dmgMult: 1.16, scoreMult: 1.25, eliteBonus: 1, startCreditsMod: -10,
      restHealPct: 0.25, bossHealPct: 0.18,
      desc: '敌舰生命 +22%、攻击 +16%，精英与首领起手护甲，评分 ×1.25！'
    },
    {
      id: 2, name: '梦魇深渊', short: '梦魇', tag: '☠☠☠', color: '#f43f5e',
      hpMult: 1.40, dmgMult: 1.28, scoreMult: 1.55, eliteBonus: 2, startCreditsMod: -15,
      restHealPct: 0.20, bossHealPct: 0.12,
      desc: '敌舰生命 +40%、攻击 +28%，精英首领开局狂暴护甲，冲榜评分 ×1.55！'
    }
  ];

  const ACTS = {
    1: { id: 1, name: '第一星域 · 边境星带', shortName: '一星域', layers: 10, color: '#38bdf8', accent: '#818cf8', bossName: '虚空利维坦', desc: '联邦边境深空防线，击破虚空利维坦即可启动星门跃迁。' },
    2: { id: 2, name: '第二星域 · 炽熔星云', shortName: '二星域', layers: 10, color: '#fb923c', accent: '#f43f5e', bossName: '恒星吞噬者', desc: '灼热等离子星云核心，炽焰战舰群与恒星吞噬者盘踞于此。' },
    3: { id: 3, name: '第三星域 · 熵灭深渊', shortName: '三星域', layers: 10, color: '#c084fc', accent: '#facc15', bossName: '星门守望者', desc: '引力与时间畸变的深渊宙域，击败星门守望者叩开终极之门！' },
    4: { id: 4, name: '终极星域 · 万星之渊', shortName: '终极战', layers: 3,  color: '#f43f5e', accent: '#facc15', bossName: '创世欧米茄', desc: '最终整备空间站 → 终极黑市补强 → 迎战双阶段终极 Boss 创世欧米茄！' }
  };

  const STATUS_META = {
    strength: { name: '火力', icon: '⚡', color: '#f97316', desc: '每次攻击伤害 +{v}' },
    vulnerable: { name: '易伤', icon: '◎', color: '#f43f5e', desc: '受到的攻击伤害 +50%（剩余 {v} 回合）' },
    weak: { name: '干扰', icon: '▽', color: '#c084fc', desc: '造成的攻击伤害 -25%（剩余 {v} 回合）' },
    burn: { name: '灼烧', icon: '🔥', color: '#fb923c', desc: '回合末受到 {v} 点等离子伤害并衰减' },
    mark: { name: '标记', icon: '🎯', color: '#e879f9', desc: '每次受攻击额外受到 +{v} 点伤害（不衰减）' },
    thorns: { name: '反制', icon: '◈', color: '#22d3ee', desc: '受击时向攻击者反弹 {v} 点伤害' },
    drone: { name: '僚机', icon: '✦', color: '#34d399', desc: '回合末对随机敌舰造成 {v} 点伤害（可齐射触发）' },
    shieldDamage: { name: '反冲阵', icon: '❖', color: '#38bdf8', desc: '每次获得护盾对随机敌舰造成 {v} 点伤害' },
    nextAtkBonus: { name: '充能', icon: '▲', color: '#fde047', desc: '本回合下张攻击牌伤害 +{v}' },
    doubleAtk: { name: '同步', icon: '∞', color: '#e879f9', desc: '下 {v} 张攻击牌连续施放两次' },
    retainShield: { name: '保盾', icon: '⬡', color: '#60a5fa', desc: '回合末最多保留 {v} 点护盾' },
    resonanceCore: { name: '星核', icon: '✺', color: '#facc15', desc: '触发星辰谐振时额外抽 {v} 牌并 +1 能量' },
    nextEnergy: { name: '蓄能', icon: '⚡+', color: '#38bdf8', desc: '下回合开始额外获得 +{v} 点能量' },
    burnAura: { name: '聚变炉', icon: '☀', color: '#fb923c', desc: '每回合结束对全体敌舰施加 {v} 层灼烧' },
    attackLaser: { name: '激光阵', icon: '✧', color: '#f43f5e', desc: '每次打出攻击牌额外对随机敌舰造成 {v} 点伤害' },
    fortressAura: { name: '要塞', icon: '⬡', color: '#2dd4bf', desc: '每回合开始获得 +{v} 护盾与 +1 反制' },
    shadowClone: { name: '影分身', icon: '◈', color: '#e879f9', desc: '每回合开始对随机敌舰施加 +{v} 层标记' },
    markAmp: { name: '死神协议', icon: '☠', color: '#f43f5e', desc: '每次施加标记额外 +{v} 层，斩杀回 +1 能量' },
    mothership: { name: '母舰阵', icon: '❖', color: '#34d399', desc: '每回合开始部署 +{v} 僚机并获得 +5 护盾' }
  };

  // === TACTICAL MODULES (POTIONS) ===
  const POTIONS = {
    energy_cell: {
      id: 'energy_cell', name: '星能超频剂', rarity: 'common', color: '#facc15', icon: 'bolt',
      combatOnly: true, target: 'self', vfx: 'buff', price: 46,
      desc: '战斗中使用：立刻回复 <b>+2</b> 点能量。',
      summary: '能量核心超频 · 立即回复 +2 能量'
    },
    aegis_capsule: {
      id: 'aegis_capsule', name: '紧急护盾芯', rarity: 'common', color: '#38bdf8', icon: 'shield',
      combatOnly: true, target: 'self', vfx: 'shield', price: 44,
      desc: '战斗中使用：立刻展开 <b>+15</b> 点高能护盾。',
      summary: '展开应急偏导穹顶 · 获得 +15 护盾'
    },
    thermo_grenade: {
      id: 'thermo_grenade', name: '热核破片弹', rarity: 'uncommon', color: '#fb923c', icon: 'bomb',
      combatOnly: true, target: 'all', vfx: 'orbital', price: 56,
      desc: '战斗中使用：对全体敌舰造成 <b>14</b> 点伤害并施加 <b>4</b> 层灼烧。',
      summary: '投射热核破片 · 全体 14 伤 + 4 灼烧'
    },
    nano_medkit: {
      id: 'nano_medkit', name: '纳米急救液', rarity: 'uncommon', color: '#34d399', icon: 'med',
      combatOnly: false, target: 'self', vfx: 'heal', price: 62,
      desc: '随时可用：立即修复 <b>+18</b> 点舰体生命值。',
      summary: '注入纳米修复集群 · 恢复 +18 生命'
    },
    quantum_disk: {
      id: 'quantum_disk', name: '量子数据盘', rarity: 'common', color: '#818cf8', icon: 'cards',
      combatOnly: true, target: 'self', vfx: 'buff', price: 48,
      desc: '战斗中使用：立刻从牌库抽取 <b>3</b> 张卡牌。',
      summary: '战术超维检索 · 立刻抽 3 张牌'
    },
    breach_emp: {
      id: 'breach_emp', name: '破甲干扰弹', rarity: 'common', color: '#c084fc', icon: 'emp',
      combatOnly: true, target: 'all', vfx: 'emp', price: 50,
      desc: '战斗中使用：对全体敌舰施加 <b>3</b> 层易伤与 <b>2</b> 层干扰。',
      summary: '广域电子压制 · 全体 +3 易伤 +2 干扰'
    },
    antimatter_serum: {
      id: 'antimatter_serum', name: '反物质增幅剂', rarity: 'rare', color: '#f43f5e', icon: 'flame',
      combatOnly: true, target: 'self', vfx: 'buff', price: 72,
      desc: '战斗中使用：本场战斗永久获得 <b>+3</b> 点火力。',
      summary: '武器阵列超载 · 永久获得 +3 火力'
    },
    twin_resonator: {
      id: 'twin_resonator', name: '双星共振芯', rarity: 'rare', color: '#e879f9', icon: 'sync',
      combatOnly: true, target: 'self', vfx: 'buff', price: 70,
      desc: '战斗中使用：本回合你打出的下一张攻击牌连续施放 <b>两次</b>。',
      summary: '双频火控同步 · 下张攻击牌施放两次'
    }
  };

  // === 5 DISTINCT PLAYER WARSHIPS (UNIQUE STATS, ACTIVE SKILLS, STARTER DECKS & EXCLUSIVE POOLS!) ===
  const CLASS_META = {
    aegis:   { id: 'aegis',   name: '天枢专属', short: '天枢', color: '#38bdf8' },
    helios:  { id: 'helios',  name: '炎阳专属', short: '炎阳', color: '#fb923c' },
    bastion: { id: 'bastion', name: '壁垒专属', short: '壁垒', color: '#2dd4bf' },
    spectre: { id: 'spectre', name: '幽影专属', short: '幽影', color: '#e879f9' },
    nexus:   { id: 'nexus',   name: '灵能专属', short: '灵能', color: '#34d399' },
    neutral: { id: 'neutral', name: '星际中立', short: '中立', color: '#cbd5e1' }
  };

  const ULT_KILL_REQ = 10;

  const SHIPS = [
    {
      id: 'aegis',
      name: '天枢级 · 拦截舰',
      code: 'AEGIS-IX',
      role: '连击谐振',
      hp: 76,
      energy: 3,
      draw: 5,
      credits: 60,
      relicId: 'star_core',
      starterPotion: 'quantum_disk',
      color: '#38bdf8',
      accent: '#818cf8',
      ratings: { atk: 76, def: 70, tempo: 96 },
      activeSkill: {
        id: 'aegis_overdrive', name: '曲速超频', killCost: 10, icon: '⚡', color: '#38bdf8',
        desc: '回复 +2 能量、抽 3 张牌、直接引爆「星辰谐振」，并对全体造成 18 点光束打击！'
      },
      desc: '高频连击拦截舰，拥有专属 0 费过牌与「星辰谐振」连携卡池，擅长单回合倾泻弹幕！',
      deck: [
        'aegis_pulse', 'aegis_pulse', 'aegis_pulse', 'aegis_pulse',
        'aegis_evade', 'aegis_evade', 'aegis_evade', 'aegis_evade',
        'quantum_slash', 'warp_shift'
      ]
    },
    {
      id: 'helios',
      name: '炎阳级 · 强袭舰',
      code: 'HELIOS-V',
      role: '灼烧狂暴',
      hp: 72,
      energy: 3,
      draw: 5,
      credits: 55,
      relicId: 'thermal_reactor',
      starterPotion: 'thermo_grenade',
      color: '#fb923c',
      accent: '#f43f5e',
      ratings: { atk: 98, def: 52, tempo: 74 },
      activeSkill: {
        id: 'helios_flare', name: '日冕天灾', killCost: 10, icon: '🔥', color: '#fb923c',
        desc: '对全体造成 22 伤并施加 8 层灼烧，随后全额引爆全体灼烧伤害（不减层）！'
      },
      desc: '高风险高爆发热核战舰，专属卡池聚焦灼烧叠加、卖血过载与热核链式爆燃，脆皮但火力恐怖！',
      deck: [
        'helios_flare', 'helios_flare', 'helios_flare', 'helios_flare',
        'helios_vent', 'helios_vent', 'helios_vent',
        'plasma_bolt', 'plasma_bolt', 'ion_storm'
      ]
    },
    {
      id: 'bastion',
      name: '壁垒级 · 巡洋舰',
      code: 'BASTION-II',
      role: '重盾反击',
      hp: 94,
      energy: 3,
      draw: 5,
      credits: 50,
      relicId: 'cryo_barrier',
      starterPotion: 'aegis_capsule',
      color: '#2dd4bf',
      accent: '#38bdf8',
      ratings: { atk: 64, def: 99, tempo: 62 },
      activeSkill: {
        id: 'bastion_fortress', name: '终极要塞', killCost: 10, icon: '🛡', color: '#2dd4bf',
        desc: '展开 +32 护盾、+8 反制、保盾上限 +15，并对全体造成当前护盾 50% 的震荡伤害！'
      },
      desc: '94 耐久铁壁堡垒，专属保盾、反制荆棘与护盾转伤害卡池，可将厚重护盾化作全屏重炮！',
      deck: [
        'bastion_ram', 'bastion_ram', 'bastion_ram',
        'bastion_plate', 'bastion_plate', 'bastion_plate', 'bastion_plate',
        'kinetic_slam', 'counter_matrix', 'vector_veil'
      ]
    },
    {
      id: 'spectre',
      name: '幽影级 · 隐匿刺客舰',
      code: 'SPECTRE-X',
      role: '标记处决',
      hp: 68,
      energy: 3,
      draw: 6,
      credits: 75,
      relicId: 'shadow_cloak',
      starterPotion: 'breach_emp',
      color: '#e879f9',
      accent: '#f43f5e',
      ratings: { atk: 92, def: 48, tempo: 99 },
      activeSkill: {
        id: 'spectre_execute', name: '死神降临', killCost: 10, icon: '🎯', color: '#e879f9',
        desc: '全体施加 8 层标记与 2 层易伤，发动 12×2 全屏暗影瞬斩，本回合下击 +12 伤！'
      },
      desc: '每回合抽 6 牌的超机动玻璃刺客！专属「猎杀标记」让多段连击伤害暴涨，半血处决收割回能！',
      deck: [
        'spectre_dart', 'spectre_dart', 'spectre_dart', 'spectre_dart',
        'spectre_cloak', 'spectre_cloak', 'spectre_cloak',
        'shadow_mark', 'shadow_mark', 'phantom_cut'
      ]
    },
    {
      id: 'nexus',
      name: '灵能级 · 星枢母舰',
      code: 'NEXUS-Ω',
      role: '僚机奇点',
      hp: 82,
      energy: 4,
      draw: 4,
      credits: 60,
      relicId: 'hive_core',
      starterPotion: 'energy_cell',
      color: '#34d399',
      accent: '#facc15',
      ratings: { atk: 84, def: 82, tempo: 86 },
      activeSkill: {
        id: 'nexus_swarm', name: '星枢终焉', killCost: 10, icon: '✦', color: '#34d399',
        desc: '部署 +6 层自律僚机、回复 +2 能量，并指令全部僚机立刻连续发动 2 次毁灭齐射！'
      },
      desc: '唯一开局 4 能量大舰（每回合抽 4 牌），操控自律僚机集群、时间静止与奇点重炮碾压星域！',
      deck: [
        'nexus_ray', 'nexus_ray', 'nexus_ray',
        'nexus_field', 'nexus_field', 'nexus_field',
        'deploy_wingman', 'deploy_wingman', 'psi_channel', 'command_volley'
      ]
    }
  ];

  const RELICS = {
    // 5 Unique Starter Relics
    star_core: {
      id: 'star_core', name: '星核电池', rarity: 'starter', icon: 'core', color: '#38bdf8',
      desc: '【天枢专属】每场战斗开始获得 5 护盾，第 1 回合额外抽 1 张牌。'
    },
    thermal_reactor: {
      id: 'thermal_reactor', name: '炽热反应堆', rarity: 'starter', icon: 'flame', color: '#fb923c',
      desc: '【炎阳专属】战斗开始对全体敌舰施加 3 层「灼烧」，每击毁 1 敌舰回复 3 生命。'
    },
    cryo_barrier: {
      id: 'cryo_barrier', name: '绝对零度盾', rarity: 'starter', icon: 'hex', color: '#2dd4bf',
      desc: '【壁垒专属】回合结束时，保留最多 10 点未被击破的护盾到下回合。'
    },
    shadow_cloak: {
      id: 'shadow_cloak', name: '暗影光学斗篷', rarity: 'starter', icon: 'eye', color: '#e879f9',
      desc: '【幽影专属】第 1 回合获得 6 护盾，且战斗开始对全体敌舰施加 3 层「标记」。'
    },
    hive_core: {
      id: 'hive_core', name: '蜂巢指挥核心', rarity: 'starter', icon: 'drone', color: '#34d399',
      desc: '【灵能专属】每场战斗开始自动部署 3 层「僚机」，回合末自动锁定敌舰扫射。'
    },
    // General Relics
    plasma_lens: {
      id: 'plasma_lens', name: '等离子透镜', rarity: 'common', icon: 'lens', color: '#f43f5e',
      desc: '每场战斗打出的第一张攻击牌伤害 +6。'
    },
    quantum_cap: {
      id: 'quantum_cap', name: '量子电容器', rarity: 'uncommon', icon: 'bolt', color: '#facc15',
      desc: '每回合打出的第 3 张牌返还 1 点能量（每回合限 1 次）。'
    },
    nano_bay: {
      id: 'nano_bay', name: '纳米修复舱', rarity: 'common', icon: 'med', color: '#34d399',
      desc: '每场战斗胜利后，自动修复 6 点舰体生命值。'
    },
    antimatter_fc: {
      id: 'antimatter_fc', name: '反物质火控', rarity: 'uncommon', icon: 'target', color: '#f97316',
      desc: '每场战斗开始时，获得 +2 点「火力」。'
    },
    warp_engine: {
      id: 'warp_engine', name: '跃迁引擎', rarity: 'rare', icon: 'warp', color: '#a855f7',
      desc: '每场战斗的第 1 回合额外获得 1 点能量。'
    },
    phase_prism: {
      id: 'phase_prism', name: '折跃棱镜', rarity: 'common', icon: 'prism', color: '#60a5fa',
      desc: '每当你打出能力牌或带有「消耗」的牌，获得 5 点护盾。'
    },
    dawn_sight: {
      id: 'dawn_sight', name: '破晓瞄具', rarity: 'uncommon', icon: 'eye', color: '#fb7185',
      desc: '对带有「易伤」的敌人造成的伤害额外提高 25%（总计 +75%）。'
    },
    bounty_scanner: {
      id: 'bounty_scanner', name: '星际赏金仪', rarity: 'common', icon: 'coin', color: '#eab308',
      desc: '战斗胜利获得的星币数量提升 35%。'
    },
    shadow_hull: {
      id: 'shadow_hull', name: '暗影反应甲', rarity: 'common', icon: 'spikes', color: '#c084fc',
      desc: '每受到一次生命值伤害，对攻击者施加 3 层「灼烧」。'
    },
    pulse_amp: {
      id: 'pulse_amp', name: '谐振放大器', rarity: 'rare', icon: 'nova', color: '#fde047',
      desc: '每次触发「星辰谐振」时，对全体敌人造成 9 点星能冲击伤害。'
    },
    emergency_aegis: {
      id: 'emergency_aegis', name: '应急穹顶', rarity: 'uncommon', icon: 'dome', color: '#22d3ee',
      desc: '每场战斗首次生命值降至 45% 以下时，立刻获得 16 点护盾。'
    },
    // 6 Legendary Boss Relics
    antimatter_reactor: {
      id: 'antimatter_reactor', name: '反物质反应炉', rarity: 'boss', icon: 'reactor', color: '#facc15',
      desc: '【大关核心】每回合最大能量上限永久 +1！'
    },
    hyper_astrolabe: {
      id: 'hyper_astrolabe', name: '超维战术星盘', rarity: 'boss', icon: 'astrolabe', color: '#38bdf8',
      desc: '【大关核心】每回合抽牌数永久 +1，且每场战斗开始获得 8 点护盾。'
    },
    void_siphon: {
      id: 'void_siphon', name: '星渊吞噬核心', rarity: 'boss', icon: 'crown', color: '#f43f5e',
      desc: '【大关核心】所有攻击伤害永久 +20%，且每击毁 1 艘敌舰恢复 5 点生命。'
    },
    perpetual_matrix: {
      id: 'perpetual_matrix', name: '永动机能矩阵', rarity: 'boss', icon: 'nova', color: '#fde047',
      desc: '【大关核心】「星辰谐振」仅需单回合 3 张牌即可触发（原 4 张），触发时额外抽 1 牌！'
    },
    stellar_forge: {
      id: 'stellar_forge', name: '恒星锻炉', rarity: 'boss', icon: 'flame', color: '#fb923c',
      desc: '【大关核心】每回合开始自动获得 +1 点火力与 +4 点护盾。'
    },
    quantum_duplicator: {
      id: 'quantum_duplicator', name: '量子复制仪', rarity: 'boss', icon: 'sync', color: '#e879f9',
      desc: '【大关核心】每场战斗前 2 个回合，打出的第一张攻击牌自动施放两次！'
    }
  };

  function calcCardDamage(baseDmg, state, targetEnemy, cardDef) {
    if (baseDmg == null) return 0;
    let dmg = (cardDef && cardDef.fromBlock && state && state.player) ? state.player.block : baseDmg;
    if (state && state.player) {
      dmg += (state.player.status.strength || 0);
      dmg += (state.player.status.nextAtkBonus || 0);
      if (state.firstAttackThisCombat && state.hasRelic && state.hasRelic('plasma_lens')) {
        dmg += 6;
      }
      if (cardDef && cardDef.comboBonus && state.cardsPlayedThisTurn >= (cardDef.comboReq || 2)) {
        dmg += cardDef.comboBonus;
      }
      if (cardDef && cardDef.scalePerCard) {
        dmg += state.cardsPlayedThisTurn * cardDef.scalePerCard;
      }
      if (cardDef && cardDef.shieldBreaker && targetEnemy && targetEnemy.block > 0) {
        dmg += cardDef.shieldBreaker;
      }
      if (cardDef && cardDef.bonusIfBurn && targetEnemy && (targetEnemy.status.burn || 0) > 0) {
        dmg += cardDef.bonusIfBurn;
      }
      if (cardDef && cardDef.burnBonusScale && targetEnemy && (targetEnemy.status.burn || 0) > 0) {
        dmg += Math.floor(targetEnemy.status.burn * cardDef.burnBonusScale);
      }
      if (targetEnemy && (targetEnemy.status.mark || 0) > 0) {
        dmg += targetEnemy.status.mark;
        if (cardDef && cardDef.markScale) {
          dmg += Math.floor(targetEnemy.status.mark * cardDef.markScale);
        }
      }
      if (cardDef && cardDef.executeDouble && targetEnemy && targetEnemy.hp <= Math.floor(targetEnemy.maxHp * 0.5)) {
        dmg *= 2;
      }
      if (cardDef && cardDef.resonanceDouble && state.resonanceTriggeredThisTurn) {
        dmg *= 2;
      }
      if (state.hasRelic && state.hasRelic('void_siphon')) {
        dmg = Math.round(dmg * 1.20);
      }
      if ((state.player.status.weak || 0) > 0) {
        dmg = Math.floor(dmg * 0.75);
      }
    }
    if (targetEnemy && (targetEnemy.status.vulnerable || 0) > 0) {
      const mult = (state && state.hasRelic && state.hasRelic('dawn_sight')) ? 1.75 : 1.5;
      dmg = Math.floor(dmg * mult);
    }
    return Math.max(0, dmg);
  }

  function numTag(val, base) {
    if (val > base) return `<span class="num-up">${val}</span>`;
    if (val < base) return `<span class="num-down">${val}</span>`;
    return `<span class="num-base">${val}</span>`;
  }

  function kw(key, label) {
    const k = KEYWORDS[key];
    const col = k ? k.color : '#7dd3fc';
    return `<span class="kw-inline" style="color:${col}">${label || (k ? k.name : key)}</span>`;
  }

  // =========================================================================
  // 83 CARDS ORGANIZED INTO 5 STRICTLY EXCLUSIVE SHIP CLASS POOLS + 6 NEUTRAL
  // =========================================================================
  const CARDS = {
    // --- LEGACY COMPATIBILITY (keeps pre-v7 saved runs working; never drops) ---
    pulse_shot: {
      id: 'pulse_shot', classId: 'legacy', name: '脉冲射击', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'laser', vfx: 'laser', keywords: [],
      castTag: '脉冲光束精准点射',
      base: { cost: 1, dmg: 6 }, upgraded: { dmg: 9 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害。`
    },
    deflect_shield: {
      id: 'deflect_shield', classId: 'legacy', name: '偏导护盾', type: 'skill', rarity: 'starter',
      target: 'self', art: 'shield', vfx: 'shield', keywords: ['block'],
      castTag: '展开六边形偏导力场',
      base: { cost: 1, block: 5 }, upgraded: { block: 8 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}。`
    },

    // =======================================================================
    // CLASS 1: 天枢级 · 拦截舰 (AEGIS) — Combo / Tempo / Star Resonance
    // =======================================================================
    aegis_pulse: {
      id: 'aegis_pulse', classId: 'aegis', name: '天枢脉冲', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'laser', vfx: 'star_pulse', keywords: ['combo'],
      castTag: '天枢轻型脉冲炮疾射',
      base: { cost: 1, dmg: 6, comboReq: 1, comboBonus: 2 },
      upgraded: { dmg: 8, comboBonus: 4 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害（${kw('combo')}≥1 额外 +${d.comboBonus}）。`
    },
    aegis_evade: {
      id: 'aegis_evade', classId: 'aegis', name: '矢量闪避', type: 'skill', rarity: 'starter',
      target: 'self', art: 'shield', vfx: 'shield', keywords: ['block', 'combo'],
      castTag: '侧向推进机动规避弹幕',
      base: { cost: 1, block: 5, comboReq: 2, comboBlock: 2 },
      upgraded: { block: 7, comboBlock: 3 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}（${kw('combo')}≥2 额外 +${d.comboBlock} 盾）。`
    },
    quantum_slash: {
      id: 'quantum_slash', classId: 'aegis', name: '量子斩击', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'slash', vfx: 'star_slash', keywords: ['vulnerable'],
      castTag: '高能光刃切裂敌舰护甲',
      base: { cost: 1, dmg: 7, vuln: 2 },
      upgraded: { dmg: 10, vuln: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害，施加 <b>${d.vuln}</b> 层${kw('vulnerable')}。`
    },
    warp_shift: {
      id: 'warp_shift', classId: 'aegis', name: '引擎跃迁', type: 'skill', rarity: 'starter',
      target: 'self', art: 'warp', vfx: 'warp', keywords: ['block'],
      castTag: '短距曲速机动并补充战术手牌',
      base: { cost: 0, block: 3, draw: 1 },
      upgraded: { block: 5, draw: 2 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },
    zero_shot: {
      id: 'zero_shot', classId: 'aegis', name: '零点快射', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'rapid', vfx: 'star_pulse', keywords: ['combo'],
      castTag: '零能耗高频速射压制',
      base: { cost: 0, dmg: 4, comboReq: 2, comboBonus: 4 },
      upgraded: { dmg: 6, comboBonus: 6 },
      desc: (d, s, t) => {
        const val = calcCardDamage(d.dmg, s, t, d);
        const active = s && s.cardsPlayedThisTurn >= d.comboReq;
        return `造成 ${numTag(val, d.dmg)} 点伤害。<br><span class="${active ? 'kw-active' : 'kw-dim'}">${kw('combo')}≥${d.comboReq}：额外 +${d.comboBonus} 伤害。</span>`;
      }
    },
    photon_flurry: {
      id: 'photon_flurry', classId: 'aegis', name: '光子连斩', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'flurry', vfx: 'star_slash', keywords: ['combo'],
      castTag: '多重交叉光刃连环劈斩',
      base: { cost: 1, dmg: 4, hits: 2, comboReq: 3, comboHits: 3 },
      upgraded: { dmg: 5, hits: 2, comboHits: 3 },
      desc: (d, s, t) => {
        const hits = (s && s.cardsPlayedThisTurn >= d.comboReq) ? d.comboHits : d.hits;
        const val = calcCardDamage(d.dmg, s, t, d);
        return `造成 ${numTag(val, d.dmg)} × <b>${hits}</b> 次伤害。<br><span class="${hits > d.hits ? 'kw-active' : 'kw-dim'}">${kw('combo')}≥${d.comboReq}：改为 ${d.comboHits} 连击。</span>`;
      }
    },
    warp_reload: {
      id: 'warp_reload', classId: 'aegis', name: '曲速装填', type: 'skill', rarity: 'common',
      target: 'self', art: 'reload', vfx: 'warp', keywords: [],
      castTag: '弹药仓快速装填并蓄能主炮',
      base: { cost: 1, draw: 2, nextAtkBonus: 4 },
      upgraded: { draw: 3, nextAtkBonus: 6 },
      desc: (d) => `抽 <b>${d.draw}</b> 张牌。本回合下张攻击牌伤害 <span class="num-up">+${d.nextAtkBonus}</span>。`
    },
    tactical_scan: {
      id: 'tactical_scan', classId: 'aegis', name: '预判扫描', type: 'skill', rarity: 'common',
      target: 'self', art: 'scan', vfx: 'shield', keywords: ['block'],
      castTag: '深空雷达预判弹道 · 稳防补牌',
      base: { cost: 1, block: 5, draw: 2 },
      upgraded: { block: 8, draw: 2 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },
    slipstream_cut: {
      id: 'slipstream_cut', classId: 'aegis', name: '滑流回能斩', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'slash', vfx: 'star_slash', keywords: ['combo'],
      castTag: '顺滑曲速切入 · 连击充能',
      base: { cost: 1, dmg: 6, draw: 1, comboReq: 3, comboEnergy: 1 },
      upgraded: { dmg: 9, draw: 1, comboReq: 2, comboEnergy: 1 },
      desc: (d, s, t) => {
        const active = s && s.cardsPlayedThisTurn >= d.comboReq;
        return `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤并抽 <b>1</b> 牌。<br><span class="${active ? 'kw-active' : 'kw-dim'}">${kw('combo')}≥${d.comboReq}：返还 +1 能量。</span>`;
      }
    },
    overclock_matrix: {
      id: 'overclock_matrix', classId: 'aegis', name: '超频矩阵', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'overclock', vfx: 'buff', keywords: ['exhaust'],
      castTag: '反应堆超频 · 涌入充沛星能',
      base: { cost: 1, energy: 2, draw: 1, exhaust: true },
      upgraded: { cost: 0, energy: 2, draw: 1, exhaust: true },
      desc: (d) => `获得 <span class="num-energy">+${d.energy}</span> 能量，抽 <b>${d.draw}</b> 张牌。${kw('exhaust')}。`
    },
    nova_salvo: {
      id: 'nova_salvo', classId: 'aegis', name: '终极齐射', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'salvo', vfx: 'star_salvo', keywords: ['combo'],
      castTag: '汇聚本回合连击势能 · 全舰齐射',
      base: { cost: 2, dmg: 7, scalePerCard: 4 },
      upgraded: { dmg: 10, scalePerCard: 5 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害（本回合每打过 1 牌 <b>+${d.scalePerCard}</b>）。`
    },
    phase_blink: {
      id: 'phase_blink', classId: 'aegis', name: '相位折跃', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'blink', vfx: 'warp', keywords: ['exhaust'],
      castTag: '零点相位折跃 · 抢占战术先机',
      base: { cost: 0, energy: 1, draw: 1, exhaust: true },
      upgraded: { energy: 1, draw: 2, exhaust: true },
      desc: (d) => `获得 <span class="num-energy">+${d.energy}</span> 能量，抽 <b>${d.draw}</b> 张牌。${kw('exhaust')}。`
    },
    infinite_barrage: {
      id: 'infinite_barrage', classId: 'aegis', name: '无限连射', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'barrage', vfx: 'star_pulse', keywords: ['block'],
      castTag: '高射速攻防一体机炮连射',
      base: { cost: 1, dmg: 4, hits: 3, onHitBlock: 2 },
      upgraded: { dmg: 6, hits: 3, onHitBlock: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 伤，每次命中获得 <span class="num-shield">${d.onHitBlock}</span> ${kw('block')}。`
    },
    photon_surge: {
      id: 'photon_surge', classId: 'aegis', name: '光子过载', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'photon', vfx: 'buff', keywords: ['exhaust'],
      castTag: '零能耗高能光子泵 · 爆发过牌回能',
      base: { cost: 0, draw: 2, energy: 1, exhaust: true },
      upgraded: { cost: 0, draw: 3, energy: 1, exhaust: true },
      desc: (d) => `抽 <b>${d.draw}</b> 张牌，获得 <span class="num-energy">+${d.energy}</span> 能量。${kw('exhaust')}。`
    },
    twin_sync: {
      id: 'twin_sync', classId: 'aegis', name: '双星同步', type: 'skill', rarity: 'rare',
      target: 'self', art: 'sync', vfx: 'buff', keywords: ['doubleTap'],
      castTag: '双联武器火控量子同步锁定',
      base: { cost: 1, doubleAtk: 1 },
      upgraded: { cost: 0, doubleAtk: 1 },
      desc: (d) => `本回合下 <b>${d.doubleAtk}</b> 张攻击牌触发${kw('doubleTap')}，连续施放 <b>两次</b>。`
    },
    star_resonance: {
      id: 'star_resonance', classId: 'aegis', name: '星核共鸣', type: 'power', rarity: 'rare',
      target: 'self', art: 'resonance', vfx: 'power', keywords: ['resonance'],
      castTag: '激活永久核心协议 · 星辰共鸣',
      base: { cost: 1, resonanceCore: 1 },
      upgraded: { cost: 1, resonanceCore: 2 },
      desc: (d) => `能力：触发${kw('resonance')}时额外抽 <b>${d.resonanceCore}</b> 牌并 <span class="num-energy">+1</span> 能量。`
    },
    orbital_laser_grid: {
      id: 'orbital_laser_grid', classId: 'aegis', name: '轨道激光阵', type: 'power', rarity: 'rare',
      target: 'self', art: 'lasergrid', vfx: 'power', keywords: [],
      castTag: '联动天基激光卫星 · 攻击即触发追击！',
      base: { cost: 2, attackLaser: 4 },
      upgraded: { cost: 1, attackLaser: 5 },
      desc: (d) => `能力：每当你打出 1 张攻击牌，额外对随机敌舰造成 <b>${d.attackLaser}</b> 点激光伤害。`
    },

    // =======================================================================
    // CLASS 2: 炎阳级 · 强袭舰 (HELIOS) — Burn / Self-Damage Fury / Thermo Nukes
    // =======================================================================
    helios_flare: {
      id: 'helios_flare', classId: 'helios', name: '热核点射', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'plasma', vfx: 'solar_fire', keywords: ['burn'],
      castTag: '高温热核弹头点燃船体',
      base: { cost: 1, dmg: 6, burn: 1 },
      upgraded: { dmg: 8, burn: 2 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害，施加 <b>${d.burn}</b> 层${kw('burn')}。`
    },
    helios_vent: {
      id: 'helios_vent', classId: 'helios', name: '散热护幕', type: 'skill', rarity: 'starter',
      target: 'self', art: 'shield', vfx: 'shield', keywords: ['block', 'burn'],
      castTag: '将反应堆余热转为偏导幕墙',
      base: { cost: 1, block: 5, blockIfEnemyBurn: 2 },
      upgraded: { block: 7, blockIfEnemyBurn: 3 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}（若有敌舰带${kw('burn')}额外 +${d.blockIfEnemyBurn} 盾）。`
    },
    plasma_bolt: {
      id: 'plasma_bolt', classId: 'helios', name: '等离子弹', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'plasma', vfx: 'solar_fire', keywords: ['burn'],
      castTag: '抛射炽热等离子火球引燃船体',
      base: { cost: 1, dmg: 5, burn: 4 },
      upgraded: { dmg: 7, burn: 6 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害，施加 <b>${d.burn}</b> 层${kw('burn')}。`
    },
    ion_storm: {
      id: 'ion_storm', classId: 'helios', name: '炽焰横扫', type: 'attack', rarity: 'common',
      target: 'all', art: 'storm', vfx: 'solar_sweep', keywords: ['burn'],
      castTag: '炙热电浆弧光横扫敌阵',
      base: { cost: 1, dmg: 7, burn: 2 },
      upgraded: { dmg: 10, burn: 3 },
      desc: (d, s) => `对全体敌舰造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤并施加 <b>${d.burn}</b> 层${kw('burn')}。`
    },
    ember_lance: {
      id: 'ember_lance', classId: 'helios', name: '余烬火矛', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'lance', vfx: 'solar_fire', keywords: ['burn'],
      castTag: '锁定灼烧弱点贯入炙热光矛',
      base: { cost: 1, dmg: 7, bonusIfBurn: 5, burn: 2 },
      upgraded: { dmg: 9, bonusIfBurn: 8, burn: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤与 <b>${d.burn}</b> ${kw('burn')}（目标已带灼烧额外 <b>+${d.bonusIfBurn}</b> 伤）。`
    },
    heat_shield: {
      id: 'heat_shield', classId: 'helios', name: '热能障壁', type: 'skill', rarity: 'common',
      target: 'self', art: 'furnace', vfx: 'shield', keywords: ['block', 'burn'],
      castTag: '释放高温辐射护幕灼烤来敌',
      base: { cost: 1, block: 6, allBurn: 3 },
      upgraded: { block: 9, allBurn: 4 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，对全体敌舰施加 <b>${d.allBurn}</b> 层${kw('burn')}。`
    },
    molten_shell: {
      id: 'molten_shell', classId: 'helios', name: '熔核过载弹', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'magma', vfx: 'solar_detonate', keywords: ['burn'],
      castTag: '超压发射熔核重弹 · 伤敌自灼',
      base: { cost: 1, dmg: 12, burn: 3, selfDmg: 3 },
      upgraded: { dmg: 16, burn: 4, selfDmg: 3 },
      desc: (d, s, t) => `自损 <span class="num-down">${d.selfDmg}</span> 生命，造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤并施加 <b>${d.burn}</b> ${kw('burn')}。`
    },
    firepower_surge: {
      id: 'firepower_surge', classId: 'helios', name: '火力过载', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'surge', vfx: 'power', keywords: ['strength'],
      castTag: '永久解除火控输出上限',
      base: { cost: 1, strength: 2 },
      upgraded: { strength: 3 },
      desc: (d) => `能力：本场战斗永久获得 <b>+${d.strength}</b> 点${kw('strength')}。`
    },
    orbital_strike: {
      id: 'orbital_strike', classId: 'helios', name: '轨道轰炸', type: 'attack', rarity: 'uncommon',
      target: 'all', art: 'orbital', vfx: 'solar_sweep', keywords: ['burn'],
      castTag: '锁定天基坐标 · 轨道光柱天降洗地！',
      base: { cost: 2, dmg: 10, burn: 4 },
      upgraded: { dmg: 14, burn: 6 },
      desc: (d, s) => `对全体敌舰造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤并施加 <b>${d.burn}</b> 层${kw('burn')}。`
    },
    solar_corona: {
      id: 'solar_corona', classId: 'helios', name: '日冕狂暴', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'corona', vfx: 'buff', keywords: ['strength', 'exhaust'],
      castTag: '献祭舰体护甲换取狂暴热核能源！',
      base: { cost: 0, selfDmg: 4, energy: 2, strength: 2, exhaust: true },
      upgraded: { cost: 0, selfDmg: 4, energy: 2, strength: 3, draw: 1, exhaust: true },
      desc: (d) => `自损 <span class="num-down">${d.selfDmg}</span> 生命，获得 <span class="num-energy">+${d.energy}</span> 能量与 <b>+${d.strength}</b> ${kw('strength')}${d.draw ? '并抽 1 牌' : ''}。${kw('exhaust')}。`
    },
    magma_cascade: {
      id: 'magma_cascade', classId: 'helios', name: '熔岩倾泻', type: 'attack', rarity: 'uncommon',
      target: 'all', art: 'magma', vfx: 'solar_sweep', keywords: ['burn'],
      castTag: '引燃全屏灼烧热浪吞噬舰队',
      base: { cost: 2, dmg: 8, burnBonusScale: 1 },
      upgraded: { dmg: 11, burnBonusScale: 1.5 },
      desc: (d, s) => `对全体造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤，目标每有 1 层${kw('burn')}额外 <b>+${d.burnBonusScale}</b> 伤！`
    },
    thermo_detonate: {
      id: 'thermo_detonate', classId: 'helios', name: '热核爆燃', type: 'skill', rarity: 'rare',
      target: 'enemy', art: 'detonate', vfx: 'solar_detonate', keywords: ['burn'],
      castTag: '引爆目标体内热核链式反应！',
      base: { cost: 2, doubleBurn: true, triggerBurn: true },
      upgraded: { cost: 1, doubleBurn: true, triggerBurn: true },
      desc: () => `使目标的${kw('burn')}层数 <b>翻倍</b>，并立即引爆一次全额灼烧伤害！`
    },
    fusion_beam: {
      id: 'fusion_beam', classId: 'helios', name: '聚变主炮', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'beam', vfx: 'solar_beam', keywords: ['vulnerable'],
      castTag: '恒星聚变主炮满载蓄能 · 贯星轰击！',
      base: { cost: 3, dmg: 26, vuln: 2 },
      upgraded: { dmg: 35, vuln: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点毁灭伤害，施加 <b>${d.vuln}</b> 层${kw('vulnerable')}。`
    },
    fusion_furnace: {
      id: 'fusion_furnace', classId: 'helios', name: '热核聚变炉', type: 'power', rarity: 'rare',
      target: 'self', art: 'furnace', vfx: 'power', keywords: ['burn'],
      castTag: '展开全舰辐射聚变炉 · 持续焚烧敌阵',
      base: { cost: 2, burnAura: 4 },
      upgraded: { cost: 2, burnAura: 6 },
      desc: (d) => `能力：每回合结束时对全体敌舰施加 <b>${d.burnAura}</b> 层${kw('burn')}。`
    },
    supernova_burst: {
      id: 'supernova_burst', classId: 'helios', name: '超新星爆发', type: 'attack', rarity: 'rare',
      target: 'all', art: 'supernova', vfx: 'solar_sweep', keywords: ['burn', 'resonance'],
      castTag: '引爆恒星内核 · 谐振状态下伤害翻倍！',
      base: { cost: 2, dmg: 15, burn: 5, resonanceDouble: true },
      upgraded: { dmg: 21, burn: 7, resonanceDouble: true },
      desc: (d, s) => {
        const active = s && s.resonanceTriggeredThisTurn;
        return `全体 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤与 <b>${d.burn}</b> ${kw('burn')}。<br><span class="${active ? 'kw-active' : 'kw-dim'}">已触发${kw('resonance')}：伤害翻倍！</span>`;
      }
    },

    // =======================================================================
    // CLASS 3: 壁垒级 · 巡洋舰 (BASTION) — Fortress Block / Thorns / Shield Nukes
    // =======================================================================
    bastion_ram: {
      id: 'bastion_ram', classId: 'bastion', name: '重甲撞击', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'slam', vfx: 'shield_ram', keywords: ['block'],
      castTag: '重装甲船首稳健撞击并提盾',
      base: { cost: 1, dmg: 5, block: 3 },
      upgraded: { dmg: 7, block: 5 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，获得 <span class="num-shield">${d.block}</span> ${kw('block')}。`
    },
    bastion_plate: {
      id: 'bastion_plate', classId: 'bastion', name: '复合装甲', type: 'skill', rarity: 'starter',
      target: 'self', art: 'shield', vfx: 'shield', keywords: ['block'],
      castTag: '展开多层复合晶壁装甲',
      base: { cost: 1, block: 6 },
      upgraded: { block: 9 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}。`
    },
    aegis_dome: {
      id: 'aegis_dome', classId: 'bastion', name: '穹顶力场', type: 'skill', rarity: 'common',
      target: 'self', art: 'dome', vfx: 'fortress_dome', keywords: ['block'],
      castTag: '展开重型多维防御穹顶',
      base: { cost: 2, block: 14 },
      upgraded: { block: 19 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}。`
    },
    kinetic_slam: {
      id: 'kinetic_slam', classId: 'bastion', name: '动能反冲', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'slam', vfx: 'shield_ram', keywords: ['block'],
      castTag: '将护盾势能倾泻为毁灭冲击波',
      base: { cost: 1, dmg: 0, fromBlock: true },
      upgraded: { cost: 0, dmg: 0, fromBlock: true },
      desc: (d, s, t) => `造成等同于当前${kw('block')}值的伤害（当前 ${numTag(calcCardDamage(0, s, t, d), 0)} 点）。`
    },
    counter_matrix: {
      id: 'counter_matrix', classId: 'bastion', name: '反制矩阵', type: 'skill', rarity: 'common',
      target: 'self', art: 'thorns', vfx: 'fortress_dome', keywords: ['block', 'thorns'],
      castTag: '部署荆棘反射装甲阵列',
      base: { cost: 1, block: 6, thorns: 3 },
      upgraded: { block: 9, thorns: 5 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，获得 <b>${d.thorns}</b> 层${kw('thorns')}。`
    },
    vector_veil: {
      id: 'vector_veil', classId: 'bastion', name: '矢量护幕', type: 'skill', rarity: 'common',
      target: 'enemy', art: 'veil', vfx: 'emp', keywords: ['block', 'weak'],
      castTag: '展开干扰护幕并压制目标火力',
      base: { cost: 1, block: 7, weak: 2 },
      upgraded: { block: 10, weak: 3 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，对目标施加 <b>${d.weak}</b> 层${kw('weak')}。`
    },
    shield_lance: {
      id: 'shield_lance', classId: 'bastion', name: '破盾光矛', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'lance', vfx: 'lance', keywords: [],
      castTag: '高穿甲光矛直刺敌舰力场弱点',
      base: { cost: 1, dmg: 8, shieldBreaker: 9 },
      upgraded: { dmg: 11, shieldBreaker: 13 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤害。若目标有护盾，额外 <b>+${d.shieldBreaker}</b> 伤。`
    },
    bulwark_bash: {
      id: 'bulwark_bash', classId: 'bastion', name: '盾锤震击', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'citadel', vfx: 'shield_ram', keywords: ['block', 'weak'],
      castTag: '以重型偏导盾正面碾压敌舰',
      base: { cost: 1, block: 6, dmg: 6, weak: 1 },
      upgraded: { block: 9, dmg: 8, weak: 2 },
      desc: (d, s, t) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤与 <b>${d.weak}</b> ${kw('weak')}。`
    },
    reactive_armor: {
      id: 'reactive_armor', classId: 'bastion', name: '反射护甲', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'armor', vfx: 'power', keywords: ['block'],
      castTag: '装配永久协议 · 护盾反冲炮台',
      base: { cost: 1, shieldDamage: 4 },
      upgraded: { shieldDamage: 6 },
      desc: (d) => `能力：每次获得${kw('block')}时，对随机敌舰发射反冲光束造成 <b>${d.shieldDamage}</b> 伤。`
    },
    quantum_stabilize: {
      id: 'quantum_stabilize', classId: 'bastion', name: '量子稳压', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'stabilize', vfx: 'fortress_dome', keywords: ['block', 'retain'],
      castTag: '锁定力场稳压器 · 跨回合保盾',
      base: { cost: 1, block: 8, retainShield: 14 },
      upgraded: { block: 11, retainShield: 22 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，本场战斗每回合${kw('retain')}至多 <b>${d.retainShield}</b> 点。`
    },
    emp_pulse: {
      id: 'emp_pulse', classId: 'bastion', name: '电磁震荡', type: 'attack', rarity: 'uncommon',
      target: 'all', art: 'emp', vfx: 'shield_wave', keywords: ['block', 'weak'],
      castTag: '引爆广域 EMP 冲击波瘫痪敌阵',
      base: { cost: 2, block: 9, dmg: 7, weak: 2 },
      upgraded: { block: 12, dmg: 10, weak: 3 },
      desc: (d, s) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，对全体造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤并施加 <b>${d.weak}</b> 层${kw('weak')}。`
    },
    fortress_protocol: {
      id: 'fortress_protocol', classId: 'bastion', name: '要塞协议', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'citadel', vfx: 'power', keywords: ['block', 'thorns'],
      castTag: '展开全自动铁壁要塞防御协议',
      base: { cost: 2, fortressAura: 5 },
      upgraded: { cost: 2, fortressAura: 8 },
      desc: (d) => `能力：每回合开始自动获得 <span class="num-shield">+${d.fortressAura}</span> ${kw('block')}与 <b>+1</b> 层${kw('thorns')}。`
    },
    shield_overdrive: {
      id: 'shield_overdrive', classId: 'bastion', name: '星盾过载', type: 'skill', rarity: 'rare',
      target: 'self', art: 'overdrive', vfx: 'fortress_dome', keywords: ['block', 'exhaust'],
      castTag: '力场发生器过载 · 当前护盾瞬时翻倍！',
      base: { cost: 1, doubleBlock: true, exhaust: true },
      upgraded: { cost: 1, doubleBlock: true, exhaust: false },
      desc: (d) => `使你当前的${kw('block')}值立刻 <b>翻倍</b>！${d.exhaust ? kw('exhaust') + '。' : '<span class="num-up">不消耗</span>。'}`
    },
    titanium_citadel: {
      id: 'titanium_citadel', classId: 'bastion', name: '钛金穹城', type: 'skill', rarity: 'rare',
      target: 'self', art: 'citadel', vfx: 'fortress_dome', keywords: ['block', 'retain', 'thorns', 'exhaust'],
      castTag: '降下绝对防御堡垒 · 坚不可摧！',
      base: { cost: 2, block: 18, retainShield: 24, thorns: 4, exhaust: true },
      upgraded: { block: 24, retainShield: 32, thorns: 6, exhaust: true },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}、<b>${d.thorns}</b> ${kw('thorns')}，${kw('retain')}上限升至 <b>${d.retainShield}</b>。${kw('exhaust')}。`
    },
    juggernaut_wave: {
      id: 'juggernaut_wave', classId: 'bastion', name: '重装震荡炮', type: 'attack', rarity: 'rare',
      target: 'all', art: 'slam', vfx: 'shield_wave', keywords: ['block'],
      castTag: '将铁壁护盾势能化为全屏冲击波！',
      base: { cost: 2, block: 8, dmg: 0, fromBlock: true },
      upgraded: { block: 12, dmg: 0, fromBlock: true },
      desc: (d, s) => `先获得 <span class="num-shield">${d.block}</span> ${kw('block')}，随后对全体敌舰造成等同于当前护盾的毁灭伤害！`
    },

    // =======================================================================
    // CLASS 4: 幽影级 · 隐匿刺客舰 (SPECTRE) — 6-Draw / Mark Stacking / Execute
    // =======================================================================
    spectre_dart: {
      id: 'spectre_dart', classId: 'spectre', name: '影针突刺', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'viper', vfx: 'shadow_dart', keywords: ['mark'],
      castTag: '高速隐形影针刺入装甲并留印',
      base: { cost: 1, dmg: 5, mark: 1 },
      upgraded: { dmg: 7, mark: 2 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害，施加 <b>${d.mark}</b> 层${kw('mark')}。`
    },
    spectre_cloak: {
      id: 'spectre_cloak', classId: 'spectre', name: '光学隐匿', type: 'skill', rarity: 'starter',
      target: 'self', art: 'veil', vfx: 'warp', keywords: ['block'],
      castTag: '隐入暗影光学迷彩并蓄势背刺',
      base: { cost: 1, block: 4, nextAtkBonus: 2 },
      upgraded: { block: 7, nextAtkBonus: 4 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，本回合下张攻击牌伤害 <span class="num-up">+${d.nextAtkBonus}</span>。`
    },
    shadow_mark: {
      id: 'shadow_mark', classId: 'spectre', name: '猎杀锁定', type: 'skill', rarity: 'common',
      target: 'enemy', art: 'mark', vfx: 'shadow_mark', keywords: ['mark', 'vulnerable'],
      castTag: '幽影火控打下致命猎杀印记',
      base: { cost: 0, mark: 3, vuln: 1 },
      upgraded: { mark: 5, vuln: 2 },
      desc: (d) => `对目标施加 <b>${d.mark}</b> 层${kw('mark')}与 <b>${d.vuln}</b> 层${kw('vulnerable')}。`
    },
    phantom_cut: {
      id: 'phantom_cut', classId: 'spectre', name: '幽影双刃', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'slash', vfx: 'shadow_execute', keywords: ['mark'],
      castTag: '双联暗影光刃高速交叉掠袭',
      base: { cost: 1, dmg: 4, hits: 2 },
      upgraded: { dmg: 6, hits: 2 },
      desc: (d, s, t) => `连续斩击两次，造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 伤（每段享${kw('mark')}加成）。`
    },
    viper_barrage: {
      id: 'viper_barrage', classId: 'spectre', name: '毒蛇连针', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'viper', vfx: 'shadow_dart', keywords: ['mark'],
      castTag: '三连高穿甲影针暴雨倾泻',
      base: { cost: 1, dmg: 3, hits: 3, mark: 1 },
      upgraded: { dmg: 4, hits: 3, mark: 2 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 伤，施加 <b>${d.mark}</b> 层${kw('mark')}。`
    },
    smoke_screen: {
      id: 'smoke_screen', classId: 'spectre', name: '光学烟幕', type: 'skill', rarity: 'common',
      target: 'self', art: 'veil', vfx: 'emp', keywords: ['block', 'weak'],
      castTag: '释放全息暗影迷雾干扰敌阵',
      base: { cost: 1, block: 7, allWeak: 1 },
      upgraded: { block: 10, allWeak: 2 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，对全体敌舰施加 <b>${d.allWeak}</b> 层${kw('weak')}。`
    },
    stalker_step: {
      id: 'stalker_step', classId: 'spectre', name: '暗影鬼步', type: 'skill', rarity: 'common',
      target: 'self', art: 'blink', vfx: 'warp', keywords: ['block'],
      castTag: '超高速折叠机动规避并过牌',
      base: { cost: 1, block: 5, draw: 2 },
      upgraded: { block: 8, draw: 3 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },
    crimson_reap: {
      id: 'crimson_reap', classId: 'spectre', name: '猩红处决', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'reap', vfx: 'shadow_execute', keywords: [],
      castTag: '锁定残血猎物 · 致命斩杀倍伤！',
      base: { cost: 1, dmg: 9, executeDouble: true },
      upgraded: { dmg: 13, executeDouble: true },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤。若目标生命 ≤ 50%，伤害 <b>翻倍</b>！`
    },
    mark_detonate: {
      id: 'mark_detonate', classId: 'spectre', name: '印记穿刺', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'mark', vfx: 'shadow_execute', keywords: ['mark'],
      castTag: '精准引爆猎杀标记造成巨额穿刺',
      base: { cost: 1, dmg: 6, markScale: 2 },
      upgraded: { dmg: 8, markScale: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤（目标每层${kw('mark')}额外再造成 <b>+${d.markScale}</b> 伤）！`
    },
    shadow_clone: {
      id: 'shadow_clone', classId: 'spectre', name: '影分身协议', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'clone', vfx: 'power', keywords: ['mark'],
      castTag: '投射全息暗影分身持续标记敌舰',
      base: { cost: 1, shadowClone: 3 },
      upgraded: { cost: 1, shadowClone: 5 },
      desc: (d) => `能力：每回合开始对随机敌舰施加 <b>${d.shadowClone}</b> 层${kw('mark')}。`
    },
    gravity_cannon: {
      id: 'gravity_cannon', classId: 'spectre', name: '引力坍缩炮', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'gravity', vfx: 'singularity', keywords: ['vulnerable', 'weak', 'mark'],
      castTag: '压缩暗引力束彻底瓦解敌舰防御',
      base: { cost: 2, dmg: 14, vuln: 2, weak: 2, mark: 3 },
      upgraded: { dmg: 19, vuln: 3, weak: 3, mark: 5 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，施加 <b>${d.mark}</b> ${kw('mark')}、<b>${d.vuln}</b> ${kw('vulnerable')}与 <b>${d.weak}</b> ${kw('weak')}。`
    },
    dark_blade: {
      id: 'dark_blade', classId: 'spectre', name: '暗物质刃', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'blade', vfx: 'shadow_execute', keywords: [],
      castTag: '暗物质裂空斩 · 击杀收割回能',
      base: { cost: 2, dmg: 16, killEnergy: 2, killDraw: 2 },
      upgraded: { dmg: 22, killEnergy: 2, killDraw: 2 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害。若斩杀目标，回复 <span class="num-energy">${d.killEnergy}</span> 能量并抽 <b>${d.killDraw}</b> 牌。`
    },
    dark_siphon: {
      id: 'dark_siphon', classId: 'spectre', name: '暗能虹吸', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'siphon', vfx: 'shadow_execute', keywords: ['exhaust'],
      castTag: '撕裂敌舰核心并汲取生命修复船体',
      base: { cost: 2, dmg: 15, lifesteal: 0.5, exhaust: true },
      upgraded: { dmg: 22, lifesteal: 0.5, exhaust: true },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，恢复等同于造成生命伤害 <b>50%</b> 的生命。${kw('exhaust')}。`
    },
    thousand_cuts: {
      id: 'thousand_cuts', classId: 'spectre', name: '千影瞬杀', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'cuts', vfx: 'shadow_execute', keywords: ['mark'],
      castTag: '化作五道幽影光刃瞬间千斩！',
      base: { cost: 2, dmg: 3, hits: 5 },
      upgraded: { dmg: 4, hits: 5 },
      desc: (d, s, t) => `连续瞬斩 5 次，造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 伤（每段全额享受${kw('mark')}加伤）！`
    },
    phantom_protocol: {
      id: 'phantom_protocol', classId: 'spectre', name: '死神协议', type: 'power', rarity: 'rare',
      target: 'self', art: 'reap', vfx: 'power', keywords: ['mark'],
      castTag: '解锁幽影终极暗杀核心协议',
      base: { cost: 2, markAmp: 2 },
      upgraded: { cost: 1, markAmp: 2 },
      desc: (d) => `能力：每次施加${kw('mark')}额外 <b>+${d.markAmp}</b> 层，且每斩杀 1 艘敌舰回复 <span class="num-energy">+1</span> 能量！`
    },

    // =======================================================================
    // CLASS 5: 灵能级 · 星枢母舰 (NEXUS) — 4-Energy / Autonomous Drone Army / Gravity
    // =======================================================================
    nexus_ray: {
      id: 'nexus_ray', classId: 'nexus', name: '星枢射线', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'laser', vfx: 'psi_ray', keywords: [],
      castTag: '高纯度翡翠灵能光束点射',
      base: { cost: 1, dmg: 7 },
      upgraded: { dmg: 10 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点灵能伤害。`
    },
    nexus_field: {
      id: 'nexus_field', classId: 'nexus', name: '星环结界', type: 'skill', rarity: 'starter',
      target: 'self', art: 'psi', vfx: 'shield', keywords: ['block'],
      castTag: '星枢光环展开灵能偏导结界',
      base: { cost: 1, block: 6 },
      upgraded: { block: 9 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}。`
    },
    deploy_wingman: {
      id: 'deploy_wingman', classId: 'nexus', name: '弹射僚机', type: 'skill', rarity: 'common',
      target: 'self', art: 'wingman', vfx: 'drone_deploy', keywords: ['block', 'drone'],
      castTag: '机库弹射自律战斗僚机入轨',
      base: { cost: 1, block: 4, drone: 2 },
      upgraded: { block: 6, drone: 3 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，部署 <b>+${d.drone}</b> 层${kw('drone')}。`
    },
    psi_channel: {
      id: 'psi_channel', classId: 'nexus', name: '灵能导流', type: 'skill', rarity: 'common',
      target: 'self', art: 'psi', vfx: 'chrono_stasis', keywords: [],
      castTag: '星环导流补充手牌并蓄能下回合',
      base: { cost: 1, draw: 2, nextEnergy: 1 },
      upgraded: { draw: 3, nextEnergy: 1 },
      desc: (d) => `抽 <b>${d.draw}</b> 张牌，下回合开始额外获得 <span class="num-energy">+${d.nextEnergy}</span> 能量。`
    },
    command_volley: {
      id: 'command_volley', classId: 'nexus', name: '齐射指令', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'volley', vfx: 'psi_ray', keywords: ['drone'],
      castTag: '主炮齐射并指令全部僚机立刻追击！',
      base: { cost: 2, dmg: 9, triggerDrones: 1 },
      upgraded: { dmg: 13, triggerDrones: 1 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，并指令全部${kw('drone')}立刻额外发动 <b>1</b> 次攻击！`
    },
    arc_projector: {
      id: 'arc_projector', classId: 'nexus', name: '灵能电弧', type: 'attack', rarity: 'common',
      target: 'all', art: 'storm', vfx: 'psi_ray', keywords: ['vulnerable'],
      castTag: '广域星能电弧穿透敌方阵型',
      base: { cost: 2, dmg: 11, vuln: 1 },
      upgraded: { dmg: 15, vuln: 2 },
      desc: (d, s) => `对全体敌舰造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤，施加 <b>${d.vuln}</b> 层${kw('vulnerable')}。`
    },
    aether_barrier: {
      id: 'aether_barrier', classId: 'nexus', name: '以太护环', type: 'skill', rarity: 'common',
      target: 'self', art: 'dome', vfx: 'shield', keywords: ['block'],
      castTag: '展开重型灵能光环护盾并检索卡牌',
      base: { cost: 2, block: 12, draw: 1 },
      upgraded: { block: 16, draw: 2 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },
    swarm_drones: {
      id: 'swarm_drones', classId: 'nexus', name: '蜂群僚机', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'drone', vfx: 'drone_deploy', keywords: ['drone'],
      castTag: '弹射整支自主战斗僚机编队入轨',
      base: { cost: 1, drone: 5 },
      upgraded: { drone: 8 },
      desc: (d) => `能力：部署${kw('drone')}，每回合结束对随机敌舰造成 <b>+${d.drone}</b> 点激光伤害。`
    },
    drone_overclock: {
      id: 'drone_overclock', classId: 'nexus', name: '僚机超频', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'volley', vfx: 'drone_deploy', keywords: ['drone'],
      castTag: '超频蜂群指挥链路 · 双重齐射！',
      base: { cost: 1, triggerDrones: 2 },
      upgraded: { cost: 1, drone: 2, triggerDrones: 2 },
      desc: (d) => `${d.drone ? `先部署 <b>+${d.drone}</b> ${kw('drone')}，` : ''}立刻指令全部${kw('drone')}连续发动 <b>${d.triggerDrones}</b> 次扫射！`
    },
    psi_repair: {
      id: 'psi_repair', classId: 'nexus', name: '星枢重构', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'heal', vfx: 'heal', keywords: ['block', 'exhaust'],
      castTag: '以灵能矩阵重塑船体装甲',
      base: { cost: 2, heal: 8, block: 10, exhaust: true },
      upgraded: { heal: 12, block: 14, exhaust: true },
      desc: (d) => `恢复 <span class="num-heal">${d.heal}</span> 生命并获得 <span class="num-shield">${d.block}</span> ${kw('block')}。${kw('exhaust')}。`
    },
    chrono_lens: {
      id: 'chrono_lens', classId: 'nexus', name: '时空聚焦', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'scan', vfx: 'chrono_stasis', keywords: ['block'],
      castTag: '折叠观测视界 · 大量过牌护体',
      base: { cost: 2, block: 10, draw: 3 },
      upgraded: { block: 14, draw: 4 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },
    singularity: {
      id: 'singularity', classId: 'nexus', name: '奇点坍缩', type: 'attack', rarity: 'rare',
      target: 'all', art: 'blackhole', vfx: 'psi_singularity', keywords: ['vulnerable', 'weak', 'exhaust'],
      castTag: '在敌阵中央展开人造微型黑洞！',
      base: { cost: 2, dmg: 14, vuln: 2, weak: 2, exhaust: true },
      upgraded: { dmg: 20, vuln: 3, weak: 3, exhaust: true },
      desc: (d, s) => `对全体造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤，施加 <b>${d.vuln}</b> ${kw('vulnerable')}与 <b>${d.weak}</b> ${kw('weak')}。${kw('exhaust')}。`
    },
    time_stasis: {
      id: 'time_stasis', classId: 'nexus', name: '时间静止', type: 'skill', rarity: 'rare',
      target: 'self', art: 'stasis', vfx: 'chrono_stasis', keywords: ['block', 'exhaust'],
      castTag: '冻结局部时间流 · 跨回合蓄能爆发',
      base: { cost: 2, block: 18, nextEnergy: 2, draw: 2, exhaust: true },
      upgraded: { block: 24, nextEnergy: 2, draw: 3, exhaust: true },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 牌，下回合开始 <span class="num-energy">+${d.nextEnergy}</span> 能量。${kw('exhaust')}。`
    },
    mothership_core: {
      id: 'mothership_core', classId: 'nexus', name: '母舰矩阵', type: 'power', rarity: 'rare',
      target: 'self', art: 'wingman', vfx: 'power', keywords: ['drone', 'block'],
      castTag: '全功率启动星枢母舰自动造舰坞！',
      base: { cost: 3, mothership: 3 },
      upgraded: { cost: 2, mothership: 3 },
      desc: (d) => `能力：每回合开始自动部署 <b>+${d.mothership}</b> ${kw('drone')}并获得 <span class="num-shield">+5</span> ${kw('block')}！`
    },
    omega_salvo: {
      id: 'omega_salvo', classId: 'nexus', name: '欧米茄齐射', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'omega', vfx: 'psi_singularity', keywords: [],
      castTag: '全母舰阵列齐射 · 四重贯星毁灭打击！',
      base: { cost: 3, dmg: 10, hits: 4 },
      upgraded: { dmg: 13, hits: 4 },
      desc: (d, s, t) => `连续倾泻四重星枢主炮，造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 次毁灭伤害！`
    },

    // =======================================================================
    // NEUTRAL / COLORLESS TACTICAL CARDS (Shop Special & Events Only!)
    // =======================================================================
    coolant_purge: {
      id: 'coolant_purge', classId: 'neutral', name: '紧急冷却', type: 'skill', rarity: 'common',
      target: 'self', art: 'coolant', vfx: 'shield', keywords: ['block', 'exhaust'],
      castTag: '排放液氮冷却幕 · 净化负面状态',
      base: { cost: 0, block: 6, cleanse: true, draw: 1, exhaust: true },
      upgraded: { block: 9, cleanse: true, draw: 1, exhaust: true },
      desc: (d) => `清除自身干扰、易伤与灼烧，获得 <span class="num-shield">${d.block}</span> ${kw('block')}并抽 <b>${d.draw}</b> 牌。${kw('exhaust')}。`
    },
    nano_repair: {
      id: 'nano_repair', classId: 'neutral', name: '纳米修复', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'heal', vfx: 'heal', keywords: ['exhaust'],
      castTag: '释放船体修复纳米蜂群重构装甲',
      base: { cost: 1, heal: 8, block: 4, exhaust: true },
      upgraded: { heal: 12, block: 6, exhaust: true },
      desc: (d) => `恢复 <span class="num-heal">${d.heal}</span> 生命，获得 <span class="num-shield">${d.block}</span> ${kw('block')}。${kw('exhaust')}。`
    },
    star_ambush: {
      id: 'star_ambush', classId: 'neutral', name: '深空伏击', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'ambush', vfx: 'rapid', keywords: ['exhaust'],
      castTag: '零费奇袭压制并补充战术手牌',
      base: { cost: 0, dmg: 7, draw: 1, exhaust: true },
      upgraded: { dmg: 11, draw: 2, exhaust: true },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，抽 <b>${d.draw}</b> 牌。${kw('exhaust')}。`
    },
    tactical_reserve: {
      id: 'tactical_reserve', classId: 'neutral', name: '战术储备', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'overclock', vfx: 'buff', keywords: ['exhaust'],
      castTag: '预存高能电池供下回合大招爆发',
      base: { cost: 0, nextEnergy: 2, exhaust: true },
      upgraded: { cost: 0, nextEnergy: 2, draw: 1, exhaust: true },
      desc: (d) => `下回合开始获得 <span class="num-energy">+${d.nextEnergy}</span> 能量${d.draw ? '，抽 1 牌' : ''}。${kw('exhaust')}。`
    },
    antimatter_shell: {
      id: 'antimatter_shell', classId: 'neutral', name: '反物质弹头', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'beam', vfx: 'beam', keywords: ['exhaust'],
      castTag: '违禁级破盾反物质炮弹',
      base: { cost: 2, dmg: 18, shieldBreaker: 14, exhaust: true },
      upgraded: { dmg: 24, shieldBreaker: 20, exhaust: true },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤（目标有盾额外 <b>+${d.shieldBreaker}</b> 伤）。${kw('exhaust')}。`
    },
    astral_insight: {
      id: 'astral_insight', classId: 'neutral', name: '星界洞察', type: 'skill', rarity: 'rare',
      target: 'self', art: 'stasis', vfx: 'warp', keywords: ['block', 'exhaust'],
      castTag: '洞悉未来星轨 · 瞬时补充手牌',
      base: { cost: 1, block: 7, draw: 3, exhaust: true },
      upgraded: { cost: 0, block: 10, draw: 3, exhaust: true },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 张牌。${kw('exhaust')}。`
    }
  };

  let _uidSeq = 1;
  function createCard(id, upgraded = false) {
    return { uid: _uidSeq++, id, upgraded: !!upgraded };
  }

  function syncUidSeq(cards) {
    (cards || []).forEach(c => {
      if (c && typeof c.uid === 'number' && c.uid >= _uidSeq) _uidSeq = c.uid + 1;
    });
  }

  function getCardDef(instOrId, upgraded) {
    const id = typeof instOrId === 'string' ? instOrId : instOrId.id;
    const isUp = typeof instOrId === 'string' ? !!upgraded : !!instOrId.upgraded;
    const raw = CARDS[id] || CARDS.aegis_pulse;
    const merged = Object.assign({}, raw, raw.base, isUp ? raw.upgraded : {});
    merged.upgraded = isUp;
    merged.displayName = isUp ? raw.name + '+' : raw.name;
    return merged;
  }

  // === TUNED ENEMIES (STRONGER TACTICAL CHALLENGE ACROSS ACTS 1-4!) ===
  const ENEMIES = {
    scout_drone: {
      id: 'scout_drone', name: '星蚀侦察机', maxHp: 34, shape: 'dart', scale: 0.85,
      color: '#fb7185', accent: '#fda4af',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attack', value: 8, label: '脉冲扫射', vfx: 'laser' };
        if (mod === 1) return { type: 'attackBlock', value: 6, block: 6, label: '机动掩护', vfx: 'laser' };
        return { type: 'buff', status: 'strength', statusVal: 2, block: 5, label: '火控校准' };
      }
    },
    corsair_raider: {
      id: 'corsair_raider', name: '掠星突击艇', maxHp: 46, shape: 'raider', scale: 0.96,
      color: '#f97316', accent: '#fdba74',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 5, hits: 2, label: '双联速射', vfx: 'rapid' };
        if (mod === 1) return { type: 'attackDebuff', value: 9, status: 'vulnerable', statusVal: 2, label: '破甲导弹', vfx: 'plasma' };
        return { type: 'attack', value: 13, label: '引擎冲撞', vfx: 'heavy' };
      }
    },
    shield_sentinel: {
      id: 'shield_sentinel', name: '晶壁护卫舰', maxHp: 52, shape: 'sentinel', scale: 1.0,
      color: '#38bdf8', accent: '#7dd3fc',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'block', block: 14, label: '晶壁力场展开' };
        if (mod === 1) return { type: 'attack', value: 12, label: '磁轨狙击', vfx: 'heavy' };
        return { type: 'attackBlock', value: 8, block: 10, label: '壁垒推进', vfx: 'laser' };
      }
    },
    jammer_probe: {
      id: 'jammer_probe', name: '幽影干扰器', maxHp: 40, shape: 'orb', scale: 0.88,
      color: '#c084fc', accent: '#e9d5ff',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'debuff', status: 'weak', statusVal: 2, block: 8, label: '全频干扰脉冲' };
        if (mod === 1) return { type: 'attack', value: 11, label: '幽能射线', vfx: 'emp' };
        return { type: 'debuff', status: 'vulnerable', statusVal: 2, block: 8, label: '护盾解离波' };
      }
    },
    plasma_destroyer: {
      id: 'plasma_destroyer', name: '炽炎驱逐舰', maxHp: 68, shape: 'destroyer', scale: 1.1,
      color: '#ef4444', accent: '#fb923c',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackDebuff', value: 12, status: 'burn', statusVal: 5, label: '等离子火球', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 3, block: 10, label: '反应堆超载' };
        return { type: 'multiAttack', value: 8, hits: 2, label: '双炮齐射', vfx: 'heavy' };
      }
    },
    phantom_assassin: {
      id: 'phantom_assassin', name: '暗星潜猎舰', maxHp: 60, shape: 'blade', scale: 1.02,
      color: '#e879f9', accent: '#f472b6',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 6, hits: 3, label: '相位三连斩', vfx: 'slash' };
        if (mod === 1) return { type: 'block', block: 16, label: '光学隐身护幕' };
        return { type: 'attack', value: 19, label: '暗影奇袭', vfx: 'darkslash' };
      }
    },
    elite_valkyrie: {
      id: 'elite_valkyrie', name: '「审判者」重装战巡', maxHp: 118, shape: 'cruiser', scale: 1.25, elite: true,
      color: '#f43f5e', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackBlock', value: 13, block: 14, label: '轨道压制炮', vfx: 'heavy' };
        if (mod === 1) return { type: 'debuff', status: 'vulnerable', statusVal: 2, status2: 'weak', statusVal2: 2, block: 12, label: '全舰战术锁定' };
        if (mod === 2) return { type: 'multiAttack', value: 8, hits: 3, label: '审判毁灭弹幕', vfx: 'rapid' };
        return { type: 'buff', status: 'strength', statusVal: 4, block: 16, label: '重装战甲充能' };
      }
    },
    elite_prism: {
      id: 'elite_prism', name: '「超星棱镜」重构体', maxHp: 108, shape: 'prism', scale: 1.22, elite: true,
      color: '#38bdf8', accent: '#c084fc',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackDebuff', value: 15, status: 'burn', statusVal: 5, label: '折光灼射', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'thorns', statusVal: 4, block: 18, label: '反射晶格展开' };
        return { type: 'attack', value: 24, label: '伽马聚焦主炮', vfx: 'beam' };
      }
    },
    void_drone: {
      id: 'void_drone', name: '虚空浮游炮', maxHp: 32, shape: 'orb', scale: 0.78,
      color: '#a855f7', accent: '#38bdf8',
      plan: (e, turn) => {
        if (turn % 2 === 1) return { type: 'attack', value: 9, label: '虚空点射', vfx: 'laser' };
        return { type: 'debuff', status: 'weak', statusVal: 2, block: 10, label: '重力牵引波' };
      }
    },
    void_leviathan: {
      id: 'void_leviathan', name: '星渊母舰 · 虚空利维坦', maxHp: 215, shape: 'boss', scale: 1.48, boss: true, act: 1,
      color: '#a855f7', accent: '#f43f5e',
      plan: (e, turn, combat) => {
        const aliveOthers = combat ? combat.enemies.filter(x => x.hp > 0 && x !== e).length : 0;
        if (turn === 1 || (turn % 4 === 1 && aliveOthers === 0)) {
          return { type: 'summon', summonId: 'void_drone', block: 20, label: '虚空裂隙 · 释放浮游炮' };
        }
        const mod = turn % 4;
        if (mod === 2) return { type: 'multiAttack', value: 8, hits: 3, label: '星渊三联齐射', vfx: 'rapid' };
        if (mod === 3) return { type: 'charge', block: 22, status: 'strength', statusVal: 4, label: '超新星主炮蓄能' };
        return { type: 'attack', value: 30, label: '湮灭星核主炮！', vfx: 'beam' };
      }
    },

    // === ACT 2 ENEMIES & BOSS (炽熔星云) ===
    magma_gunship: {
      id: 'magma_gunship', name: '熔核重炮艇', maxHp: 96, sprite: 'magma_gunship', scale: 1.08, act: 2,
      color: '#fb923c', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackDebuff', value: 15, status: 'burn', statusVal: 6, label: '熔岩轰击', vfx: 'plasma' };
        if (mod === 1) return { type: 'multiAttack', value: 9, hits: 2, label: '双联热核炮', vfx: 'heavy' };
        return { type: 'buff', status: 'strength', statusVal: 4, block: 16, label: '锅炉过载加压' };
      }
    },
    gravity_binder: {
      id: 'gravity_binder', name: '引力束缚舰', maxHp: 102, sprite: 'gravity_binder', scale: 1.06, act: 2,
      color: '#a855f7', accent: '#38bdf8',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'debuff', status: 'weak', statusVal: 2, status2: 'vulnerable', statusVal2: 2, block: 16, label: '重力奇点锁链' };
        if (mod === 1) return { type: 'attack', value: 21, label: '引力挤压波', vfx: 'emp' };
        return { type: 'attackBlock', value: 14, block: 16, label: '曲率壁垒推进', vfx: 'laser' };
      }
    },
    pulse_interceptor: {
      id: 'pulse_interceptor', name: '超频突袭编队', maxHp: 78, sprite: 'phantom_assassin', scale: 0.96, act: 2,
      color: '#f472b6', accent: '#fde047',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 7, hits: 3, label: '超频三连射', vfx: 'rapid' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 3, block: 12, label: '神经超频同步' };
        return { type: 'attack', value: 22, label: '穿甲斩击', vfx: 'slash' };
      }
    },
    elite_crimson_arbiter: {
      id: 'elite_crimson_arbiter', name: '「赤焰裁决者」重巡', maxHp: 185, sprite: 'elite_valkyrie', scale: 1.28, elite: true, act: 2,
      color: '#f97316', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackDebuff', value: 19, status: 'burn', statusVal: 7, label: '烈阳裁决炮', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 4, block: 26, label: '赤焰战甲超载' };
        if (mod === 2) return { type: 'multiAttack', value: 10, hits: 3, label: '炙热轨道弹幕', vfx: 'heavy' };
        return { type: 'attackBlock', value: 21, block: 20, label: '重装冲锋齐射', vfx: 'heavy' };
      }
    },
    solar_devourer: {
      id: 'solar_devourer', name: '二幕霸主 · 恒星吞噬者', maxHp: 320, sprite: 'solar_devourer', scale: 1.5, boss: true, act: 2,
      color: '#fb923c', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackDebuff', value: 19, status: 'burn', statusVal: 8, label: '耀斑焚世射线', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'thorns', statusVal: 5, block: 32, label: '日冕反制穹顶' };
        if (mod === 2) return { type: 'multiAttack', value: 11, hits: 3, label: '三重恒星烈焰', vfx: 'heavy' };
        return { type: 'attack', value: 38, label: '恒星坍缩巨炮！', vfx: 'beam' };
      }
    },

    // === ACT 3 ENEMIES & BOSS (熵灭深渊) ===
    darkmatter_dreadnought: {
      id: 'darkmatter_dreadnought', name: '暗物质歼星舰', maxHp: 158, sprite: 'darkmatter_dreadnought', scale: 1.15, act: 3,
      color: '#a855f7', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackBlock', value: 21, block: 24, label: '暗物质重炮压制', vfx: 'heavy' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 4, block: 20, label: '暗能矩阵扩增' };
        return { type: 'multiAttack', value: 11, hits: 3, label: '熵灭三连主炮', vfx: 'beam' };
      }
    },
    chrono_anomaly: {
      id: 'chrono_anomaly', name: '时间畸变体', maxHp: 135, sprite: 'jammer_probe', scale: 1.05, act: 3,
      color: '#e879f9', accent: '#38bdf8',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 7, hits: 4, label: '时空回响四连击', vfx: 'slash' };
        if (mod === 1) return { type: 'debuff', status: 'weak', statusVal: 3, status2: 'vulnerable', statusVal2: 2, block: 22, label: '时间轴错位干扰' };
        return { type: 'buff', status: 'thorns', statusVal: 5, block: 24, label: '因果镜面护盾' };
      }
    },
    elite_abyssal_archon: {
      id: 'elite_abyssal_archon', name: '「深渊仲裁官」泰坦', maxHp: 260, sprite: 'darkmatter_dreadnought', scale: 1.32, elite: true, act: 3,
      color: '#c084fc', accent: '#f43f5e',
      plan: (e, turn, combat) => {
        const aliveOthers = combat ? combat.enemies.filter(x => x.hp > 0 && x !== e).length : 0;
        if (turn === 1 || (turn % 4 === 1 && aliveOthers === 0)) {
          return { type: 'summon', summonId: 'void_drone', block: 28, label: '深渊召令 · 虚空护卫' };
        }
        const mod = turn % 3;
        if (mod === 2) return { type: 'multiAttack', value: 11, hits: 4, label: '深渊四重裁决', vfx: 'heavy' };
        if (mod === 0) return { type: 'buff', status: 'strength', statusVal: 5, block: 26, label: '熵增狂怒充能' };
        return { type: 'attackDebuff', value: 28, status: 'vulnerable', statusVal: 3, label: '裂空湮灭炮', vfx: 'beam' };
      }
    },
    astral_sentinel: {
      id: 'astral_sentinel', name: '三幕霸主 · 星门守望者', maxHp: 410, sprite: 'astral_sentinel', scale: 1.52, boss: true, act: 3,
      color: '#38bdf8', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackBlock', value: 26, block: 36, label: '圣光星门壁垒', vfx: 'heavy' };
        if (mod === 1) return { type: 'debuff', status: 'weak', statusVal: 2, status2: 'vulnerable', statusVal2: 2, block: 28, label: '星辰审判枷锁' };
        if (mod === 2) return { type: 'multiAttack', value: 13, hits: 3, label: '天穹三联主炮', vfx: 'beam' };
        return { type: 'attack', value: 45, label: '星门湮灭圣裁！', vfx: 'beam' };
      }
    },

    // === ACT 4 FINAL ULTIMATE TWO-PHASE BOSS ===
    omega_sovereign: {
      id: 'omega_sovereign', name: '终极 Boss · 创世欧米茄', maxHp: 620, sprite: 'omega_sovereign', scale: 1.58, boss: true, ultimateBoss: true, act: 4,
      color: '#f43f5e', accent: '#facc15',
      plan: (e, turn, combat) => {
        const aliveOthers = combat ? combat.enemies.filter(x => x.hp > 0 && x !== e).length : 0;
        if (e.phase2) {
          const m = turn % 4;
          if (m === 1) return { type: 'multiAttack', value: 12, hits: 4, label: '【二阶段】创世毁灭星雨！', vfx: 'beam' };
          if (m === 2) return { type: 'attackDebuff', value: 30, status: 'burn', statusVal: 9, label: '【二阶段】终末熔星斩！', vfx: 'plasma' };
          if (m === 3) return { type: 'charge', block: 44, status: 'strength', statusVal: 5, label: '【二阶段】欧米茄奇点超载！' };
          return { type: 'attack', value: 54, label: '【二阶段】宇宙归零湮灭炮！', vfx: 'beam' };
        }
        if (turn === 1 || (turn % 5 === 1 && aliveOthers === 0)) {
          return { type: 'summon', summonId: 'void_drone', block: 32, label: '欧米茄敕令 · 召唤虚空节点' };
        }
        const mod = turn % 4;
        if (mod === 2) return { type: 'multiAttack', value: 10, hits: 3, label: '君王三重光矛', vfx: 'heavy' };
        if (mod === 3) return { type: 'debuff', status: 'vulnerable', statusVal: 2, status2: 'weak', statusVal2: 2, block: 32, label: '万星引力压制' };
        return { type: 'attack', value: 36, label: '创世审判主炮！', vfx: 'beam' };
      }
    }
  };

  const ENCOUNTERS = {
    act1: {
      early: [['scout_drone', 'scout_drone'], ['corsair_raider'], ['scout_drone', 'jammer_probe']],
      mid:   [['shield_sentinel', 'scout_drone'], ['corsair_raider', 'jammer_probe'], ['plasma_destroyer']],
      late:  [['plasma_destroyer', 'jammer_probe'], ['phantom_assassin', 'shield_sentinel'], ['corsair_raider', 'phantom_assassin']],
      elite: [['elite_valkyrie'], ['elite_prism', 'scout_drone']],
      boss:  [['void_leviathan']]
    },
    act2: {
      early: [['magma_gunship'], ['pulse_interceptor', 'scout_drone'], ['gravity_binder']],
      mid:   [['magma_gunship', 'jammer_probe'], ['gravity_binder', 'pulse_interceptor'], ['plasma_destroyer', 'plasma_destroyer']],
      late:  [['magma_gunship', 'gravity_binder'], ['pulse_interceptor', 'pulse_interceptor'], ['magma_gunship', 'shield_sentinel']],
      elite: [['elite_crimson_arbiter'], ['elite_prism', 'magma_gunship']],
      boss:  [['solar_devourer']]
    },
    act3: {
      early: [['darkmatter_dreadnought'], ['chrono_anomaly', 'pulse_interceptor'], ['gravity_binder', 'magma_gunship']],
      mid:   [['darkmatter_dreadnought', 'jammer_probe'], ['chrono_anomaly', 'gravity_binder'], ['darkmatter_dreadnought', 'shield_sentinel']],
      late:  [['darkmatter_dreadnought', 'chrono_anomaly'], ['darkmatter_dreadnought', 'magma_gunship'], ['chrono_anomaly', 'chrono_anomaly']],
      elite: [['elite_abyssal_archon'], ['elite_crimson_arbiter', 'chrono_anomaly']],
      boss:  [['astral_sentinel']]
    },
    act4: {
      early: [['omega_sovereign']],
      mid:   [['omega_sovereign']],
      late:  [['omega_sovereign']],
      elite: [['omega_sovereign']],
      boss:  [['omega_sovereign']]
    }
  };

  const MERCHANT_LINES = [
    '“船长，每艘旗舰只兼容自己的职业战术卡，但我这还藏着稀有中立模块！”',
    '“精简掉多余的基础牌，比盲目塞满卡组更致命——黑市老规矩。”',
    '“看到那张五折特惠卡了吗？高危星渊里可没这么公道的价格。”',
    '“带几支战术合剂进 Boss 战吧，梦魇难度下关键时刻能救你一条命。”'
  ];

  // === MYSTERY EVENTS ===
  const EVENTS = [
    {
      id: 'derelict_hulk',
      tag: '深空残骸',
      scene: 'anomaly',
      title: '漂流的古代科考舰',
      story: '雷达捕捉到一艘编号早已注销的星际科考舰，它的核心反应堆仍在微弱脉动。舰桥的加密舱似乎还锁着完好的上古模块。',
      choices: [
        {
          label: '强行撬开加密舱',
          hint: '获得 1 件随机遗物，但触发防卫电流损失 12 生命',
          canChoose: (run) => run.hp > 12,
          resolve: (run, api) => {
            run.hp = Math.max(1, run.hp - 12);
            const r = api.grantRandomRelic();
            return r
              ? `电流灼伤了护甲（-12 生命），但你成功回收了遗物【${r.name}】！`
              : '加密舱内已空，但你回收了 80 星币作为补偿。（-12 生命）';
          }
        },
        {
          label: '拆解外层纳米装甲',
          hint: '恢复 18 点生命并获得 30 星币',
          canChoose: () => true,
          resolve: (run) => {
            const healed = Math.min(run.maxHp - run.hp, 18);
            run.hp += healed;
            run.credits += 30;
            return `纳米修补液迅速封闭了船体裂缝（+${healed} 生命），还拆出价值 30 星币的合金零件。`;
          }
        },
        {
          label: '回收医疗舱补给',
          hint: '获得 1 支随机战术合剂与 20 星币',
          canChoose: () => true,
          resolve: (run, api) => {
            run.credits += 20;
            const p = api.grantRandomPotion();
            return p
              ? `你在失压舱内找到了完好的【${p.name}】，顺便入账 20 星币。`
              : '合剂挂槽已满，你将其拆解折现，总计获得 50 星币。';
          }
        }
      ]
    },
    {
      id: 'quantum_forge',
      tag: '量子奇点',
      scene: 'forge',
      title: '超维光锻炉',
      story: '一道蓝紫色的时空裂缝中悬浮着一台自运转的量子锻造核心。它正发出低频共鸣，等待接收战术数据芯片进行重构。',
      choices: [
        {
          label: '注入全部算力超频',
          hint: '随机升级卡组中 2 张卡牌至 + 版本',
          canChoose: (run) => run.deck.some(c => !c.upgraded),
          resolve: (run, api) => {
            const upgraded = (api && api.upgradeRandomCards)
              ? api.upgradeRandomCards(2)
              : (() => {
                const pool = run.deck.filter(c => !c.upgraded);
                const list = [];
                for (let i = 0; i < 2 && pool.length > 0; i++) {
                  const picked = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
                  picked.upgraded = true;
                  list.push(picked);
                }
                return list;
              })();
            const names = upgraded.map(c => getCardDef(c).displayName);
            return `光锻炉瞬间重构了你的武器协议！【${names.join('】、【')}】已超频升级！`;
          }
        },
        {
          label: '萃取纯净奇点能量',
          hint: '最大生命值 +8 并立即恢复 8 点生命',
          canChoose: () => true,
          resolve: (run) => {
            run.maxHp += 8;
            run.hp = Math.min(run.maxHp, run.hp + 8);
            return '船体分子结构得到了永久性强化！（最大生命 +8，生命 +8）';
          }
        }
      ]
    },
    {
      id: 'black_market_courier',
      tag: '星际走私',
      scene: 'merchant',
      title: '受损的黑市信使舱',
      story: '一艘涂着暗纹的走私快艇向你发来加密通讯：“船长，只要帮我修补引擎，这批适配你这艘战舰的军用原型卡便宜让给你！”',
      choices: [
        {
          label: '支付 60 星币买下本舰稀有原型',
          hint: '获得 1 张本舰专属稀有卡牌并自动升级至 + 版本',
          canChoose: (run) => run.credits >= 60,
          resolve: (run, api) => {
            run.credits -= 60;
            const c = api.addRandomCard('rare', true);
            return `交易达成！你获得了已超频的本舰专属稀有牌【${getCardDef(c).displayName}】！`;
          }
        },
        {
          label: '拦截并缴获违禁晶核',
          hint: '获得 90 星币，但最大生命 -6（被反击炮火擦伤龙骨）',
          canChoose: (run) => run.maxHp > 30,
          resolve: (run) => {
            run.credits += 90;
            run.maxHp -= 6;
            run.hp = Math.min(run.hp, run.maxHp);
            return '走私艇在逃逸前留下了主货箱，你获得了 90 星币，但舰体龙骨永久受损（最大生命 -6）。';
          }
        },
        {
          label: '拒绝交易继续航行',
          hint: '恢复 6 点生命',
          canChoose: () => true,
          resolve: (run) => {
            const healed = Math.min(run.maxHp - run.hp, 6);
            run.hp += healed;
            return `你们保持无线电静默擦肩而过，乘组顺便完成了例行检修（+${healed} 生命）。`;
          }
        }
      ]
    },
    {
      id: 'ai_monolith',
      tag: '远古遗迹',
      scene: 'anomaly',
      title: '沉默的星环方碑',
      story: '一块环绕着金色光环的黑曜石方碑静止在引力拉格朗日点上。它向你的舰载 AI 投射出两段删改记忆的协议。',
      choices: [
        {
          label: '净化冗余初始模块',
          hint: '移除卡组中最旧的 1 张初始基础牌，大幅提升抽牌纯度',
          canChoose: (run) => run.deck.some(c => CARDS[c.id] && CARDS[c.id].rarity === 'starter') && run.deck.length > 5,
          resolve: (run, api) => {
            const targetIdx = run.deck.findIndex(c => CARDS[c.id] && CARDS[c.id].rarity === 'starter');
            const removed = run.deck.splice(targetIdx >= 0 ? targetIdx : 0, 1)[0];
            if (api && api.recordRemovedCard) api.recordRemovedCard(removed);
            return `方碑发出一道清澈的脉冲，从你的卡组中精简移除了【${getCardDef(removed).displayName}】！`;
          }
        },
        {
          label: '下载本舰战术日志',
          hint: '获得 1 张本舰专属罕见卡牌和 35 星币',
          canChoose: () => true,
          resolve: (run, api) => {
            const c = api.addRandomCard('uncommon', false);
            run.credits += 35;
            return `数据同步完成！你获得了【${getCardDef(c).displayName}】以及 35 星币星图赏金。`;
          }
        }
      ]
    },
    {
      id: 'star_lab',
      tag: '漂浮实验室',
      scene: 'forge',
      title: '失控的星能药剂舱',
      story: '一座轨道生化舱因断电陷入半休眠状态，透明冷柜里整齐排列着发光的军用战术合剂，但警报系统仍在闪烁红光。',
      choices: [
        {
          label: '一次性取走两支合剂',
          hint: '获得 2 支随机战术合剂，触发警报激光损失 10 生命',
          canChoose: (run) => run.hp > 10,
          resolve: (run, api) => {
            run.hp = Math.max(1, run.hp - 10);
            const p1 = api.grantRandomPotion();
            const p2 = api.grantRandomPotion();
            const names = [p1, p2].filter(Boolean).map(p => `【${p.name}】`);
            return names.length
              ? `警报激光擦伤了护甲（-10 生命），你成功夺取 ${names.join('与')}！`
              : '槽位已满，你改将合剂核心折价回收，获得 60 星币。（-10 生命）';
          }
        },
        {
          label: '谨慎提取一支样本',
          hint: '无伤获得 1 支随机战术合剂',
          canChoose: () => true,
          resolve: (run, api) => {
            const p = api.grantRandomPotion();
            return p ? `你绕过传感器安全取得了【${p.name}】！` : '合剂槽已满，你转手回收了 30 星币。';
          }
        }
      ]
    },
    {
      id: 'nebula_shrine',
      tag: '星云圣殿',
      scene: 'anomaly',
      title: '脉冲星祈愿信标',
      story: '脉冲星的蓝色辐射束正扫过一座悬浮的星际方尖塔，只要献祭少量船体护甲能量，信标就能为你编织稀有蓝图。',
      choices: [
        {
          label: '向信标传输护甲能源',
          hint: '损失 14 生命，随机获得 1 张稀有中立战术牌 + 1 支合剂',
          canChoose: (run) => run.hp > 14,
          resolve: (run, api) => {
            run.hp = Math.max(1, run.hp - 14);
            const c = api.addRandomCard('rare', false, 'neutral');
            const p = api.grantRandomPotion();
            return `信标发出耀眼光柱！你获得了稀有中立牌【${getCardDef(c).displayName}】${p ? `与【${p.name}】` : ''}！（-14 生命）`;
          }
        },
        {
          label: '借脉冲辐射恢复船体',
          hint: '恢复 20% 最大生命值',
          canChoose: () => true,
          resolve: (run) => {
            const amt = Math.round(run.maxHp * 0.20);
            const healed = Math.min(run.maxHp - run.hp, amt);
            run.hp += healed;
            return `温和的星尘粒子包裹了你的舰船，恢复了 +${healed} 点生命值。`;
          }
        }
      ]
    }
  ];

  // STRICT CLASS-SCOPED CARD POOL LOOKUP!
  function getRewardCardPool(rarity, shipId = null) {
    return Object.values(CARDS).filter(c => {
      if (c.classId === 'legacy' || c.rarity === 'starter') return false;
      if (rarity && c.rarity !== rarity) return false;
      if (shipId) return c.classId === shipId;
      return c.classId !== 'neutral';
    });
  }

  function rollRewardCards(count = 3, boostRare = false, guaranteeRare = false, shipId = 'aegis') {
    const chosenIds = new Set();
    const result = [];
    let guard = 0;
    while (result.length < count && guard++ < 120) {
      const r = Math.random();
      let rarity = 'common';
      if (guaranteeRare) {
        rarity = 'rare';
      } else if (boostRare) {
        rarity = r < 0.32 ? 'rare' : r < 0.85 ? 'uncommon' : 'common';
      } else {
        rarity = r < 0.10 ? 'rare' : r < 0.48 ? 'uncommon' : 'common';
      }
      let pool = getRewardCardPool(rarity, shipId);
      if (!pool.length) pool = getRewardCardPool(null, shipId);
      if (!pool.length) break;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!chosenIds.has(pick.id)) {
        chosenIds.add(pick.id);
        result.push(createCard(pick.id, false));
      }
    }
    return result;
  }

  function rollNeutralCards(count = 1) {
    const pool = Object.values(CARDS).filter(c => c.classId === 'neutral');
    const copy = pool.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count).map(c => createCard(c.id, false));
  }

  function rollBossRelics(ownedIds, count = 3) {
    const owned = new Set(ownedIds || []);
    const pool = Object.values(RELICS).filter(r => r.rarity === 'boss' && !owned.has(r.id));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  function rollRandomPotion() {
    const list = Object.values(POTIONS);
    return list[Math.floor(Math.random() * list.length)];
  }

  AD.Data = {
    ACTS,
    DIFFICULTIES,
    CLASS_META,
    ULT_KILL_REQ,
    KEYWORDS,
    STATUS_META,
    POTIONS,
    SHIPS,
    RELICS,
    CARDS,
    ENEMIES,
    ENCOUNTERS,
    EVENTS,
    MERCHANT_LINES,
    createCard,
    syncUidSeq,
    getCardDef,
    calcCardDamage,
    getRewardCardPool,
    rollRewardCards,
    rollNeutralCards,
    rollBossRelics,
    rollRandomPotion
  };
})(window.AD = window.AD || {});
