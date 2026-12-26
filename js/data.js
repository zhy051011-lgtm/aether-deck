(function (AD) {
  'use strict';

  const KEYWORDS = {
    block: { name: '护盾', color: '#38bdf8', desc: '优先抵消即将受到的伤害，通常在你的下回合开始时清零。' },
    strength: { name: '火力', color: '#f97316', desc: '使你的每次攻击伤害永久提高对应数值（持续至本场战斗结束）。' },
    vulnerable: { name: '易伤', color: '#f43f5e', desc: '受到的攻击伤害提高 50%（每回合结束减少 1 层）。' },
    weak: { name: '干扰', color: '#c084fc', desc: '造成的攻击伤害降低 25%（每回合结束减少 1 层）。' },
    burn: { name: '灼烧', color: '#fb923c', desc: '回合结束时受到等同于层数的等离子伤害，随后层数减半（向下取整）。' },
    thorns: { name: '反制', color: '#22d3ee', desc: '每次受到敌人直接攻击时，向攻击者反弹等同于层数的伤害。' },
    drone: { name: '僚机', color: '#34d399', desc: '每回合结束时自动向随机敌舰发射脉冲激光，造成等同于层数的伤害。' },
    exhaust: { name: '消耗', color: '#94a3b8', desc: '打出后移入消耗堆，本场战斗不再参与抽牌循环。' },
    combo: { name: '连击', color: '#facc15', desc: '本回合内已打出的卡牌数。单回合打出第 4 张牌立刻触发「星辰谐振」+1 能量！' },
    resonance: { name: '星辰谐振', color: '#fde047', desc: '单回合打出第 4 张牌时爆发的谐振脉冲：立刻回复 +1 能量（每回合限 1 次）。' },
    retain: { name: '保盾', color: '#60a5fa', desc: '下回合开始时最多保留对应数值的未消耗护盾。' },
    doubleTap: { name: '同步', color: '#e879f9', desc: '本回合打出的下一张攻击牌将连续施放两次。' }
  };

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
    thorns: { name: '反制', icon: '◈', color: '#22d3ee', desc: '受击时向攻击者反弹 {v} 点伤害' },
    drone: { name: '僚机', icon: '✦', color: '#34d399', desc: '回合末对随机敌舰造成 {v} 点伤害' },
    shieldDamage: { name: '反冲阵', icon: '❖', color: '#38bdf8', desc: '每次获得护盾对随机敌舰造成 {v} 点伤害' },
    nextAtkBonus: { name: '充能', icon: '▲', color: '#fde047', desc: '本回合下张攻击牌伤害 +{v}' },
    doubleAtk: { name: '同步', icon: '∞', color: '#e879f9', desc: '下 {v} 张攻击牌连续施放两次' },
    retainShield: { name: '保盾', icon: '⬡', color: '#60a5fa', desc: '回合末最多保留 {v} 点护盾' },
    resonanceCore: { name: '星核', icon: '✺', color: '#facc15', desc: '触发星辰谐振时额外抽 {v} 牌并 +1 能量' },
    nextEnergy: { name: '蓄能', icon: '⚡+', color: '#38bdf8', desc: '下回合开始额外获得 +{v} 点能量' },
    burnAura: { name: '聚变炉', icon: '☀', color: '#fb923c', desc: '每回合结束对全体敌舰施加 {v} 层灼烧' },
    attackLaser: { name: '激光阵', icon: '✧', color: '#f43f5e', desc: '每次打出攻击牌额外对随机敌舰造成 {v} 点伤害' }
  };

  // === TACTICAL MODULES (SLAY-THE-SPIRE STYLE POTIONS) ===
  const POTIONS = {
    energy_cell: {
      id: 'energy_cell', name: '星能超频剂', rarity: 'common', color: '#facc15', icon: 'bolt',
      combatOnly: true, target: 'self', vfx: 'buff', price: 42,
      desc: '战斗中使用：立刻回复 <b>+2</b> 点能量。',
      summary: '能量核心超频 · 立即回复 +2 能量'
    },
    aegis_capsule: {
      id: 'aegis_capsule', name: '紧急护盾芯', rarity: 'common', color: '#38bdf8', icon: 'shield',
      combatOnly: true, target: 'self', vfx: 'shield', price: 40,
      desc: '战斗中使用：立刻展开 <b>+15</b> 点高能护盾。',
      summary: '展开应急偏导穹顶 · 获得 +15 护盾'
    },
    thermo_grenade: {
      id: 'thermo_grenade', name: '热核破片弹', rarity: 'uncommon', color: '#fb923c', icon: 'bomb',
      combatOnly: true, target: 'all', vfx: 'orbital', price: 54,
      desc: '战斗中使用：对全体敌舰造成 <b>14</b> 点伤害并施加 <b>4</b> 层灼烧。',
      summary: '投射热核破片 · 全体 14 伤 + 4 灼烧'
    },
    nano_medkit: {
      id: 'nano_medkit', name: '纳米急救液', rarity: 'uncommon', color: '#34d399', icon: 'med',
      combatOnly: false, target: 'self', vfx: 'heal', price: 58,
      desc: '随时可用：立即修复 <b>+18</b> 点舰体生命值。',
      summary: '注入纳米修复集群 · 恢复 +18 生命'
    },
    quantum_disk: {
      id: 'quantum_disk', name: '量子数据盘', rarity: 'common', color: '#818cf8', icon: 'cards',
      combatOnly: true, target: 'self', vfx: 'buff', price: 44,
      desc: '战斗中使用：立刻从牌库抽取 <b>3</b> 张卡牌。',
      summary: '战术超维检索 · 立刻抽 3 张牌'
    },
    breach_emp: {
      id: 'breach_emp', name: '破甲干扰弹', rarity: 'common', color: '#c084fc', icon: 'emp',
      combatOnly: true, target: 'all', vfx: 'emp', price: 46,
      desc: '战斗中使用：对全体敌舰施加 <b>3</b> 层易伤与 <b>2</b> 层干扰。',
      summary: '广域电子压制 · 全体 +3 易伤 +2 干扰'
    },
    antimatter_serum: {
      id: 'antimatter_serum', name: '反物质增幅剂', rarity: 'rare', color: '#f43f5e', icon: 'flame',
      combatOnly: true, target: 'self', vfx: 'buff', price: 68,
      desc: '战斗中使用：本场战斗永久获得 <b>+3</b> 点火力。',
      summary: '武器阵列超载 · 永久获得 +3 火力'
    },
    twin_resonator: {
      id: 'twin_resonator', name: '双星共振芯', rarity: 'rare', color: '#e879f9', icon: 'sync',
      combatOnly: true, target: 'self', vfx: 'buff', price: 66,
      desc: '战斗中使用：本回合你打出的下一张攻击牌连续施放 <b>两次</b>。',
      summary: '双频火控同步 · 下张攻击牌施放两次'
    }
  };

  const SHIPS = [
    {
      id: 'aegis',
      name: '天枢级 · 拦截舰',
      code: 'AEGIS-IX',
      role: '连击谐振',
      hp: 80,
      energy: 3,
      relicId: 'star_core',
      starterPotion: 'quantum_disk',
      color: '#38bdf8',
      accent: '#818cf8',
      ratings: { atk: 78, def: 72, tempo: 95 },
      desc: '高机动均衡舰体，自带 0 费抽牌与易伤破甲，擅长单回合高频出牌引爆「星辰谐振」。',
      deck: [
        'pulse_shot', 'pulse_shot', 'pulse_shot', 'pulse_shot',
        'deflect_shield', 'deflect_shield', 'deflect_shield', 'deflect_shield',
        'quantum_slash', 'warp_shift'
      ]
    },
    {
      id: 'helios',
      name: '炎阳级 · 强袭舰',
      code: 'HELIOS-V',
      role: '灼烧爆发',
      hp: 74,
      energy: 3,
      relicId: 'thermal_reactor',
      starterPotion: 'thermo_grenade',
      color: '#fb923c',
      accent: '#f43f5e',
      ratings: { atk: 96, def: 58, tempo: 76 },
      desc: '搭载等离子热核阵列，开局灼烧全场敌舰，擅长热核爆燃与高火力速杀。',
      deck: [
        'pulse_shot', 'pulse_shot', 'pulse_shot', 'pulse_shot',
        'deflect_shield', 'deflect_shield', 'deflect_shield',
        'plasma_bolt', 'plasma_bolt', 'ion_storm'
      ]
    },
    {
      id: 'bastion',
      name: '壁垒级 · 巡洋舰',
      code: 'BASTION-II',
      role: '重盾反击',
      hp: 92,
      energy: 3,
      relicId: 'cryo_barrier',
      starterPotion: 'aegis_capsule',
      color: '#2dd4bf',
      accent: '#38bdf8',
      ratings: { atk: 68, def: 98, tempo: 66 },
      desc: '拥有持久化偏导力场与反制甲板，能将厚重护盾直接转化为毁灭性动能反击。',
      deck: [
        'pulse_shot', 'pulse_shot', 'pulse_shot',
        'deflect_shield', 'deflect_shield', 'deflect_shield', 'deflect_shield',
        'kinetic_slam', 'counter_matrix', 'quantum_slash'
      ]
    }
  ];

  const RELICS = {
    star_core: {
      id: 'star_core', name: '星核电池', rarity: 'starter', icon: 'core', color: '#38bdf8',
      desc: '每场战斗开始获得 6 护盾，第 1 回合额外抽 1 张牌。'
    },
    thermal_reactor: {
      id: 'thermal_reactor', name: '炽热反应堆', rarity: 'starter', icon: 'flame', color: '#fb923c',
      desc: '战斗开始时，所有敌人立刻获得 4 层「灼烧」。'
    },
    cryo_barrier: {
      id: 'cryo_barrier', name: '绝对零度盾', rarity: 'starter', icon: 'hex', color: '#2dd4bf',
      desc: '回合结束时，保留最多 10 点未被击破的护盾到下回合。'
    },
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
      desc: '每场战斗胜利后，自动修复 8 点舰体生命值。'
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
      desc: '战斗胜利获得的星币数量提升 40%。'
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
      desc: '每场战斗首次生命值降至 45% 以下时，立刻获得 18 点护盾。'
    },
    // === 6 LEGENDARY BOSS RELICS (Chosen after clearing Act 1 / 2 / 3 Boss!) ===
    antimatter_reactor: {
      id: 'antimatter_reactor', name: '反物质反应炉', rarity: 'boss', icon: 'reactor', color: '#facc15',
      desc: '【大关核心】每回合最大能量上限永久 +1！'
    },
    hyper_astrolabe: {
      id: 'hyper_astrolabe', name: '超维战术星盘', rarity: 'boss', icon: 'astrolabe', color: '#38bdf8',
      desc: '【大关核心】每回合抽牌数永久 +1，且每场战斗开始获得 10 点护盾。'
    },
    void_siphon: {
      id: 'void_siphon', name: '星渊吞噬核心', rarity: 'boss', icon: 'crown', color: '#f43f5e',
      desc: '【大关核心】所有攻击伤害永久 +25%，且每击毁 1 艘敌舰恢复 6 点生命。'
    },
    perpetual_matrix: {
      id: 'perpetual_matrix', name: '永动机能矩阵', rarity: 'boss', icon: 'nova', color: '#fde047',
      desc: '【大关核心】「星辰谐振」仅需单回合 3 张牌即可触发（原 4 张），触发时额外抽 1 牌！'
    },
    stellar_forge: {
      id: 'stellar_forge', name: '恒星锻炉', rarity: 'boss', icon: 'flame', color: '#fb923c',
      desc: '【大关核心】每回合开始自动获得 +1 点火力与 +5 点护盾。'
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
      if (cardDef && cardDef.resonanceDouble && state.resonanceTriggeredThisTurn) {
        dmg *= 2;
      }
      if (state.hasRelic && state.hasRelic('void_siphon')) {
        dmg = Math.round(dmg * 1.25);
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

  const CARDS = {
    // === STARTER ===
    pulse_shot: {
      id: 'pulse_shot', name: '脉冲射击', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'laser', vfx: 'laser', keywords: [],
      castTag: '脉冲光束精准点射',
      base: { cost: 1, dmg: 6 },
      upgraded: { dmg: 9 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害。`
    },
    deflect_shield: {
      id: 'deflect_shield', name: '偏导护盾', type: 'skill', rarity: 'starter',
      target: 'self', art: 'shield', vfx: 'shield', keywords: ['block'],
      castTag: '展开六边形偏导力场',
      base: { cost: 1, block: 5 },
      upgraded: { block: 8 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}。`
    },
    quantum_slash: {
      id: 'quantum_slash', name: '量子斩击', type: 'attack', rarity: 'starter',
      target: 'enemy', art: 'slash', vfx: 'slash', keywords: ['vulnerable'],
      castTag: '高能光刃切裂敌舰护甲',
      base: { cost: 1, dmg: 7, vuln: 2 },
      upgraded: { dmg: 10, vuln: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害，施加 <b>${d.vuln}</b> 层${kw('vulnerable')}。`
    },
    warp_shift: {
      id: 'warp_shift', name: '引擎跃迁', type: 'skill', rarity: 'starter',
      target: 'self', art: 'warp', vfx: 'warp', keywords: ['block'],
      castTag: '短距曲速机动并补充战术手牌',
      base: { cost: 0, block: 3, draw: 1 },
      upgraded: { block: 5, draw: 2 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },

    // === COMBO & TEMPO ===
    zero_shot: {
      id: 'zero_shot', name: '零点快射', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'rapid', vfx: 'rapid', keywords: ['combo'],
      castTag: '零能耗高频速射压制',
      base: { cost: 0, dmg: 4, comboReq: 2, comboBonus: 5 },
      upgraded: { dmg: 6, comboBonus: 7 },
      desc: (d, s, t) => {
        const val = calcCardDamage(d.dmg, s, t, d);
        const active = s && s.cardsPlayedThisTurn >= d.comboReq;
        return `造成 ${numTag(val, d.dmg)} 点伤害。<br><span class="${active ? 'kw-active' : 'kw-dim'}">${kw('combo')}≥${d.comboReq}：额外 +${d.comboBonus} 伤害。</span>`;
      }
    },
    photon_flurry: {
      id: 'photon_flurry', name: '光子连斩', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'flurry', vfx: 'slash', keywords: ['combo'],
      castTag: '多重交叉光刃连环劈斩',
      base: { cost: 1, dmg: 4, hits: 2, comboReq: 3, comboHits: 3 },
      upgraded: { dmg: 5, hits: 2, comboHits: 3 },
      desc: (d, s, t) => {
        const hits = (s && s.cardsPlayedThisTurn >= d.comboReq) ? d.comboHits : d.hits;
        const val = calcCardDamage(d.dmg, s, t, d);
        return `造成 ${numTag(val, d.dmg)} × <b>${hits}</b> 次伤害。<br><span class="${hits > d.hits ? 'kw-active' : 'kw-dim'}">${kw('combo')}≥${d.comboReq}：改为 ${d.comboHits} 连击。</span>`;
      }
    },
    overclock_matrix: {
      id: 'overclock_matrix', name: '超频矩阵', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'overclock', vfx: 'buff', keywords: ['exhaust'],
      castTag: '反应堆超频 · 涌入充沛星能',
      base: { cost: 1, energy: 2, draw: 1, exhaust: true },
      upgraded: { cost: 0, energy: 2, draw: 1, exhaust: true },
      desc: (d) => `获得 <span class="num-energy">+${d.energy}</span> 能量，抽 <b>${d.draw}</b> 张牌。${kw('exhaust')}。`
    },
    warp_reload: {
      id: 'warp_reload', name: '曲速装填', type: 'skill', rarity: 'common',
      target: 'self', art: 'reload', vfx: 'warp', keywords: [],
      castTag: '弹药仓快速装填并蓄能主炮',
      base: { cost: 1, draw: 2, nextAtkBonus: 4 },
      upgraded: { draw: 3, nextAtkBonus: 6 },
      desc: (d) => `抽 <b>${d.draw}</b> 张牌。本回合下张攻击牌伤害 <span class="num-up">+${d.nextAtkBonus}</span>。`
    },
    nova_salvo: {
      id: 'nova_salvo', name: '终极齐射', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'salvo', vfx: 'heavy', keywords: ['combo'],
      castTag: '汇聚本回合连击势能 · 全舰齐射',
      base: { cost: 2, dmg: 7, scalePerCard: 4 },
      upgraded: { dmg: 10, scalePerCard: 5 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害（本回合每打过 1 牌 <b>+${d.scalePerCard}</b>）。`
    },
    phase_blink: {
      id: 'phase_blink', name: '相位折跃', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'blink', vfx: 'warp', keywords: ['exhaust'],
      castTag: '零点相位折跃 · 抢占战术先机',
      base: { cost: 0, energy: 1, draw: 1, exhaust: true },
      upgraded: { energy: 1, draw: 2, exhaust: true },
      desc: (d) => `获得 <span class="num-energy">+${d.energy}</span> 能量，抽 <b>${d.draw}</b> 张牌。${kw('exhaust')}。`
    },
    twin_sync: {
      id: 'twin_sync', name: '双星同步', type: 'skill', rarity: 'rare',
      target: 'self', art: 'sync', vfx: 'buff', keywords: ['doubleTap'],
      castTag: '双联武器火控量子同步锁定',
      base: { cost: 1, doubleAtk: 1 },
      upgraded: { cost: 0, doubleAtk: 1 },
      desc: (d) => `本回合下 <b>${d.doubleAtk}</b> 张攻击牌触发${kw('doubleTap')}，连续施放 <b>两次</b>。`
    },
    star_resonance: {
      id: 'star_resonance', name: '星核共鸣', type: 'power', rarity: 'rare',
      target: 'self', art: 'resonance', vfx: 'power', keywords: ['resonance'],
      castTag: '激活永久核心协议 · 星辰共鸣',
      base: { cost: 1, resonanceCore: 1 },
      upgraded: { cost: 1, resonanceCore: 2 },
      desc: (d) => `能力：触发${kw('resonance')}时额外抽 <b>${d.resonanceCore}</b> 牌并 <span class="num-energy">+1</span> 能量。`
    },
    dark_blade: {
      id: 'dark_blade', name: '暗物质刃', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'blade', vfx: 'darkslash', keywords: [],
      castTag: '暗物质裂空斩 · 击杀收割回能',
      base: { cost: 2, dmg: 15, killEnergy: 2, killDraw: 2 },
      upgraded: { dmg: 20, killEnergy: 2, killDraw: 2 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害。若斩杀目标，回复 <span class="num-energy">${d.killEnergy}</span> 能量并抽 <b>${d.killDraw}</b> 牌。`
    },

    // === SHIELD & COUNTER ===
    aegis_dome: {
      id: 'aegis_dome', name: '穹顶力场', type: 'skill', rarity: 'common',
      target: 'self', art: 'dome', vfx: 'shield', keywords: ['block'],
      castTag: '展开重型多维防御穹顶',
      base: { cost: 2, block: 14 },
      upgraded: { block: 19 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> 点${kw('block')}。`
    },
    kinetic_slam: {
      id: 'kinetic_slam', name: '动能反冲', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'slam', vfx: 'heavy', keywords: ['block'],
      castTag: '将护盾势能倾泻为毁灭冲击波',
      base: { cost: 1, dmg: 0, fromBlock: true },
      upgraded: { cost: 0, dmg: 0, fromBlock: true },
      desc: (d, s, t) => `造成等同于当前${kw('block')}值的伤害（当前 ${numTag(calcCardDamage(0, s, t, d), 0)} 点）。`
    },
    counter_matrix: {
      id: 'counter_matrix', name: '反制矩阵', type: 'skill', rarity: 'common',
      target: 'self', art: 'thorns', vfx: 'shield', keywords: ['block', 'thorns'],
      castTag: '部署荆棘反射装甲阵列',
      base: { cost: 1, block: 6, thorns: 3 },
      upgraded: { block: 9, thorns: 5 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，获得 <b>${d.thorns}</b> 层${kw('thorns')}。`
    },
    reactive_armor: {
      id: 'reactive_armor', name: '反射护甲', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'armor', vfx: 'power', keywords: ['block'],
      castTag: '装配永久协议 · 护盾反冲炮台',
      base: { cost: 1, shieldDamage: 4 },
      upgraded: { shieldDamage: 6 },
      desc: (d) => `能力：每次获得${kw('block')}时，对随机敌舰发射反冲光束造成 <b>${d.shieldDamage}</b> 伤。`
    },
    quantum_stabilize: {
      id: 'quantum_stabilize', name: '量子稳压', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'stabilize', vfx: 'shield', keywords: ['block', 'retain'],
      castTag: '锁定力场稳压器 · 跨回合保盾',
      base: { cost: 1, block: 8, retainShield: 10 },
      upgraded: { block: 11, retainShield: 15 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，本场战斗每回合${kw('retain')}至多 <b>${d.retainShield}</b> 点。`
    },
    emp_pulse: {
      id: 'emp_pulse', name: '电磁震荡', type: 'attack', rarity: 'uncommon',
      target: 'all', art: 'emp', vfx: 'emp', keywords: ['block', 'weak'],
      castTag: '引爆广域 EMP 冲击波瘫痪敌阵',
      base: { cost: 2, block: 9, dmg: 7, weak: 2 },
      upgraded: { block: 12, dmg: 10, weak: 3 },
      desc: (d, s) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，对全体造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤并施加 <b>${d.weak}</b> 层${kw('weak')}。`
    },
    vector_veil: {
      id: 'vector_veil', name: '矢量护幕', type: 'skill', rarity: 'common',
      target: 'enemy', art: 'veil', vfx: 'emp', keywords: ['block', 'weak'],
      castTag: '展开干扰护幕并压制目标火力',
      base: { cost: 1, block: 7, weak: 2 },
      upgraded: { block: 10, weak: 3 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，对目标施加 <b>${d.weak}</b> 层${kw('weak')}。`
    },
    tactical_scan: {
      id: 'tactical_scan', name: '预判扫描', type: 'skill', rarity: 'common',
      target: 'self', art: 'scan', vfx: 'shield', keywords: ['block'],
      castTag: '深空雷达预判弹道 · 稳防补牌',
      base: { cost: 1, block: 5, draw: 2 },
      upgraded: { block: 8, draw: 2 },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 张牌。`
    },

    // === BURN & OVERCLOCK ===
    plasma_bolt: {
      id: 'plasma_bolt', name: '等离子弹', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'plasma', vfx: 'plasma', keywords: ['burn'],
      castTag: '抛射炽热等离子火球引燃船体',
      base: { cost: 1, dmg: 5, burn: 4 },
      upgraded: { dmg: 7, burn: 6 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点伤害，施加 <b>${d.burn}</b> 层${kw('burn')}。`
    },
    thermo_detonate: {
      id: 'thermo_detonate', name: '热核爆燃', type: 'skill', rarity: 'rare',
      target: 'enemy', art: 'detonate', vfx: 'detonate', keywords: ['burn'],
      castTag: '引爆目标体内热核链式反应！',
      base: { cost: 2, doubleBurn: true, triggerBurn: true },
      upgraded: { cost: 1, doubleBurn: true, triggerBurn: true },
      desc: () => `使目标的${kw('burn')}层数 <b>翻倍</b>，并立即引爆一次全额灼烧伤害！`
    },
    firepower_surge: {
      id: 'firepower_surge', name: '火力过载', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'surge', vfx: 'power', keywords: ['strength'],
      castTag: '永久解除火控输出上限',
      base: { cost: 1, strength: 2 },
      upgraded: { strength: 3 },
      desc: (d) => `能力：本场战斗永久获得 <b>+${d.strength}</b> 点${kw('strength')}。`
    },
    orbital_strike: {
      id: 'orbital_strike', name: '轨道轰炸', type: 'attack', rarity: 'uncommon',
      target: 'all', art: 'orbital', vfx: 'orbital', keywords: ['burn'],
      castTag: '锁定天基坐标 · 轨道光柱天降洗地！',
      base: { cost: 2, dmg: 10, burn: 4 },
      upgraded: { dmg: 14, burn: 6 },
      desc: (d, s) => `对全体敌舰造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤并施加 <b>${d.burn}</b> 层${kw('burn')}。`
    },
    swarm_drones: {
      id: 'swarm_drones', name: '蜂群僚机', type: 'power', rarity: 'uncommon',
      target: 'self', art: 'drone', vfx: 'drone', keywords: ['drone'],
      castTag: '弹射自主战斗僚机编队入轨',
      base: { cost: 1, drone: 5 },
      upgraded: { drone: 8 },
      desc: (d) => `能力：部署${kw('drone')}，每回合结束对随机敌舰造成 <b>${d.drone}</b> 点激光伤害。`
    },
    fusion_beam: {
      id: 'fusion_beam', name: '聚变主炮', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'beam', vfx: 'beam', keywords: ['vulnerable'],
      castTag: '恒星聚变主炮满载蓄能 · 贯星轰击！',
      base: { cost: 3, dmg: 26, vuln: 2 },
      upgraded: { dmg: 34, vuln: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 点毁灭伤害，施加 <b>${d.vuln}</b> 层${kw('vulnerable')}。`
    },

    // === TACTICAL / UTILITY ===
    ion_storm: {
      id: 'ion_storm', name: '离子风暴', type: 'attack', rarity: 'common',
      target: 'all', art: 'storm', vfx: 'lightning', keywords: [],
      castTag: '释放高压链式离子电弧横扫全场',
      base: { cost: 1, dmg: 8 },
      upgraded: { dmg: 12 },
      desc: (d, s) => `对全体敌舰造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 点电弧伤害。`
    },
    shield_lance: {
      id: 'shield_lance', name: '破盾光矛', type: 'attack', rarity: 'common',
      target: 'enemy', art: 'lance', vfx: 'lance', keywords: [],
      castTag: '高穿甲光矛直刺敌舰力场弱点',
      base: { cost: 1, dmg: 8, shieldBreaker: 9 },
      upgraded: { dmg: 11, shieldBreaker: 13 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤害。若目标有护盾，额外 <b>+${d.shieldBreaker}</b> 伤。`
    },
    singularity: {
      id: 'singularity', name: '奇点坍缩', type: 'attack', rarity: 'rare',
      target: 'all', art: 'blackhole', vfx: 'singularity', keywords: ['vulnerable', 'weak', 'exhaust'],
      castTag: '在敌阵中央展开人造微型黑洞！',
      base: { cost: 2, dmg: 13, vuln: 2, weak: 2, exhaust: true },
      upgraded: { dmg: 18, vuln: 3, weak: 3, exhaust: true },
      desc: (d, s) => `对全体造成 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤，施加 <b>${d.vuln}</b> ${kw('vulnerable')}与 <b>${d.weak}</b> ${kw('weak')}。${kw('exhaust')}。`
    },
    nano_repair: {
      id: 'nano_repair', name: '纳米修复', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'heal', vfx: 'heal', keywords: ['exhaust'],
      castTag: '释放船体修复纳米蜂群重构装甲',
      base: { cost: 1, heal: 8, block: 4, exhaust: true },
      upgraded: { heal: 12, block: 6, exhaust: true },
      desc: (d) => `恢复 <span class="num-heal">${d.heal}</span> 生命，获得 <span class="num-shield">${d.block}</span> ${kw('block')}。${kw('exhaust')}。`
    },
    coolant_purge: {
      id: 'coolant_purge', name: '紧急冷却', type: 'skill', rarity: 'common',
      target: 'self', art: 'coolant', vfx: 'shield', keywords: ['block', 'exhaust'],
      castTag: '排放液氮冷却幕 · 净化负面状态',
      base: { cost: 0, block: 6, cleanse: true, draw: 1, exhaust: true },
      upgraded: { block: 9, cleanse: true, draw: 1, exhaust: true },
      desc: (d) => `清除自身干扰、易伤与灼烧，获得 <span class="num-shield">${d.block}</span> ${kw('block')}并抽 <b>${d.draw}</b> 牌。${kw('exhaust')}。`
    },

    // === 10 NEW LATE-GAME EXPANSION CARDS (Total 42 Cards!) ===
    supernova_burst: {
      id: 'supernova_burst', name: '超新星爆发', type: 'attack', rarity: 'rare',
      target: 'all', art: 'supernova', vfx: 'orbital', keywords: ['burn', 'resonance'],
      castTag: '引爆恒星内核 · 谐振状态下伤害翻倍！',
      base: { cost: 2, dmg: 16, burn: 5, resonanceDouble: true },
      upgraded: { dmg: 22, burn: 7, resonanceDouble: true },
      desc: (d, s) => {
        const active = s && s.resonanceTriggeredThisTurn;
        return `全体 ${numTag(calcCardDamage(d.dmg, s, null, d), d.dmg)} 伤与 <b>${d.burn}</b> ${kw('burn')}。<br><span class="${active ? 'kw-active' : 'kw-dim'}">已触发${kw('resonance')}：伤害翻倍！</span>`;
      }
    },
    time_stasis: {
      id: 'time_stasis', name: '时间静止', type: 'skill', rarity: 'rare',
      target: 'self', art: 'stasis', vfx: 'warp', keywords: ['block', 'exhaust'],
      castTag: '冻结局部时间流 · 跨回合蓄能爆发',
      base: { cost: 2, block: 18, nextEnergy: 2, draw: 2, exhaust: true },
      upgraded: { block: 24, nextEnergy: 2, draw: 3, exhaust: true },
      desc: (d) => `获得 <span class="num-shield">${d.block}</span> ${kw('block')}，抽 <b>${d.draw}</b> 牌，下回合开始 <span class="num-energy">+${d.nextEnergy}</span> 能量。${kw('exhaust')}。`
    },
    infinite_barrage: {
      id: 'infinite_barrage', name: '无限连射', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'barrage', vfx: 'rapid', keywords: ['block'],
      castTag: '高射速攻防一体机炮连射',
      base: { cost: 1, dmg: 5, hits: 3, onHitBlock: 2 },
      upgraded: { dmg: 7, hits: 3, onHitBlock: 3 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 伤，每次命中获得 <span class="num-shield">${d.onHitBlock}</span> ${kw('block')}。`
    },
    gravity_cannon: {
      id: 'gravity_cannon', name: '引力坍缩炮', type: 'attack', rarity: 'uncommon',
      target: 'enemy', art: 'gravity', vfx: 'singularity', keywords: ['vulnerable', 'weak'],
      castTag: '压缩重引力束彻底瓦解敌舰装甲与火控',
      base: { cost: 2, dmg: 16, vuln: 3, weak: 3 },
      upgraded: { dmg: 22, vuln: 4, weak: 4 },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，施加 <b>${d.vuln}</b> ${kw('vulnerable')}与 <b>${d.weak}</b> ${kw('weak')}。`
    },
    shield_overdrive: {
      id: 'shield_overdrive', name: '星盾过载', type: 'skill', rarity: 'rare',
      target: 'self', art: 'overdrive', vfx: 'shield', keywords: ['block', 'exhaust'],
      castTag: '力场发生器过载 · 当前护盾瞬时翻倍！',
      base: { cost: 1, doubleBlock: true, exhaust: true },
      upgraded: { cost: 1, doubleBlock: true, exhaust: false },
      desc: (d) => `使你当前的${kw('block')}值立刻 <b>翻倍</b>！${d.exhaust ? kw('exhaust') + '。' : '<span class="num-up">不消耗</span>。'}`
    },
    fusion_furnace: {
      id: 'fusion_furnace', name: '热核聚变炉', type: 'power', rarity: 'rare',
      target: 'self', art: 'furnace', vfx: 'power', keywords: ['burn'],
      castTag: '展开全舰辐射聚变炉 · 持续焚烧敌阵',
      base: { cost: 2, burnAura: 4 },
      upgraded: { cost: 2, burnAura: 6 },
      desc: (d) => `能力：每回合结束时对全体敌舰施加 <b>${d.burnAura}</b> 层${kw('burn')}。`
    },
    photon_surge: {
      id: 'photon_surge', name: '光子过载', type: 'skill', rarity: 'uncommon',
      target: 'self', art: 'photon', vfx: 'buff', keywords: ['exhaust'],
      castTag: '零能耗高能光子泵 · 爆发过牌回能',
      base: { cost: 0, draw: 2, energy: 1, exhaust: true },
      upgraded: { cost: 0, draw: 3, energy: 1, exhaust: true },
      desc: (d) => `抽 <b>${d.draw}</b> 张牌，获得 <span class="num-energy">+${d.energy}</span> 能量。${kw('exhaust')}。`
    },
    orbital_laser_grid: {
      id: 'orbital_laser_grid', name: '轨道激光阵', type: 'power', rarity: 'rare',
      target: 'self', art: 'lasergrid', vfx: 'power', keywords: [],
      castTag: '联动天基激光卫星 · 攻击即触发追击！',
      base: { cost: 2, attackLaser: 4 },
      upgraded: { cost: 1, attackLaser: 5 },
      desc: (d) => `能力：每当你打出 1 张攻击牌，额外对随机敌舰造成 <b>${d.attackLaser}</b> 点激光伤害。`
    },
    dark_siphon: {
      id: 'dark_siphon', name: '暗能虹吸', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'siphon', vfx: 'darkslash', keywords: ['exhaust'],
      castTag: '撕裂敌舰核心并汲取生命修复船体',
      base: { cost: 2, dmg: 15, lifesteal: 0.5, exhaust: true },
      upgraded: { dmg: 22, lifesteal: 0.5, exhaust: true },
      desc: (d, s, t) => `造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} 伤，恢复等同于造成生命伤害 <b>50%</b> 的生命。${kw('exhaust')}。`
    },
    omega_salvo: {
      id: 'omega_salvo', name: '欧米茄齐射', type: 'attack', rarity: 'rare',
      target: 'enemy', art: 'omega', vfx: 'beam', keywords: [],
      castTag: '全武器阵列齐射 · 四重贯星毁灭打击！',
      base: { cost: 3, dmg: 10, hits: 4 },
      upgraded: { dmg: 13, hits: 4 },
      desc: (d, s, t) => `连续倾泻四重主炮，造成 ${numTag(calcCardDamage(d.dmg, s, t, d), d.dmg)} × <b>${d.hits}</b> 次毁灭伤害！`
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
    const raw = CARDS[id];
    const merged = Object.assign({}, raw, raw.base, isUp ? raw.upgraded : {});
    merged.upgraded = isUp;
    merged.displayName = isUp ? raw.name + '+' : raw.name;
    return merged;
  }

  // === ENEMIES ===
  const ENEMIES = {
    scout_drone: {
      id: 'scout_drone', name: '星蚀侦察机', maxHp: 28, shape: 'dart', scale: 0.85,
      color: '#fb7185', accent: '#fda4af',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attack', value: 7, label: '脉冲扫射', vfx: 'laser' };
        if (mod === 1) return { type: 'attackBlock', value: 5, block: 5, label: '机动掩护', vfx: 'laser' };
        return { type: 'buff', status: 'strength', statusVal: 2, label: '火控校准' };
      }
    },
    corsair_raider: {
      id: 'corsair_raider', name: '掠星突击艇', maxHp: 38, shape: 'raider', scale: 0.96,
      color: '#f97316', accent: '#fdba74',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 4, hits: 2, label: '双联速射', vfx: 'rapid' };
        if (mod === 1) return { type: 'attackDebuff', value: 7, status: 'vulnerable', statusVal: 2, label: '破甲导弹', vfx: 'plasma' };
        return { type: 'attack', value: 11, label: '引擎冲撞', vfx: 'heavy' };
      }
    },
    shield_sentinel: {
      id: 'shield_sentinel', name: '晶壁护卫舰', maxHp: 44, shape: 'sentinel', scale: 1.0,
      color: '#38bdf8', accent: '#7dd3fc',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'block', block: 12, label: '晶壁力场展开' };
        if (mod === 1) return { type: 'attack', value: 10, label: '磁轨狙击', vfx: 'heavy' };
        return { type: 'attackBlock', value: 7, block: 8, label: '壁垒推进', vfx: 'laser' };
      }
    },
    jammer_probe: {
      id: 'jammer_probe', name: '幽影干扰器', maxHp: 32, shape: 'orb', scale: 0.88,
      color: '#c084fc', accent: '#e9d5ff',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'debuff', status: 'weak', statusVal: 2, block: 6, label: '全频干扰脉冲' };
        if (mod === 1) return { type: 'attack', value: 9, label: '幽能射线', vfx: 'emp' };
        return { type: 'debuff', status: 'vulnerable', statusVal: 2, block: 6, label: '护盾解离波' };
      }
    },
    plasma_destroyer: {
      id: 'plasma_destroyer', name: '炽炎驱逐舰', maxHp: 58, shape: 'destroyer', scale: 1.1,
      color: '#ef4444', accent: '#fb923c',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackDebuff', value: 10, status: 'burn', statusVal: 4, label: '等离子火球', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 3, block: 8, label: '反应堆超载' };
        return { type: 'multiAttack', value: 7, hits: 2, label: '双炮齐射', vfx: 'heavy' };
      }
    },
    phantom_assassin: {
      id: 'phantom_assassin', name: '暗星潜猎舰', maxHp: 50, shape: 'blade', scale: 1.02,
      color: '#e879f9', accent: '#f472b6',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 5, hits: 3, label: '相位三连斩', vfx: 'slash' };
        if (mod === 1) return { type: 'block', block: 14, label: '光学隐身护幕' };
        return { type: 'attack', value: 17, label: '暗影奇袭', vfx: 'darkslash' };
      }
    },
    elite_valkyrie: {
      id: 'elite_valkyrie', name: '「审判者」重装战巡', maxHp: 96, shape: 'cruiser', scale: 1.25, elite: true,
      color: '#f43f5e', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackBlock', value: 11, block: 12, label: '轨道压制炮', vfx: 'heavy' };
        if (mod === 1) return { type: 'debuff', status: 'vulnerable', statusVal: 2, status2: 'weak', statusVal2: 2, label: '全舰战术锁定' };
        if (mod === 2) return { type: 'multiAttack', value: 7, hits: 3, label: '审判毁灭弹幕', vfx: 'rapid' };
        return { type: 'buff', status: 'strength', statusVal: 3, block: 14, label: '重装战甲充能' };
      }
    },
    elite_prism: {
      id: 'elite_prism', name: '「超星棱镜」重构体', maxHp: 88, shape: 'prism', scale: 1.22, elite: true,
      color: '#38bdf8', accent: '#c084fc',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackDebuff', value: 13, status: 'burn', statusVal: 5, label: '折光灼射', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'thorns', statusVal: 3, block: 16, label: '反射晶格展开' };
        return { type: 'attack', value: 21, label: '伽马聚焦主炮', vfx: 'beam' };
      }
    },
    void_drone: {
      id: 'void_drone', name: '虚空浮游炮', maxHp: 26, shape: 'orb', scale: 0.78,
      color: '#a855f7', accent: '#38bdf8',
      plan: (e, turn) => {
        if (turn % 2 === 1) return { type: 'attack', value: 7, label: '虚空点射', vfx: 'laser' };
        return { type: 'debuff', status: 'weak', statusVal: 1, block: 8, label: '重力牵引波' };
      }
    },
    void_leviathan: {
      id: 'void_leviathan', name: '星渊母舰 · 虚空利维坦', maxHp: 175, shape: 'boss', scale: 1.48, boss: true, act: 1,
      color: '#a855f7', accent: '#f43f5e',
      plan: (e, turn, combat) => {
        const aliveOthers = combat ? combat.enemies.filter(x => x.hp > 0 && x !== e).length : 0;
        if (turn === 1 || (turn % 4 === 1 && aliveOthers === 0)) {
          return { type: 'summon', summonId: 'void_drone', block: 16, label: '虚空裂隙 · 释放浮游炮' };
        }
        const mod = turn % 4;
        if (mod === 2) return { type: 'multiAttack', value: 6, hits: 3, label: '星渊三联齐射', vfx: 'rapid' };
        if (mod === 3) return { type: 'charge', block: 18, status: 'strength', statusVal: 3, label: '超新星主炮蓄能' };
        return { type: 'attack', value: 26, label: '湮灭星核主炮！', vfx: 'beam' };
      }
    },

    // === ACT 2 ENEMIES & BOSS (炽熔星云) ===
    magma_gunship: {
      id: 'magma_gunship', name: '熔核重炮艇', maxHp: 78, sprite: 'magma_gunship', scale: 1.08, act: 2,
      color: '#fb923c', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackDebuff', value: 13, status: 'burn', statusVal: 5, label: '熔岩轰击', vfx: 'plasma' };
        if (mod === 1) return { type: 'multiAttack', value: 8, hits: 2, label: '双联热核炮', vfx: 'heavy' };
        return { type: 'buff', status: 'strength', statusVal: 3, block: 14, label: '锅炉过载加压' };
      }
    },
    gravity_binder: {
      id: 'gravity_binder', name: '引力束缚舰', maxHp: 84, sprite: 'gravity_binder', scale: 1.06, act: 2,
      color: '#a855f7', accent: '#38bdf8',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'debuff', status: 'weak', statusVal: 2, status2: 'vulnerable', statusVal2: 2, block: 14, label: '重力奇点锁链' };
        if (mod === 1) return { type: 'attack', value: 18, label: '引力挤压波', vfx: 'emp' };
        return { type: 'attackBlock', value: 12, block: 14, label: '曲率壁垒推进', vfx: 'laser' };
      }
    },
    pulse_interceptor: {
      id: 'pulse_interceptor', name: '超频突袭编队', maxHp: 64, sprite: 'phantom_assassin', scale: 0.96, act: 2,
      color: '#f472b6', accent: '#fde047',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 6, hits: 3, label: '超频三连射', vfx: 'rapid' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 3, block: 10, label: '神经超频同步' };
        return { type: 'attack', value: 19, label: '穿甲斩击', vfx: 'slash' };
      }
    },
    elite_crimson_arbiter: {
      id: 'elite_crimson_arbiter', name: '「赤焰裁决者」重巡', maxHp: 152, sprite: 'elite_valkyrie', scale: 1.28, elite: true, act: 2,
      color: '#f97316', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackDebuff', value: 16, status: 'burn', statusVal: 6, label: '烈阳裁决炮', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 3, block: 22, label: '赤焰战甲超载' };
        if (mod === 2) return { type: 'multiAttack', value: 9, hits: 3, label: '炙热轨道弹幕', vfx: 'heavy' };
        return { type: 'attackBlock', value: 18, block: 18, label: '重装冲锋齐射', vfx: 'heavy' };
      }
    },
    solar_devourer: {
      id: 'solar_devourer', name: '二幕霸主 · 恒星吞噬者', maxHp: 268, sprite: 'solar_devourer', scale: 1.5, boss: true, act: 2,
      color: '#fb923c', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackDebuff', value: 16, status: 'burn', statusVal: 7, label: '耀斑焚世射线', vfx: 'plasma' };
        if (mod === 1) return { type: 'buff', status: 'thorns', statusVal: 4, block: 28, label: '日冕反制穹顶' };
        if (mod === 2) return { type: 'multiAttack', value: 9, hits: 3, label: '三重恒星烈焰', vfx: 'heavy' };
        return { type: 'attack', value: 34, label: '恒星坍缩巨炮！', vfx: 'beam' };
      }
    },

    // === ACT 3 ENEMIES & BOSS (熵灭深渊) ===
    darkmatter_dreadnought: {
      id: 'darkmatter_dreadnought', name: '暗物质歼星舰', maxHp: 132, sprite: 'darkmatter_dreadnought', scale: 1.15, act: 3,
      color: '#a855f7', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'attackBlock', value: 18, block: 20, label: '暗物质重炮压制', vfx: 'heavy' };
        if (mod === 1) return { type: 'buff', status: 'strength', statusVal: 4, block: 16, label: '暗能矩阵扩增' };
        return { type: 'multiAttack', value: 10, hits: 3, label: '熵灭三连主炮', vfx: 'beam' };
      }
    },
    chrono_anomaly: {
      id: 'chrono_anomaly', name: '时间畸变体', maxHp: 112, sprite: 'jammer_probe', scale: 1.05, act: 3,
      color: '#e879f9', accent: '#38bdf8',
      plan: (e, turn) => {
        const mod = (turn - 1) % 3;
        if (mod === 0) return { type: 'multiAttack', value: 6, hits: 4, label: '时空回响四连击', vfx: 'slash' };
        if (mod === 1) return { type: 'debuff', status: 'weak', statusVal: 3, status2: 'vulnerable', statusVal2: 2, block: 18, label: '时间轴错位干扰' };
        return { type: 'buff', status: 'thorns', statusVal: 4, block: 20, label: '因果镜面护盾' };
      }
    },
    elite_abyssal_archon: {
      id: 'elite_abyssal_archon', name: '「深渊仲裁官」泰坦', maxHp: 215, sprite: 'darkmatter_dreadnought', scale: 1.32, elite: true, act: 3,
      color: '#c084fc', accent: '#f43f5e',
      plan: (e, turn, combat) => {
        const aliveOthers = combat ? combat.enemies.filter(x => x.hp > 0 && x !== e).length : 0;
        if (turn === 1 || (turn % 4 === 1 && aliveOthers === 0)) {
          return { type: 'summon', summonId: 'void_drone', block: 24, label: '深渊召令 · 虚空护卫' };
        }
        const mod = turn % 3;
        if (mod === 2) return { type: 'multiAttack', value: 9, hits: 4, label: '深渊四重裁决', vfx: 'heavy' };
        if (mod === 0) return { type: 'buff', status: 'strength', statusVal: 4, block: 22, label: '熵增狂怒充能' };
        return { type: 'attackDebuff', value: 24, status: 'vulnerable', statusVal: 3, label: '裂空湮灭炮', vfx: 'beam' };
      }
    },
    astral_sentinel: {
      id: 'astral_sentinel', name: '三幕霸主 · 星门守望者', maxHp: 345, sprite: 'astral_sentinel', scale: 1.52, boss: true, act: 3,
      color: '#38bdf8', accent: '#facc15',
      plan: (e, turn) => {
        const mod = (turn - 1) % 4;
        if (mod === 0) return { type: 'attackBlock', value: 22, block: 30, label: '圣光星门壁垒', vfx: 'heavy' };
        if (mod === 1) return { type: 'debuff', status: 'weak', statusVal: 2, status2: 'vulnerable', statusVal2: 2, block: 24, label: '星辰审判枷锁' };
        if (mod === 2) return { type: 'multiAttack', value: 11, hits: 3, label: '天穹三联主炮', vfx: 'beam' };
        return { type: 'attack', value: 40, label: '星门湮灭圣裁！', vfx: 'beam' };
      }
    },

    // === ACT 4 FINAL ULTIMATE TWO-PHASE BOSS ===
    omega_sovereign: {
      id: 'omega_sovereign', name: '终极 Boss · 创世欧米茄', maxHp: 520, sprite: 'omega_sovereign', scale: 1.58, boss: true, ultimateBoss: true, act: 4,
      color: '#f43f5e', accent: '#facc15',
      plan: (e, turn, combat) => {
        const aliveOthers = combat ? combat.enemies.filter(x => x.hp > 0 && x !== e).length : 0;
        if (e.phase2) {
          // Hyper-aggressive Phase 2 Apocalypse pattern!
          const m = turn % 4;
          if (m === 1) return { type: 'multiAttack', value: 10, hits: 4, label: '【二阶段】创世毁灭星雨！', vfx: 'beam' };
          if (m === 2) return { type: 'attackDebuff', value: 26, status: 'burn', statusVal: 8, label: '【二阶段】终末熔星斩！', vfx: 'plasma' };
          if (m === 3) return { type: 'charge', block: 38, status: 'strength', statusVal: 4, label: '【二阶段】欧米茄奇点超载！' };
          return { type: 'attack', value: 48, label: '【二阶段】宇宙归零湮灭炮！', vfx: 'beam' };
        }
        // Phase 1 Sovereign pattern
        if (turn === 1 || (turn % 5 === 1 && aliveOthers === 0)) {
          return { type: 'summon', summonId: 'void_drone', block: 28, label: '欧米茄敕令 · 召唤虚空节点' };
        }
        const mod = turn % 4;
        if (mod === 2) return { type: 'multiAttack', value: 8, hits: 3, label: '君王三重光矛', vfx: 'heavy' };
        if (mod === 3) return { type: 'debuff', status: 'vulnerable', statusVal: 2, status2: 'weak', statusVal2: 2, block: 28, label: '万星引力压制' };
        return { type: 'attack', value: 32, label: '创世审判主炮！', vfx: 'beam' };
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
    '“船长，今天这批暗物质模块刚从星际巡逻队手里截下来，手慢无！”',
    '“精简掉多余的基础牌，比盲目塞满卡组更致命——黑市老规矩。”',
    '“看到那张五折特惠卡了吗？星渊深处可没这么公道的价格。”',
    '“带几支战术合剂进 Boss 战吧，关键时刻能救你半条命。”'
  ];

  // === MYSTERY EVENTS (6 handcrafted sci-fi encounters) ===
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
          hint: '获得 1 件随机遗物，但触发防卫电流损失 10 生命',
          canChoose: (run) => run.hp > 10,
          resolve: (run, api) => {
            run.hp = Math.max(1, run.hp - 10);
            const r = api.grantRandomRelic();
            return r
              ? `电流灼伤了护甲（-10 生命），但你成功回收了遗物【${r.name}】！`
              : '加密舱内已空，但你回收了 80 星币作为补偿。（-10 生命）';
          }
        },
        {
          label: '拆解外层纳米装甲',
          hint: '恢复 22 点生命并获得 35 星币',
          canChoose: () => true,
          resolve: (run) => {
            const healed = Math.min(run.maxHp - run.hp, 22);
            run.hp += healed;
            run.credits += 35;
            return `纳米修补液迅速封闭了船体裂缝（+${healed} 生命），还拆出价值 35 星币的合金零件。`;
          }
        },
        {
          label: '回收医疗舱补给',
          hint: '获得 1 支随机战术合剂与 25 星币',
          canChoose: () => true,
          resolve: (run, api) => {
            run.credits += 25;
            const p = api.grantRandomPotion();
            return p
              ? `你在失压舱内找到了完好的【${p.name}】，顺便入账 25 星币。`
              : '合剂挂槽已满，你将其拆解折现，总计获得 55 星币。';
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
          resolve: (run) => {
            const pool = run.deck.filter(c => !c.upgraded);
            const names = [];
            for (let i = 0; i < 2 && pool.length > 0; i++) {
              const idx = Math.floor(Math.random() * pool.length);
              const picked = pool.splice(idx, 1)[0];
              picked.upgraded = true;
              names.push(getCardDef(picked).displayName);
            }
            return `光锻炉瞬间重构了你的武器协议！【${names.join('】、【')}】已超频升级！`;
          }
        },
        {
          label: '萃取纯净奇点能量',
          hint: '最大生命值 +10 并立即恢复 10 点生命',
          canChoose: () => true,
          resolve: (run) => {
            run.maxHp += 10;
            run.hp = Math.min(run.maxHp, run.hp + 10);
            return '船体分子结构得到了永久性强化！（最大生命 +10，生命 +10）';
          }
        }
      ]
    },
    {
      id: 'black_market_courier',
      tag: '星际走私',
      scene: 'merchant',
      title: '受损的黑市信使舱',
      story: '一艘涂着暗纹的走私快艇向你发来加密通讯：“船长，只要帮我修补引擎，这批军用级原型卡牌便宜让给你！”',
      choices: [
        {
          label: '支付 55 星币买下军用原型',
          hint: '获得 1 张随机稀有卡牌并自动升级至 + 版本',
          canChoose: (run) => run.credits >= 55,
          resolve: (run, api) => {
            run.credits -= 55;
            const c = api.addRandomCard('rare', true);
            return `交易达成！你获得了已超频的稀有卡牌【${getCardDef(c).displayName}】！`;
          }
        },
        {
          label: '拦截并缴获违禁晶核',
          hint: '获得 95 星币，但最大生命 -5（被反击炮火擦伤龙骨）',
          canChoose: (run) => run.maxHp > 30,
          resolve: (run) => {
            run.credits += 95;
            run.maxHp -= 5;
            run.hp = Math.min(run.hp, run.maxHp);
            return '走私艇在逃逸前留下了主货箱，你获得了 95 星币，但舰体龙骨永久受损（最大生命 -5）。';
          }
        },
        {
          label: '拒绝交易继续航行',
          hint: '恢复 8 点生命',
          canChoose: () => true,
          resolve: (run) => {
            const healed = Math.min(run.maxHp - run.hp, 8);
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
          label: '净化冗余战术模块',
          hint: '移除卡组中最旧的 1 张初始基础牌，大幅提升抽牌纯度',
          canChoose: (run) => run.deck.some(c => CARDS[c.id].rarity === 'starter') && run.deck.length > 5,
          resolve: (run) => {
            const idx = run.deck.findIndex(c => c.id === 'pulse_shot' || c.id === 'deflect_shield');
            const targetIdx = idx >= 0 ? idx : run.deck.findIndex(c => CARDS[c.id].rarity === 'starter');
            const removed = run.deck.splice(targetIdx, 1)[0];
            return `方碑发出一道清澈的脉冲，从你的卡组中精简移除了【${getCardDef(removed).displayName}】！`;
          }
        },
        {
          label: '下载星渊战术日志',
          hint: '获得 1 张随机罕见卡牌和 40 星币',
          canChoose: () => true,
          resolve: (run, api) => {
            const c = api.addRandomCard('uncommon', false);
            run.credits += 40;
            return `数据同步完成！你获得了【${getCardDef(c).displayName}】以及 40 星币星图赏金。`;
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
          hint: '获得 2 支随机战术合剂，触发警报激光损失 8 生命',
          canChoose: (run) => run.hp > 8,
          resolve: (run, api) => {
            run.hp = Math.max(1, run.hp - 8);
            const p1 = api.grantRandomPotion();
            const p2 = api.grantRandomPotion();
            const names = [p1, p2].filter(Boolean).map(p => `【${p.name}】`);
            return names.length
              ? `警报激光擦伤了护甲（-8 生命），你成功夺取 ${names.join('与')}！`
              : '槽位已满，你改将合剂核心折价回收，获得 65 星币。（-8 生命）';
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
          hint: '损失 12 生命，随机获得 1 张稀有卡牌 + 1 支战术合剂',
          canChoose: (run) => run.hp > 12,
          resolve: (run, api) => {
            run.hp = Math.max(1, run.hp - 12);
            const c = api.addRandomCard('rare', false);
            const p = api.grantRandomPotion();
            return `信标发出耀眼光柱！你获得了稀有卡牌【${getCardDef(c).displayName}】${p ? `与【${p.name}】` : ''}！（-12 生命）`;
          }
        },
        {
          label: '借脉冲辐射恢复船体',
          hint: '恢复 25% 最大生命值',
          canChoose: () => true,
          resolve: (run) => {
            const amt = Math.round(run.maxHp * 0.25);
            const healed = Math.min(run.maxHp - run.hp, amt);
            run.hp += healed;
            return `温和的星尘粒子包裹了你的舰船，恢复了 +${healed} 点生命值。`;
          }
        }
      ]
    }
  ];

  function getRewardCardPool(rarity) {
    return Object.values(CARDS).filter(c => c.rarity === rarity);
  }

  function rollRewardCards(count = 3, boostRare = false, guaranteeRare = false) {
    const chosenIds = new Set();
    const result = [];
    let guard = 0;
    while (result.length < count && guard++ < 80) {
      const r = Math.random();
      let rarity = 'common';
      if (guaranteeRare) {
        rarity = 'rare';
      } else if (boostRare) {
        rarity = r < 0.45 ? 'rare' : r < 0.88 ? 'uncommon' : 'common';
      } else {
        rarity = r < 0.22 ? 'rare' : r < 0.62 ? 'uncommon' : 'common';
      }
      const pool = getRewardCardPool(rarity);
      if (!pool.length) continue;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!chosenIds.has(pick.id)) {
        chosenIds.add(pick.id);
        result.push(createCard(pick.id, false));
      }
    }
    return result;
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
    rollRewardCards,
    rollBossRelics,
    rollRandomPotion
  };
})(window.AD = window.AD || {});
