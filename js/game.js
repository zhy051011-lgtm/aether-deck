(function (AD) {
  'use strict';

  const STATS_KEY = 'aether_deck_stats_v1';
  const SAVE_KEY = 'aether_deck_save_v1';
  const MAX_POTIONS = 3;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function sleep(ms) {
    return new Promise(res => setTimeout(res, ms));
  }

  class GameEngine {
    constructor() {
      this.screen = 'title';
      this.run = null;
      this.combat = null;
      this.reward = null;
      this.actClear = null;
      this.shop = null;
      this.currentEvent = null;
      this.stage = null;
      this.onUpdate = () => {};
      this.onCastBanner = () => {};
      this.onLootReveal = () => {};
      this.lastRunReport = null;
      this.combatStartSnapshot = null;
      this._preCombatRunState = null;
      this.stats = this._loadStats();
      this._enemyUid = 1;
    }

    bindStage(stage) {
      this.stage = stage;
    }

    reloadAccountState() {
      this.stats = this._loadStats();
      this.run = null;
      this.combat = null;
      this.reward = null;
      this.actClear = null;
      this.shop = null;
      this.currentEvent = null;
      this.lastRunReport = null;
      this.combatStartSnapshot = null;
      this._preCombatRunState = null;
      this.screen = 'title';
      this.notify();
    }

    _loadStats() {
      if (AD.Account && AD.Account.getActiveAccount()) {
        return Object.assign({}, AD.Account.getActiveStats());
      }
      const def = { runs: 0, wins: 0, bestFloor: 0, bestAct: 1, bestCombo: 0, bestWinTurns: 0, totalKills: 0 };
      try {
        const raw = localStorage.getItem(STATS_KEY);
        if (raw) return Object.assign(def, JSON.parse(raw));
      } catch (e) {}
      return def;
    }

    _saveStats() {
      if (AD.Account && AD.Account.getActiveAccount()) {
        AD.Account.saveActiveStats(this.stats);
        return;
      }
      try { localStorage.setItem(STATS_KEY, JSON.stringify(this.stats)); } catch (e) {}
    }

    hasSavedRun() {
      return !!this.getSavedRunMeta();
    }

    getSavedRunMeta() {
      try {
        const raw = (AD.Account && AD.Account.loadSavedRunRaw)
          ? AD.Account.loadSavedRunRaw()
          : localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !data.run || !data.run.shipId) return null;
        const activeAcc = (AD.Account && AD.Account.getActiveAccount) ? AD.Account.getActiveAccount() : null;
        if (data.ownerUid && activeAcc && data.ownerUid !== activeAcc.uid) return null;
        const ship = AD.Data.SHIPS.find(s => s.id === data.run.shipId) || AD.Data.SHIPS[0];
        const act = data.run.act || 1;
        const actInfo = AD.Data.ACTS[act] || AD.Data.ACTS[1];
        const diff = (AD.Data.DIFFICULTIES && AD.Data.DIFFICULTIES[data.run.difficulty || 0]) || AD.Data.DIFFICULTIES[0];
        return {
          ship,
          difficulty: diff.id,
          diffShort: diff.short,
          diffTag: diff.tag,
          diffColor: diff.color,
          hp: data.run.hp,
          maxHp: data.run.maxHp,
          credits: data.run.credits,
          act,
          actShortName: actInfo.shortName,
          actFloor: Math.max(1, data.run.actFloor || data.run.floor || 1),
          actMaxFloors: data.run.actMaxFloors || actInfo.layers,
          floor: Math.max(1, data.run.floor || 1),
          totalFloors: 33,
          deckCount: (data.run.deck || []).length,
          relicCount: (data.run.relics || []).length,
          screen: data.screen || 'map',
          savedAt: data.savedAt || Date.now()
        };
      } catch (e) {
        return null;
      }
    }

    clearSavedRun() {
      if (AD.Account && AD.Account.clearSavedRun) {
        AD.Account.clearSavedRun();
        return;
      }
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    }

    _serializeRunForSave(r, overrideStats = null) {
      const src = overrideStats || r;
      return {
        shipId: r.ship.id,
        difficulty: r.difficulty || 0,
        act: r.act || 1,
        totalActs: r.totalActs || 4,
        actFloor: r.actFloor || 0,
        actMaxFloors: r.actMaxFloors || 10,
        hp: src.hp,
        maxHp: src.maxHp,
        credits: src.credits,
        relics: src.relics.slice(),
        potions: src.potions.slice(),
        deck: src.deck.map(c => ({ uid: c.uid, id: c.id, upgraded: !!c.upgraded })),
        mapNodes: r.map.nodes.map(n => ({ id: n.id, layer: n.layer, col: n.col, type: n.type, x: n.x, y: n.y, next: n.next.slice(), visited: !!n.visited })),
        currentNodeId: r.currentNodeId,
        floor: r.floor,
        totalFloors: r.totalFloors,
        seenEvents: r.seenEvents.slice(),
        kills: src.kills,
        ultCharge: src.ultCharge || 0,
        turns: src.turns,
        maxCombo: src.maxCombo,
        cardsPlayedTotal: src.cardsPlayedTotal
      };
    }

    _serializeCombatForSave(c) {
      return {
        nodeId: c.node.id,
        enemies: c.enemies.map(e => ({
          uid: e.uid, id: e.id, hp: e.hp, maxHp: e.maxHp, block: e.block, phase2: !!e.phase2,
          status: Object.assign({}, e.status),
          intent: e.intent ? Object.assign({}, e.intent) : null
        })),
        player: {
          hp: c.player.hp, maxHp: c.player.maxHp, block: c.player.block,
          energy: c.player.energy, maxEnergy: c.player.maxEnergy,
          status: Object.assign({}, c.player.status)
        },
        drawPile: c.drawPile.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        hand: c.hand.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        discardPile: c.discardPile.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        exhaustPile: c.exhaustPile.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        turn: c.turn,
        skillCooldown: c.skillCooldown || 0,
        cardsPlayedThisTurn: c.cardsPlayedThisTurn,
        resonanceTriggeredThisTurn: c.resonanceTriggeredThisTurn,
        quantumCapUsedThisTurn: c.quantumCapUsedThisTurn,
        firstAttackThisCombat: c.firstAttackThisCombat,
        emergencyUsed: c.emergencyUsed,
        log: (c.log || []).slice(0, 12)
      };
    }

    _captureCombatStartSnapshot() {
      if (!this.run || !this.combat) return;
      const runSnap = this._serializeRunForSave(this.run, this._preCombatRunState || this.run);
      const combatSnap = this._serializeCombatForSave(this.combat);
      this.combatStartSnapshot = {
        run: JSON.parse(JSON.stringify(runSnap)),
        combat: JSON.parse(JSON.stringify(combatSnap))
      };
    }

    canRestartCurrentCombat() {
      return !!(this.screen === 'combat' && this.combat && !this.combat.ended && !this.combat.busy && this.combatStartSnapshot);
    }

    restartCurrentCombat() {
      if (!this.canRestartCurrentCombat()) return false;
      const snap = JSON.parse(JSON.stringify(this.combatStartSnapshot));
      const r = snap.run;
      const cs = snap.combat;
      const ship = this.run.ship;

      // Restore exact pre-combat run resources (HP, potions, credits, ultCharge, kills, turns)
      this.run.hp = r.hp;
      this.run.maxHp = r.maxHp;
      this.run.credits = r.credits;
      this.run.relics = r.relics.slice();
      this.run.potions = r.potions.slice();
      this.run.deck = r.deck.map(c => ({ uid: c.uid, id: c.id, upgraded: !!c.upgraded }));
      this.run.kills = r.kills || 0;
      this.run.ultCharge = r.ultCharge || 0;
      this.run.turns = r.turns || 0;
      this.run.maxCombo = r.maxCombo || 0;
      this.run.cardsPlayedTotal = r.cardsPlayedTotal || 0;

      const node = this.run.map.nodes.find(n => n.id === cs.nodeId) || this.combat.node;
      this.combat = {
        node,
        ship,
        enemies: cs.enemies.map(e => ({
          uid: e.uid, id: e.id, def: AD.Data.ENEMIES[e.id],
          hp: e.hp, maxHp: e.maxHp, block: e.block, phase2: !!e.phase2,
          status: Object.assign({}, e.status),
          intent: e.intent ? Object.assign({}, e.intent) : null
        })),
        player: {
          hp: cs.player.hp, maxHp: cs.player.maxHp, block: cs.player.block,
          energy: cs.player.energy, maxEnergy: cs.player.maxEnergy,
          status: Object.assign({}, cs.player.status)
        },
        drawPile: cs.drawPile.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        hand: cs.hand.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        discardPile: cs.discardPile.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        exhaustPile: cs.exhaustPile.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
        turn: cs.turn || 1,
        skillCooldown: cs.skillCooldown || 0,
        cardsPlayedThisTurn: cs.cardsPlayedThisTurn || 0,
        resonanceTriggeredThisTurn: !!cs.resonanceTriggeredThisTurn,
        quantumCapUsedThisTurn: !!cs.quantumCapUsedThisTurn,
        firstAttackThisCombat: !!cs.firstAttackThisCombat,
        emergencyUsed: !!cs.emergencyUsed,
        busy: false,
        ended: false,
        hasRelic: (id) => this.hasRelic(id),
        log: (cs.log || []).slice()
      };
      this.pushLog('重置', '时空回溯：已重开本关第 1 回合（初始手牌与牌堆顺序不变）', '#38bdf8');
      AD.Audio.play('nexus_chrono');
      if (this.stage) {
        const pa = this.stage.getPlayerAnchor();
        if (this.stage.spawnChronoRipple) this.stage.spawnChronoRipple(pa.x, pa.y, 240, '#38bdf8', 0.65);
      }
      this.emitBanner({
        actor: 'system',
        title: '↺ 时空回溯 · 已重开本关',
        subtitle: '已恢复至进关第 1 回合状态，手牌与抽牌顺序完全不变',
        color: '#38bdf8',
        duration: 1400
      });
      this.notify();
      return true;
    }

    saveRunState() {
      if (!this.run || this.screen === 'title' || this.screen === 'victory' || this.screen === 'defeat') return;
      try {
        const r = this.run;
        const activeAcc = (AD.Account && AD.Account.getActiveAccount) ? AD.Account.getActiveAccount() : null;
        const useStartSnap = (this.screen === 'combat' && this.combat && !this.combat.ended && this.combatStartSnapshot);
        const payload = {
          version: 2,
          ownerUid: activeAcc ? activeAcc.uid : null,
          savedAt: Date.now(),
          screen: this.screen,
          // Slay-the-Spire style stage entry save: exiting mid-combat & resuming restarts Turn 1 with identical deck order!
          run: useStartSnap
            ? JSON.parse(JSON.stringify(this.combatStartSnapshot.run))
            : this._serializeRunForSave(r)
        };

        if (this.screen === 'combat' && this.combat && !this.combat.ended) {
          payload.combat = useStartSnap
            ? JSON.parse(JSON.stringify(this.combatStartSnapshot.combat))
            : this._serializeCombatForSave(this.combat);
        } else if (this.screen === 'reward' && this.reward) {
          const rw = this.reward;
          payload.reward = {
            isElite: rw.isElite,
            credits: rw.credits,
            relicId: rw.relic ? rw.relic.id : null,
            potionId: rw.potion ? rw.potion.id : null,
            potionTaken: rw.potionTaken,
            healMsg: rw.healMsg,
            cards: rw.cards.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
            cardTaken: rw.cardTaken,
            cardSkipped: !!rw.cardSkipped,
            pickedCard: rw.pickedCard ? { uid: rw.pickedCard.uid, id: rw.pickedCard.id, upgraded: !!rw.pickedCard.upgraded } : null
          };
        } else if (this.screen === 'act_clear' && this.actClear) {
          const ac = this.actClear;
          payload.actClear = {
            clearedAct: ac.clearedAct,
            nextAct: ac.nextAct,
            bossName: ac.bossName,
            credits: ac.credits,
            healAmt: ac.healAmt,
            bossRelicIds: ac.bossRelics.map(x => x.id),
            relicPickedId: ac.relicPicked ? ac.relicPicked.id : null,
            rareCards: ac.rareCards.map(x => ({ uid: x.uid, id: x.id, upgraded: !!x.upgraded })),
            cardResolved: !!ac.cardResolved
          };
        } else if (this.screen === 'shop' && this.shop) {
          const sh = this.shop;
          payload.shop = {
            cards: sh.cards.map(i => ({ card: { uid: i.card.uid, id: i.card.id, upgraded: !!i.card.upgraded }, origPrice: i.origPrice, price: i.price, discount: i.discount, sold: i.sold })),
            relics: sh.relics.map(i => ({ relicId: i.relic.id, price: i.price, sold: i.sold })),
            potions: sh.potions.map(i => ({ potionId: i.potion.id, price: i.price, sold: i.sold })),
            purgePrice: sh.purgePrice,
            purged: sh.purged,
            quote: sh.quote
          };
        } else if (this.screen === 'event' && this.currentEvent) {
          payload.event = {
            eventId: this.currentEvent.def.id,
            resolvedText: this.currentEvent.resolvedText
          };
        }

        if (AD.Account && AD.Account.saveRunPayload) {
          AD.Account.saveRunPayload(payload);
        } else {
          localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
        }
      } catch (e) {}
    }

    continueSavedRun() {
      try {
        const raw = (AD.Account && AD.Account.loadSavedRunRaw)
          ? AD.Account.loadSavedRunRaw()
          : localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (!data || !data.run) return false;
        const activeAcc = (AD.Account && AD.Account.getActiveAccount) ? AD.Account.getActiveAccount() : null;
        if (data.ownerUid && activeAcc && data.ownerUid !== activeAcc.uid) return false;
        const r = data.run;
        const ship = AD.Data.SHIPS.find(s => s.id === r.shipId) || AD.Data.SHIPS[0];

        // Rebuild map byLayer cleanly
        const nodes = r.mapNodes || [];
        const maxLayer = nodes.reduce((m, n) => Math.max(m, n.layer), 0);
        const byLayer = Array.from({ length: maxLayer + 1 }, () => []);
        nodes.forEach(n => byLayer[n.layer].push(n));

        const act = r.act || 1;
        const actInfo = AD.Data.ACTS[act] || AD.Data.ACTS[1];
        this.run = {
          ship,
          difficulty: r.difficulty || 0,
          act,
          totalActs: 4,
          actFloor: r.actFloor != null ? r.actFloor : (r.floor || 0),
          actMaxFloors: r.actMaxFloors || actInfo.layers,
          hp: r.hp,
          maxHp: r.maxHp,
          credits: r.credits,
          relics: r.relics || [ship.relicId],
          potions: r.potions || [null, null, null],
          deck: r.deck || [],
          map: { nodes, byLayer },
          currentNodeId: r.currentNodeId,
          floor: r.floor || 0,
          totalFloors: 33,
          seenEvents: r.seenEvents || [],
          kills: r.kills || 0,
          ultCharge: r.ultCharge != null ? r.ultCharge : 0,
          turns: r.turns || 0,
          maxCombo: r.maxCombo || 0,
          cardsPlayedTotal: r.cardsPlayedTotal || 0
        };

        if (AD.Data.syncUidSeq) {
          AD.Data.syncUidSeq(this.run.deck);
        }
        this.combat = null;
        this.combatStartSnapshot = null;
        this._preCombatRunState = null;
        this.reward = null;
        this.actClear = null;
        this.shop = null;
        this.currentEvent = null;

        if (data.screen === 'combat' && data.combat) {
          const cs = data.combat;
          const node = nodes.find(n => n.id === cs.nodeId) || nodes[0];
          this.combat = {
            node,
            ship,
            enemies: cs.enemies.map(e => ({
              uid: e.uid, id: e.id, def: AD.Data.ENEMIES[e.id],
              hp: e.hp, maxHp: e.maxHp, block: e.block, phase2: !!e.phase2,
              status: e.status || {}, intent: e.intent || null
            })),
            player: cs.player,
            drawPile: cs.drawPile || [],
            hand: cs.hand || [],
            discardPile: cs.discardPile || [],
            exhaustPile: cs.exhaustPile || [],
            turn: cs.turn || 1,
            skillCooldown: cs.skillCooldown || 0,
            cardsPlayedThisTurn: cs.cardsPlayedThisTurn || 0,
            resonanceTriggeredThisTurn: !!cs.resonanceTriggeredThisTurn,
            quantumCapUsedThisTurn: !!cs.quantumCapUsedThisTurn,
            firstAttackThisCombat: !!cs.firstAttackThisCombat,
            emergencyUsed: !!cs.emergencyUsed,
            busy: false,
            ended: false,
            hasRelic: (id) => this.hasRelic(id),
            log: cs.log || []
          };
          if (AD.Data.syncUidSeq) {
            AD.Data.syncUidSeq([...this.combat.drawPile, ...this.combat.hand, ...this.combat.discardPile, ...this.combat.exhaustPile]);
          }
          // Preserve this exact stage-entry state as the restart snapshot!
          this.combatStartSnapshot = {
            run: JSON.parse(JSON.stringify(r)),
            combat: JSON.parse(JSON.stringify(cs))
          };
          this.screen = 'combat';
        } else if (data.screen === 'reward' && data.reward) {
          const rw = data.reward;
          this.reward = {
            isElite: rw.isElite,
            credits: rw.credits,
            relic: rw.relicId ? AD.Data.RELICS[rw.relicId] : null,
            potion: rw.potionId ? AD.Data.POTIONS[rw.potionId] : null,
            potionTaken: rw.potionTaken,
            healMsg: rw.healMsg || '',
            cards: rw.cards || [],
            cardTaken: rw.cardTaken,
            cardSkipped: !!rw.cardSkipped,
            pickedCard: rw.pickedCard || null
          };
          this.screen = 'reward';
        } else if (data.screen === 'act_clear' && data.actClear) {
          const ac = data.actClear;
          this.actClear = {
            clearedAct: ac.clearedAct,
            nextAct: ac.nextAct,
            bossName: ac.bossName,
            credits: ac.credits,
            healAmt: ac.healAmt,
            bossRelics: (ac.bossRelicIds || []).map(id => AD.Data.RELICS[id]).filter(Boolean),
            relicPicked: ac.relicPickedId ? AD.Data.RELICS[ac.relicPickedId] : null,
            rareCards: ac.rareCards || [],
            cardResolved: !!ac.cardResolved
          };
          if (AD.Data.syncUidSeq) AD.Data.syncUidSeq(this.actClear.rareCards);
          this.screen = 'act_clear';
        } else if (data.screen === 'shop' && data.shop) {
          const sh = data.shop;
          this.shop = {
            cards: sh.cards || [],
            relics: (sh.relics || []).map(i => ({ relic: AD.Data.RELICS[i.relicId], price: i.price, sold: i.sold })),
            potions: (sh.potions || []).map(i => ({ potion: AD.Data.POTIONS[i.potionId], price: i.price, sold: i.sold })),
            purgePrice: sh.purgePrice || 55,
            purged: !!sh.purged,
            quote: sh.quote || ''
          };
          this.screen = 'shop';
        } else if (data.screen === 'event' && data.event) {
          const evDef = AD.Data.EVENTS.find(e => e.id === data.event.eventId) || AD.Data.EVENTS[0];
          this.currentEvent = { def: evDef, resolvedText: data.event.resolvedText || null };
          this.screen = 'event';
        } else if (data.screen === 'rest') {
          this.screen = 'rest';
        } else {
          this.screen = 'map';
        }

        AD.Audio.play('buff');
        this.notify();
        return true;
      } catch (e) {
        return false;
      }
    }

    notify() {
      this.saveRunState();
      if (this.stage) {
        this.stage.setActTheme(this.run ? (this.run.act || 1) : 1);
        this.stage.setMode(this.screen === 'combat' ? 'combat' : this.screen, this.combat);
      }
      if (AD.Audio && AD.Audio.syncScene) {
        AD.Audio.syncScene(this.screen, this.run, this.combat);
      }
      this.onUpdate();
    }

    emitBanner(payload) {
      this.onCastBanner(payload);
    }

    emitLootReveal(items) {
      if (items && items.length && this.onLootReveal) {
        this.onLootReveal(items);
      }
    }

    pushLog(actor, text, color = '#cbd5e1') {
      if (!this.combat) return;
      this.combat.log.unshift({ actor, text, color, turn: this.combat.turn });
      if (this.combat.log.length > 24) this.combat.log.pop();
    }

    hasRelic(relicId) {
      return !!(this.run && this.run.relics.includes(relicId));
    }

    getDifficultyDef() {
      const idx = (this.run && this.run.difficulty != null) ? this.run.difficulty : 0;
      return (AD.Data.DIFFICULTIES && AD.Data.DIFFICULTIES[idx]) || AD.Data.DIFFICULTIES[0];
    }

    startNewRun(shipId, difficulty = 0) {
      this.lastRunReport = null;
      const ship = AD.Data.SHIPS.find(s => s.id === shipId) || AD.Data.SHIPS[0];
      const diffIdx = Math.max(0, Math.min(2, parseInt(difficulty, 10) || 0));
      const diff = (AD.Data.DIFFICULTIES && AD.Data.DIFFICULTIES[diffIdx]) || AD.Data.DIFFICULTIES[0];
      const deck = ship.deck.map(id => AD.Data.createCard(id, false));
      const potions = [ship.starterPotion || null, null, null];
      const startCredits = Math.max(20, (ship.credits != null ? ship.credits : 60) + (diff.startCreditsMod || 0));
      this.run = {
        ship,
        difficulty: diffIdx,
        act: 1,
        totalActs: 4,
        actFloor: 0,
        actMaxFloors: 10,
        hp: ship.hp,
        maxHp: ship.hp,
        credits: startCredits,
        relics: [ship.relicId],
        potions,
        deck,
        map: this.generateStarMap(1),
        currentNodeId: null,
        floor: 0,
        totalFloors: 33,
        seenEvents: [],
        kills: 0,
        ultCharge: 0,
        turns: 0,
        maxCombo: 0,
        cardsPlayedTotal: 0
      };
      this.stats.runs++;
      this._saveStats();
      this.combat = null;
      this.combatStartSnapshot = null;
      this._preCombatRunState = null;
      this.reward = null;
      this.actClear = null;
      this.shop = null;
      this.currentEvent = null;
      this.screen = 'map';
      AD.Audio.play('buff');
      this.notify();
    }

    generateStarMap(actNum = 1) {
      if (actNum === 4) {
        const n0 = { id: 'A4_L0_C0', layer: 0, col: 0, type: 'rest', x: 0.5, y: 0.80, next: ['A4_L1_C0'], visited: false };
        const n1 = { id: 'A4_L1_C0', layer: 1, col: 0, type: 'shop', x: 0.5, y: 0.50, next: ['A4_L2_C0'], visited: false };
        const n2 = { id: 'A4_L2_C0', layer: 2, col: 0, type: 'boss', x: 0.5, y: 0.20, next: [], visited: false };
        return { nodes: [n0, n1, n2], byLayer: [[n0], [n1], [n2]] };
      }

      const layerSchemas = [
        ['combat', 'combat', 'combat'],
        ['combat', 'event', 'combat'],
        ['event', 'shop', 'combat'],
        ['elite', 'combat', 'rest'],
        ['combat', 'event', 'combat'],
        ['shop', 'rest', 'event'],
        ['elite', 'combat', 'elite'],
        ['combat', 'event', 'shop'],
        ['rest', 'rest', 'rest'],
        ['boss']
      ];

      const nodes = [];
      const byLayer = [];
      const maxL = layerSchemas.length - 1;

      layerSchemas.forEach((types, layer) => {
        const shuffled = (layer === 0 || layer === maxL || layer === maxL - 1) ? types.slice() : shuffle(types);
        const row = [];
        const count = shuffled.length;
        for (let col = 0; col < count; col++) {
          const id = `A${actNum}_L${layer}_C${col}`;
          const x = count === 1 ? 0.5 : (0.2 + (col / (count - 1)) * 0.6);
          const jitterX = count === 1 ? 0 : (Math.random() - 0.5) * 0.05;
          const node = {
            id,
            layer,
            col,
            type: shuffled[col],
            x: Math.max(0.14, Math.min(0.86, x + jitterX)),
            y: 0.93 - (layer / maxL) * 0.85,
            next: [],
            visited: false
          };
          nodes.push(node);
          row.push(node);
        }
        byLayer.push(row);
      });

      for (let l = 0; l < byLayer.length - 1; l++) {
        const cur = byLayer[l];
        const nxt = byLayer[l + 1];
        if (nxt.length === 1) {
          cur.forEach(n => n.next.push(nxt[0].id));
          continue;
        }
        const incoming = new Set();
        cur.forEach((n, idx) => {
          const primary = nxt[Math.min(idx, nxt.length - 1)];
          n.next.push(primary.id);
          incoming.add(primary.id);
          const adj = [];
          if (idx > 0) adj.push(nxt[idx - 1]);
          if (idx < nxt.length - 1) adj.push(nxt[idx + 1]);
          if (adj.length && Math.random() < 0.65) {
            const pick = adj[Math.floor(Math.random() * adj.length)];
            if (!n.next.includes(pick.id)) {
              n.next.push(pick.id);
              incoming.add(pick.id);
            }
          }
        });
        nxt.forEach((target, idx) => {
          if (!incoming.has(target.id)) {
            cur[Math.min(idx, cur.length - 1)].next.push(target.id);
          }
        });
      }

      return { nodes, byLayer };
    }

    getReachableNodeIds() {
      if (!this.run) return new Set();
      if (!this.run.currentNodeId) {
        return new Set(this.run.map.byLayer[0].map(n => n.id));
      }
      const cur = this.run.map.nodes.find(n => n.id === this.run.currentNodeId);
      return new Set(cur ? cur.next : []);
    }

    selectMapNode(nodeId) {
      if (this.screen !== 'map') return;
      const reachable = this.getReachableNodeIds();
      if (!reachable.has(nodeId)) return;

      const node = this.run.map.nodes.find(n => n.id === nodeId);
      if (!node) return;

      node.visited = true;
      this.run.currentNodeId = node.id;
      this.run.actFloor = node.layer + 1;
      const baseOffset = ((this.run.act || 1) - 1) * 10;
      this.run.floor = baseOffset + this.run.actFloor;
      if (this.run.floor > this.stats.bestFloor) {
        this.stats.bestFloor = this.run.floor;
        this._saveStats();
      }
      if ((this.run.act || 1) > (this.stats.bestAct || 1)) {
        this.stats.bestAct = this.run.act;
        this._saveStats();
      }
      AD.Audio.play('click');

      if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
        this.startCombat(node);
      } else if (node.type === 'rest') {
        this.screen = 'rest';
        this.notify();
      } else if (node.type === 'shop') {
        this.openShop();
      } else if (node.type === 'event') {
        this.openEvent();
      }
    }

    // === POTIONS / TACTICAL MODULES ===
    addPotion(potionId) {
      if (!this.run) return false;
      const emptyIdx = this.run.potions.findIndex(p => !p);
      if (emptyIdx < 0) return false;
      this.run.potions[emptyIdx] = potionId;
      return true;
    }

    discardPotion(slotIdx) {
      if (!this.run || !this.run.potions[slotIdx]) return;
      this.run.potions[slotIdx] = null;
      AD.Audio.play('click');
      this.notify();
    }

    async usePotion(slotIdx) {
      if (!this.run) return false;
      const pid = this.run.potions[slotIdx];
      if (!pid) return false;
      const pot = AD.Data.POTIONS[pid];
      if (!pot) return false;

      const inCombat = this.screen === 'combat' && this.combat && !this.combat.ended;
      if (pot.combatOnly && !inCombat) {
        AD.Audio.play('error');
        return false;
      }
      if (inCombat && this.combat.busy) return false;

      // Consume slot
      this.run.potions[slotIdx] = null;

      if (!inCombat) {
        // Out-of-combat heal
        if (pid === 'nano_medkit') {
          const gained = Math.min(this.run.maxHp - this.run.hp, 18);
          this.run.hp += gained;
          AD.Audio.play('heal');
          this.emitBanner({ actor: 'player', title: pot.name, subtitle: `舰体纳米修复 +${gained} 生命`, color: pot.color });
          this.notify();
          return true;
        }
        return false;
      }

      const c = this.combat;
      c.busy = true;
      const pAnchor = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };
      const aliveAnchors = this.stage
        ? c.enemies.map((e, i) => e.hp > 0 ? this.stage.getEnemyAnchor(i, c.enemies.length) : null).filter(Boolean)
        : [];

      this.emitBanner({ actor: 'player', title: `✦ ${pot.name}`, subtitle: pot.summary, color: pot.color });
      this.pushLog('合剂', `使用【${pot.name}】— ${pot.summary}`, pot.color);

      if (this.stage) this.stage.playCardVfx(pot.vfx, pAnchor, null, pot.target === 'all', aliveAnchors);
      AD.Audio.play(pot.vfx === 'orbital' || pot.vfx === 'emp' ? 'heavy' : pot.vfx);

      if (pid === 'energy_cell') {
        c.player.energy += 2;
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 54, '+2⚡', '#facc15', 24);
      } else if (pid === 'aegis_capsule') {
        this._gainPlayerBlock(15, false);
      } else if (pid === 'thermo_grenade') {
        c.enemies.forEach(e => {
          if (e.hp > 0) {
            this._dealDamageToEnemy(e, 14, true);
            if (e.hp > 0) e.status.burn = (e.status.burn || 0) + 4;
          }
        });
      } else if (pid === 'nano_medkit') {
        const gained = Math.min(c.player.maxHp - c.player.hp, 18);
        c.player.hp += gained;
        this.run.hp = c.player.hp;
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 54, `+${gained} 生命`, '#34d399', 23);
      } else if (pid === 'quantum_disk') {
        this._drawCards(3);
        AD.Audio.play('draw');
      } else if (pid === 'breach_emp') {
        c.enemies.forEach(e => {
          if (e.hp > 0) {
            e.status.vulnerable = (e.status.vulnerable || 0) + 3;
            e.status.weak = (e.status.weak || 0) + 2;
          }
        });
      } else if (pid === 'antimatter_serum') {
        c.player.status.strength = (c.player.status.strength || 0) + 3;
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 58, '+3 火力!', '#f43f5e', 22);
      } else if (pid === 'twin_resonator') {
        c.player.status.doubleAtk = (c.player.status.doubleAtk || 0) + 1;
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 58, '双星同步就绪!', '#e879f9', 20);
      }

      if (c.enemies.every(e => e.hp <= 0)) {
        this.notify();
        await sleep(360);
        this._handleCombatVictory();
        return true;
      }

      c.busy = false;
      this.notify();
      return true;
    }

    // === COMBAT ===
    _pickEncounter(node) {
      const actKey = 'act' + (this.run ? (this.run.act || 1) : 1);
      const enc = AD.Data.ENCOUNTERS[actKey] || AD.Data.ENCOUNTERS.act1;
      let pool = enc.early;
      if (node.type === 'boss') pool = enc.boss;
      else if (node.type === 'elite') pool = enc.elite;
      else if (node.layer >= 6) pool = enc.late;
      else if (node.layer >= 3) pool = enc.mid;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      return chosen.map(id => this._spawnEnemy(id, node.layer));
    }

    _spawnEnemy(enemyId, layer = 0) {
      const def = AD.Data.ENEMIES[enemyId];
      const diff = this.getDifficultyDef();
      const hpBonus = (!def.boss && !def.elite && layer >= 4) ? Math.floor((layer - 3) * 6) : 0;
      const maxHp = Math.round((def.maxHp + hpBonus) * (diff.hpMult || 1));
      const startStatus = {};
      let startBlock = 0;
      if (diff.eliteBonus > 0 && (def.elite || def.boss)) {
        startBlock = def.boss ? (12 * diff.eliteBonus) : (8 * diff.eliteBonus);
        if (diff.eliteBonus >= 2) {
          startStatus.strength = def.boss ? 2 : 1;
        }
      }
      return {
        uid: this._enemyUid++,
        id: enemyId,
        def,
        hp: maxHp,
        maxHp,
        block: startBlock,
        phase2: false,
        status: startStatus,
        intent: null
      };
    }

    startCombat(node) {
      // Freeze pre-combat run resources before combat starts (for exact Turn-1 restart & exit-resume S/L)
      this.combatStartSnapshot = null;
      this._preCombatRunState = {
        hp: this.run.hp,
        maxHp: this.run.maxHp,
        credits: this.run.credits,
        relics: this.run.relics.slice(),
        potions: this.run.potions.slice(),
        deck: this.run.deck.map(c => ({ uid: c.uid, id: c.id, upgraded: !!c.upgraded })),
        kills: this.run.kills || 0,
        ultCharge: this.run.ultCharge || 0,
        turns: this.run.turns || 0,
        maxCombo: this.run.maxCombo || 0,
        cardsPlayedTotal: this.run.cardsPlayedTotal || 0
      };

      const enemies = this._pickEncounter(node);
      const drawPile = shuffle(this.run.deck.map(c => Object.assign({}, c)));
      const ship = this.run.ship;
      const maxEnergy = ship.energy + (this.hasRelic('antimatter_reactor') ? 1 : 0);

      this.combat = {
        node,
        ship,
        enemies,
        player: {
          hp: this.run.hp,
          maxHp: this.run.maxHp,
          block: 0,
          energy: maxEnergy,
          maxEnergy,
          status: {}
        },
        drawPile,
        hand: [],
        discardPile: [],
        exhaustPile: [],
        turn: 0,
        skillCooldown: 0,
        cardsPlayedThisTurn: 0,
        resonanceTriggeredThisTurn: false,
        quantumCapUsedThisTurn: false,
        firstAttackThisCombat: true,
        emergencyUsed: false,
        busy: false,
        ended: false,
        hasRelic: (id) => this.hasRelic(id),
        log: []
      };

      if (this.hasRelic('antimatter_fc')) {
        this.combat.player.status.strength = 2;
        this.pushLog('遗物', '反物质火控激活：获得 +2 火力', '#f97316');
      }
      if (this.hasRelic('cryo_barrier')) {
        this.combat.player.status.retainShield = 10;
      }
      if (this.hasRelic('thermal_reactor')) {
        enemies.forEach(e => { e.status.burn = (e.status.burn || 0) + 3; });
        this.pushLog('遗物', '炽热反应堆激活：全体敌舰 +3 灼烧', '#fb923c');
      }
      if (this.hasRelic('shadow_cloak')) {
        enemies.forEach(e => { e.status.mark = (e.status.mark || 0) + 3; });
        this.pushLog('遗物', '暗影光学斗篷：全体敌舰 +3 猎杀标记', '#e879f9');
      }
      if (this.hasRelic('hive_core')) {
        this.combat.player.status.drone = (this.combat.player.status.drone || 0) + 3;
        this.pushLog('遗物', '蜂巢指挥核心：开战自动部署 +3 层僚机', '#34d399');
      }

      this.screen = 'combat';
      this.startPlayerTurn();
    }

    getResonanceThreshold() {
      return this.hasRelic('perpetual_matrix') ? 3 : 4;
    }

    _applyMark(enemy, amount) {
      const c = this.combat;
      if (!c || !enemy || enemy.hp <= 0 || amount <= 0) return;
      const total = amount + (c.player.status.markAmp || 0);
      enemy.status.mark = (enemy.status.mark || 0) + total;
      if (this.stage) {
        const ea = this.stage.getEnemyAnchor(c.enemies.indexOf(enemy), c.enemies.length);
        this.stage.spawnFloatingText(ea.x, ea.y - 54, `+${total} 标记`, '#e879f9', 18);
      }
    }

    async _fireDrones(times = 1) {
      const c = this.combat;
      if (!c || c.ended || (c.player.status.drone || 0) <= 0) return;
      const pAnchor = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };
      const dmg = c.player.status.drone;
      for (let t = 0; t < times; t++) {
        const alive = c.enemies.filter(e => e.hp > 0);
        if (!alive.length) break;
        const target = alive[Math.floor(Math.random() * alive.length)];
        const idx = c.enemies.indexOf(target);
        const ea = this.stage ? this.stage.getEnemyAnchor(idx, c.enemies.length) : { x: 700, y: 300 };
        AD.Audio.play('nexus_drone');
        if (this.stage) {
          if (this.stage.playDroneVolley) this.stage.playDroneVolley(ea);
          else this.stage.spawnBeam(pAnchor.x + 25, pAnchor.y - 28, ea.x, ea.y, '#34d399', 6, 0.24);
        }
        this._dealDamageToEnemy(target, dmg, true);
        if (times > 1 && t < times - 1) await sleep(180);
      }
    }

    getUltCharge() {
      const req = (this.run && this.run.ship && this.run.ship.activeSkill && this.run.ship.activeSkill.killCost)
        || AD.Data.ULT_KILL_REQ || 10;
      const cur = this.run ? Math.min(req, this.run.ultCharge || 0) : 0;
      return { current: cur, max: req, ready: cur >= req };
    }

    canUseActiveSkill() {
      const c = this.combat;
      if (!c || c.busy || c.ended || !c.ship || !c.ship.activeSkill) return false;
      return this.getUltCharge().ready;
    }

    async useActiveShipSkill() {
      const c = this.combat;
      if (!this.canUseActiveSkill()) {
        AD.Audio.play('error');
        return false;
      }
      const skill = c.ship.activeSkill;
      const req = skill.killCost || AD.Data.ULT_KILL_REQ || 10;
      c.busy = true;
      this._inUltCast = true;
      this.run.ultCharge = Math.max(0, (this.run.ultCharge || 0) - req);
      AD.Audio.play('ultimate');

      const pAnchor = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };
      if (this.stage) {
        this.stage.triggerPlayerCharge(skill.color, 1.3);
        this.stage.screenFlash(skill.color, 0.28);
        this.stage.shake(15, 0.42);
        this.stage.spawnSigil(pAnchor.x, pAnchor.y, skill.color, 'power', 0.85);
        this.stage.spawnRing(pAnchor.x, pAnchor.y, skill.color, 220, 0.58, 5);
      }
      this.emitBanner({
        actor: 'player',
        title: `${skill.icon} 旗舰终极技 · ${skill.name}`,
        subtitle: skill.desc,
        color: skill.color,
        duration: 1700
      });
      this.pushLog('大招', `消耗 ${req} 击杀充能，释放终极技【${skill.name}】！`, skill.color);

      if (skill.id === 'aegis_overdrive') {
        c.player.energy += 2;
        this._drawCards(3);
        if (!c.resonanceTriggeredThisTurn) {
          c.resonanceTriggeredThisTurn = true;
          c.player.energy += 1;
          if (this.stage) this.stage.playResonanceBurst();
          if (this.hasRelic('perpetual_matrix')) this._drawCards(1);
          if (c.player.status.resonanceCore > 0) {
            this._drawCards(c.player.status.resonanceCore);
            c.player.energy += 1;
          }
        }
        c.enemies.forEach((e, i) => {
          if (e.hp <= 0) return;
          if (this.stage) {
            const ea = this.stage.getEnemyAnchor(i, c.enemies.length);
            if (this.stage.spawnAfterimages) this.stage.spawnAfterimages(pAnchor.x, pAnchor.y, ea.x - 50, ea.y, 'aegis', '#38bdf8', 3, 0.36);
            this.stage.spawnBeam(pAnchor.x + 42, pAnchor.y, ea.x, ea.y, '#38bdf8', 14, 0.38, true);
            this.stage.spawnSlash(ea.x, ea.y, '#fde047', 1.35, -0.45);
          }
          this._dealDamageToEnemy(e, 18, true);
        });
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 62, '+2⚡ 抽3牌 全屏18伤!', '#38bdf8', 22);
      } else if (skill.id === 'helios_flare') {
        for (let i = 0; i < c.enemies.length; i++) {
          const e = c.enemies[i];
          if (e.hp <= 0) continue;
          const ea = this.stage ? this.stage.getEnemyAnchor(i, c.enemies.length) : { x: 700, y: 300 };
          if (this.stage) {
            this.stage.spawnOrbital(ea.x, ea.y, '#fb923c', 0.58);
            if (this.stage.spawnSolarFlare) this.stage.spawnSolarFlare(ea.x, ea.y, 175, 0.64);
            this.stage.spawnRing(ea.x, ea.y, '#fde047', 155, 0.48, 4.8);
          }
          this._dealDamageToEnemy(e, 22, true);
          if (e.hp > 0) {
            e.status.burn = (e.status.burn || 0) + 8;
            this._dealDamageToEnemy(e, e.status.burn, true);
          }
        }
      } else if (skill.id === 'bastion_fortress') {
        this._gainPlayerBlock(32, false);
        c.player.status.thorns = (c.player.status.thorns || 0) + 8;
        c.player.status.retainShield = (c.player.status.retainShield || 0) + 15;
        const shockDmg = Math.max(8, Math.floor(c.player.block * 0.5));
        if (this.stage) {
          this.stage.spawnSigil(pAnchor.x, pAnchor.y, '#2dd4bf', 'shield', 0.9);
          this.stage.spawnRing(pAnchor.x, pAnchor.y, '#2dd4bf', 280, 0.6, 5.5);
        }
        c.enemies.forEach((e, i) => {
          if (e.hp <= 0) return;
          if (this.stage) {
            const ea = this.stage.getEnemyAnchor(i, c.enemies.length);
            if (this.stage.spawnShieldWave) this.stage.spawnShieldWave(pAnchor.x + 42, pAnchor.y, ea.x, ea.y, '#2dd4bf', 82, 0.38);
            this.stage.spawnBeam(pAnchor.x + 42, pAnchor.y, ea.x, ea.y, '#2dd4bf', 14, 0.34, true);
          }
          this._dealDamageToEnemy(e, shockDmg, true);
        });
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 66, `+32盾 +8反制 震荡${shockDmg}!`, '#2dd4bf', 21);
      } else if (skill.id === 'spectre_execute') {
        if (this.stage && this.stage.dimScreen) this.stage.dimScreen(0.54);
        c.enemies.forEach((e, i) => {
          if (e.hp <= 0) return;
          this._applyMark(e, 8);
          e.status.vulnerable = (e.status.vulnerable || 0) + 2;
          if (this.stage) {
            const ea = this.stage.getEnemyAnchor(i, c.enemies.length);
            if (this.stage.spawnAfterimages) this.stage.spawnAfterimages(pAnchor.x, pAnchor.y, ea.x - 42, ea.y, 'spectre', '#e879f9', 4, 0.42);
            if (this.stage.spawnExecCut) {
              this.stage.spawnExecCut(ea.x, ea.y, -0.48, '#f43f5e', 300, 0.48);
              this.stage.spawnExecCut(ea.x, ea.y, 0.56, '#e879f9', 270, 0.44);
            }
            this.stage.spawnSlash(ea.x, ea.y, '#e879f9', 1.5, -0.5);
            this.stage.spawnSlash(ea.x, ea.y, '#f43f5e', 1.4, 0.6);
          }
        });
        for (let hit = 0; hit < 2; hit++) {
          c.enemies.forEach(e => {
            if (e.hp > 0) this._dealDamageToEnemy(e, 12 + (e.status.mark || 0), true);
          });
          if (hit === 0) await sleep(160);
        }
        c.player.status.nextAtkBonus = (c.player.status.nextAtkBonus || 0) + 12;
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 62, '死神降临 下击+12!', '#e879f9', 22);
      } else if (skill.id === 'nexus_swarm') {
        c.player.status.drone = (c.player.status.drone || 0) + 6;
        c.player.energy += 2;
        if (this.stage) {
          if (this.stage.dimScreen) this.stage.dimScreen(0.35);
          if (this.stage.spawnChronoRipple) {
            this.stage.spawnChronoRipple(pAnchor.x, pAnchor.y, 310, '#34d399', 0.8);
            this.stage.spawnChronoRipple(pAnchor.x, pAnchor.y, 220, '#a855f7', 0.68);
          }
          this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 62, '+6僚机 +2⚡ 双重齐射!', '#34d399', 22);
        }
        await this._fireDrones(2);
      }

      this._inUltCast = false;

      if (c.enemies.every(e => e.hp <= 0)) {
        this.notify();
        await sleep(360);
        this._handleCombatVictory();
        return true;
      }

      c.busy = false;
      this.notify();
      return true;
    }

    startPlayerTurn() {
      const c = this.combat;
      if (!c || c.ended) return;
      c.turn++;
      this.run.turns++;

      const retain = c.player.status.retainShield || 0;
      c.player.block = retain > 0 ? Math.min(c.player.block, retain) : 0;

      c.cardsPlayedThisTurn = 0;
      c.resonanceTriggeredThisTurn = false;
      c.quantumCapUsedThisTurn = false;
      delete c.player.status.nextAtkBonus;
      delete c.player.status.doubleAtk;

      c.player.energy = c.player.maxEnergy;
      if (c.player.status.nextEnergy > 0) {
        c.player.energy += c.player.status.nextEnergy;
        this.pushLog('蓄能', `星能蓄力生效：额外获得 +${c.player.status.nextEnergy} 能量`, '#38bdf8');
        delete c.player.status.nextEnergy;
      }
      if (c.turn === 1 && this.hasRelic('warp_engine')) {
        c.player.energy += 1;
        this.pushLog('遗物', '跃迁引擎：首回合 +1 能量', '#a855f7');
      }

      let drawCount = (c.ship.draw || 5) + (this.hasRelic('hyper_astrolabe') ? 1 : 0);
      if (c.turn === 1 && this.hasRelic('star_core')) {
        this._gainPlayerBlock(5, true);
        drawCount += 1;
        this.pushLog('遗物', '星核电池：+5 护盾，额外抽 1 牌', '#38bdf8');
      }
      if (c.turn === 1 && this.hasRelic('shadow_cloak')) {
        this._gainPlayerBlock(6, true);
      }
      if (c.turn === 1 && this.hasRelic('hyper_astrolabe')) {
        this._gainPlayerBlock(8, true);
      }
      if (this.hasRelic('stellar_forge')) {
        c.player.status.strength = (c.player.status.strength || 0) + 1;
        this._gainPlayerBlock(4, true);
      }
      if ((c.player.status.fortressAura || 0) > 0) {
        this._gainPlayerBlock(c.player.status.fortressAura, true);
        c.player.status.thorns = (c.player.status.thorns || 0) + 1;
      }
      if ((c.player.status.shadowClone || 0) > 0) {
        const alive = c.enemies.filter(e => e.hp > 0);
        if (alive.length) {
          this._applyMark(alive[Math.floor(Math.random() * alive.length)], c.player.status.shadowClone);
        }
      }
      if ((c.player.status.mothership || 0) > 0) {
        c.player.status.drone = (c.player.status.drone || 0) + c.player.status.mothership;
        this._gainPlayerBlock(5, true);
      }
      if (c.turn <= 2 && this.hasRelic('quantum_duplicator')) {
        c.player.status.doubleAtk = (c.player.status.doubleAtk || 0) + 1;
        this.pushLog('遗物', '量子复制仪：本回合首张攻击牌双发！', '#e879f9');
      }

      c.enemies.forEach(e => {
        if (e.hp > 0) e.intent = e.def.plan(e, c.turn, c);
      });

      this._drawCards(drawCount);
      if (c.turn === 1 && !this.combatStartSnapshot) {
        this._captureCombatStartSnapshot();
      }
      AD.Audio.play('draw');
      this.emitBanner({
        actor: 'system',
        title: `第 ${c.turn} 回合 · 我方行动`,
        subtitle: `能量已充能 (${c.player.energy}/${c.player.maxEnergy}) · 抽取 ${drawCount} 张战术卡牌`,
        color: '#38bdf8',
        duration: 1050
      });
      this.notify();
    }

    _drawCards(count) {
      const c = this.combat;
      if (!c) return;
      for (let i = 0; i < count; i++) {
        if (c.hand.length >= 9) break;
        if (c.drawPile.length === 0) {
          if (c.discardPile.length === 0) break;
          c.drawPile = shuffle(c.discardPile);
          c.discardPile = [];
        }
        const card = c.drawPile.pop();
        if (card) c.hand.push(card);
      }
    }

    canPlayCard(handIndex) {
      const c = this.combat;
      if (!c || c.busy || c.ended) return false;
      const card = c.hand[handIndex];
      if (!card) return false;
      const def = AD.Data.getCardDef(card);
      return c.player.energy >= def.cost;
    }

    _gainPlayerBlock(amount, silent = false) {
      const c = this.combat;
      if (!c || amount <= 0) return;
      c.player.block += amount;
      const p = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };
      if (this.stage) {
        this.stage.spawnFloatingText(p.x, p.y - 42, `+${amount} 盾`, '#38bdf8', 21);
        if (!silent) this.stage.shipAnims.player.shieldPulse = 1;
      }
      const shieldDmg = c.player.status.shieldDamage || 0;
      if (shieldDmg > 0 && !silent) {
        const alive = c.enemies.filter(e => e.hp > 0);
        if (alive.length) {
          const target = alive[Math.floor(Math.random() * alive.length)];
          const idx = c.enemies.indexOf(target);
          const ea = this.stage ? this.stage.getEnemyAnchor(idx, c.enemies.length) : { x: 700, y: 300 };
          if (this.stage) this.stage.spawnBeam(p.x + 30, p.y, ea.x, ea.y, '#38bdf8', 5, 0.2);
          this._dealDamageToEnemy(target, shieldDmg, true);
        }
      }
    }

    _dealDamageToEnemy(enemy, amount, isEffect = false) {
      const c = this.combat;
      if (!c || !enemy || enemy.hp <= 0) return false;
      const idx = c.enemies.indexOf(enemy);
      const ea = this.stage ? this.stage.getEnemyAnchor(idx, c.enemies.length) : { x: 700, y: 300 };

      let remaining = Math.max(0, amount);
      let blocked = 0;
      if (enemy.block > 0 && remaining > 0) {
        blocked = Math.min(enemy.block, remaining);
        enemy.block -= blocked;
        remaining -= blocked;
      }

      if (remaining > 0) {
        enemy.hp = Math.max(0, enemy.hp - remaining);
        if (this.stage) {
          this.stage.triggerEnemyHit(enemy.uid, ea.x, ea.y, false);
          this.stage.spawnFloatingText(ea.x, ea.y - 26, `-${remaining}`, isEffect ? '#fb923c' : '#fde047', remaining >= 15 ? 30 : 24);
        }
        AD.Audio.play('hit');
      } else if (blocked > 0) {
        if (this.stage) {
          this.stage.triggerEnemyHit(enemy.uid, ea.x, ea.y, true);
          this.stage.spawnFloatingText(ea.x, ea.y - 26, `格挡 ${blocked}`, '#7dd3fc', 20);
        }
        AD.Audio.play('blockHit');
      }

      if (!isEffect && (enemy.status.thorns || 0) > 0 && remaining >= 0) {
        this._damagePlayer(enemy.status.thorns, enemy, true);
      }

      // Ultimate Boss (Omega Sovereign) Phase 2 Awakening at <= 50% HP!
      if (enemy.def.ultimateBoss && !enemy.phase2 && enemy.hp > 0 && enemy.hp <= Math.floor(enemy.maxHp * 0.5)) {
        enemy.phase2 = true;
        delete enemy.status.weak;
        delete enemy.status.vulnerable;
        enemy.status.strength = (enemy.status.strength || 0) + 4;
        enemy.block += 35;
        enemy.intent = enemy.def.plan(enemy, c.turn, c);
        if (c.enemies.filter(x => x.hp > 0).length < 3) {
          c.enemies.push(this._spawnEnemy('void_drone', 9));
        }
        AD.Audio.play('resonance');
        if (this.stage) {
          this.stage.screenFlash('#f43f5e', 0.35);
          this.stage.shake(18, 0.45);
          this.stage.spawnRing(ea.x, ea.y, '#facc15', 220, 0.7, 5);
          this.stage.spawnFloatingText(ea.x, ea.y - 68, '⚠ 二阶段觉醒!', '#fde047', 26);
        }
        this.emitBanner({
          actor: 'enemy',
          title: '⚠ 创世欧米茄 · 二阶段觉醒！',
          subtitle: '奇点重塑！净化负面状态 · +4 火力 · +35 护盾 · 召唤虚空节点！',
          color: '#f43f5e',
          duration: 2100
        });
        this.pushLog('觉醒', '创世欧米茄进入二阶段！火力+4，护盾+35，召唤虚空节点！', '#f43f5e');
      }

      if (enemy.hp <= 0) {
        this.run.kills++;
        if (!this._inUltCast) {
          const ultReq = (this.run.ship && this.run.ship.activeSkill && this.run.ship.activeSkill.killCost)
            || AD.Data.ULT_KILL_REQ || 10;
          const prevUlt = this.run.ultCharge || 0;
          if (prevUlt < ultReq) {
            this.run.ultCharge = Math.min(ultReq, prevUlt + 1);
            if (this.stage) {
              const pa = this.stage.getPlayerAnchor();
              if (this.run.ultCharge >= ultReq) {
                AD.Audio.play('resonance');
                this.stage.spawnRing(pa.x, pa.y, '#fde047', 140, 0.5, 4);
                this.stage.spawnFloatingText(pa.x, pa.y - 78, '✦ 旗舰大招已充能就绪!', '#fde047', 21);
              } else {
                this.stage.spawnFloatingText(pa.x, pa.y - 72, `⚡ 大招充能 ${this.run.ultCharge}/${ultReq}`, '#7dd3fc', 17);
              }
            }
            if (this.run.ultCharge >= ultReq) {
              this.pushLog('大招', `击杀充能已满 (${ultReq}/${ultReq})，旗舰终极技随时可释放！`, '#fde047');
            }
          }
        }
        if (this.stage) this.stage.playEnemyExplosion(ea.x, ea.y, enemy.def.color);
        AD.Audio.play('explode');
        this.pushLog('击破', `击毁敌舰【${enemy.def.name}】！`, '#fde047');
        if (this.hasRelic('thermal_reactor') && c.player.hp > 0) {
          const heal = Math.min(c.player.maxHp - c.player.hp, 3);
          if (heal > 0) {
            c.player.hp += heal;
            this.run.hp = c.player.hp;
            if (this.stage) {
              const pa = this.stage.getPlayerAnchor();
              this.stage.spawnFloatingText(pa.x, pa.y - 44, `反应堆 +${heal}❤`, '#fb923c', 18);
            }
          }
        }
        if (this.hasRelic('void_siphon') && c.player.hp > 0) {
          const heal = Math.min(c.player.maxHp - c.player.hp, 5);
          if (heal > 0) {
            c.player.hp += heal;
            this.run.hp = c.player.hp;
            if (this.stage) {
              const pa = this.stage.getPlayerAnchor();
              this.stage.spawnFloatingText(pa.x, pa.y - 54, `吞噬 +${heal}❤`, '#34d399', 19);
            }
          }
        }
        if ((c.player.status.markAmp || 0) > 0) {
          c.player.energy += 1;
          if (this.stage) {
            const pa = this.stage.getPlayerAnchor();
            this.stage.spawnFloatingText(pa.x, pa.y - 68, '死神收割 +1⚡', '#e879f9', 20);
          }
        }
        if (enemy.def.boss) {
          c.enemies.forEach((other, oi) => {
            if (other !== enemy && other.hp > 0) {
              other.hp = 0;
              if (this.stage) {
                const oa = this.stage.getEnemyAnchor(oi, c.enemies.length);
                this.stage.playEnemyExplosion(oa.x, oa.y, other.def.color);
              }
            }
          });
        }
        return true;
      }
      return false;
    }

    _damagePlayer(amount, attacker, isReflect = false) {
      const c = this.combat;
      if (!c || c.ended) return;
      const p = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };
      let rem = Math.max(0, amount);
      let blocked = 0;

      if (c.player.block > 0 && rem > 0) {
        blocked = Math.min(c.player.block, rem);
        c.player.block -= blocked;
        rem -= blocked;
      }

      if (rem > 0) {
        c.player.hp = Math.max(0, c.player.hp - rem);
        this.run.hp = c.player.hp;
        if (this.stage) {
          this.stage.triggerPlayerHit(false);
          this.stage.spawnFloatingText(p.x, p.y - 34, `-${rem}`, '#f43f5e', 28);
        }
        AD.Audio.play('hit');

        if (attacker && attacker.hp > 0 && this.hasRelic('shadow_hull')) {
          attacker.status.burn = (attacker.status.burn || 0) + 3;
          const idx = c.enemies.indexOf(attacker);
          if (this.stage && idx >= 0) {
            const ea = this.stage.getEnemyAnchor(idx, c.enemies.length);
            this.stage.spawnFloatingText(ea.x, ea.y - 54, '+3 灼烧', '#fb923c', 18);
          }
        }
        if (!c.emergencyUsed && c.player.hp > 0 && c.player.hp <= c.player.maxHp * 0.45 && this.hasRelic('emergency_aegis')) {
          c.emergencyUsed = true;
          this._gainPlayerBlock(18, false);
          this.pushLog('遗物', '应急穹顶启动：立即获得 +18 护盾！', '#22d3ee');
          if (this.stage) this.stage.spawnFloatingText(p.x, p.y - 72, '应急穹顶 +18盾!', '#22d3ee', 21);
        }
      } else if (blocked > 0) {
        if (this.stage) {
          this.stage.triggerPlayerHit(true);
          this.stage.spawnFloatingText(p.x, p.y - 34, `格挡 ${blocked}`, '#38bdf8', 21);
        }
        AD.Audio.play('blockHit');
      }

      if (!isReflect && attacker && attacker.hp > 0 && (c.player.status.thorns || 0) > 0) {
        const tDmg = c.player.status.thorns;
        const idx = c.enemies.indexOf(attacker);
        if (this.stage && idx >= 0) {
          const ea = this.stage.getEnemyAnchor(idx, c.enemies.length);
          this.stage.spawnBeam(p.x + 25, p.y, ea.x, ea.y, '#22d3ee', 5, 0.18);
        }
        this._dealDamageToEnemy(attacker, tDmg, true);
      }
    }

    async playCard(handIndex, targetEnemyIndex = null, originRect = null) {
      const c = this.combat;
      if (!c || c.busy || c.ended) return false;
      const card = c.hand[handIndex];
      if (!card) return false;
      const def = AD.Data.getCardDef(card);

      if (c.player.energy < def.cost) {
        AD.Audio.play('error');
        return false;
      }

      const aliveEnemies = c.enemies.filter(e => e.hp > 0);
      if (!aliveEnemies.length) return false;

      let targetEnemy = null;
      if (def.target === 'enemy') {
        if (targetEnemyIndex != null && c.enemies[targetEnemyIndex] && c.enemies[targetEnemyIndex].hp > 0) {
          targetEnemy = c.enemies[targetEnemyIndex];
        } else if (aliveEnemies.length === 1) {
          targetEnemy = aliveEnemies[0];
        } else {
          return false;
        }
      }

      c.busy = true;
      c.player.energy -= def.cost;
      c.hand.splice(handIndex, 1);

      const cardsBefore = c.cardsPlayedThisTurn;
      c.cardsPlayedThisTurn++;
      this.run.cardsPlayedTotal++;
      if (c.cardsPlayedThisTurn > this.run.maxCombo) this.run.maxCombo = c.cardsPlayedThisTurn;
      if (c.cardsPlayedThisTurn > this.stats.bestCombo) {
        this.stats.bestCombo = c.cardsPlayedThisTurn;
        this._saveStats();
      }

      let casts = 1;
      if (def.type === 'attack' && (c.player.status.doubleAtk || 0) > 0) {
        casts = 2;
        c.player.status.doubleAtk--;
        if (c.player.status.doubleAtk <= 0) delete c.player.status.doubleAtk;
      }

      const typeCol = def.type === 'attack' ? '#fb7185' : (def.type === 'skill' ? '#38bdf8' : '#facc15');
      const snapshot = Object.assign({}, c, { cardsPlayedThisTurn: cardsBefore });

      // Build human-readable live effect summary for the Skill Cast Banner & Log!
      const parts = [];
      if (def.dmg != null || def.fromBlock) {
        let hits = def.hits || 1;
        if (def.comboHits && cardsBefore >= (def.comboReq || 3)) hits = def.comboHits;
        const previewDmg = AD.Data.calcCardDamage(def.dmg || 0, snapshot, targetEnemy, def);
        parts.push(def.target === 'all' ? `全体 ${previewDmg} 伤` : `${previewDmg}${hits > 1 ? `×${hits}` : ''} 伤`);
      }
      if (def.block) parts.push(`+${def.block} 护盾`);
      if (def.vuln) parts.push(`+${def.vuln} 易伤`);
      if (def.weak) parts.push(`+${def.weak} 干扰`);
      if (def.burn) parts.push(`+${def.burn} 灼烧`);
      if (def.doubleBurn) parts.push('灼烧翻倍引爆');
      if (def.energy) parts.push(`+${def.energy} 能量`);
      if (def.draw) parts.push(`抽 ${def.draw} 牌`);
      if (def.heal) parts.push(`+${def.heal} 生命`);
      if (def.strength) parts.push(`+${def.strength} 火力`);
      if (def.thorns) parts.push(`+${def.thorns} 反制`);
      if (def.drone) parts.push(`部署 ${def.drone} 伤僚机`);
      if (def.doubleAtk) parts.push('下张攻击双发');
      if (casts === 2) parts.push('双星同步×2!');

      const detailLine = parts.length ? `${def.castTag} · ${parts.join(' / ')}` : def.castTag;
      this.emitBanner({
        actor: 'player',
        title: def.displayName,
        subtitle: detailLine,
        color: typeCol,
        cardInst: card,
        originRect
      });
      this.pushLog('我方', `施放【${def.displayName}】${targetEnemy ? `→ ${targetEnemy.def.name}` : ''}（${parts.join('，') || def.castTag}）`, typeCol);

      // Brief wind-up charge for heavy weapons or powers (only when visual stage exists)
      const chargeVfx = new Set(['beam', 'heavy', 'orbital', 'singularity', 'solar_beam', 'solar_sweep', 'star_salvo', 'shield_wave', 'psi_singularity']);
      if (this.stage && chargeVfx.has(def.vfx)) {
        this.stage.triggerPlayerCharge(typeCol, 1);
        this.notify();
        await sleep(165);
      }

      const pAnchor = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };

      if ((def.type === 'power' || def.exhaust) && this.hasRelic('phase_prism')) {
        this._gainPlayerBlock(5, true);
      }

      for (let castNum = 0; castNum < casts; castNum++) {
        if (def.target === 'enemy' && (!targetEnemy || targetEnemy.hp <= 0)) {
          const remAlive = c.enemies.filter(e => e.hp > 0);
          if (!remAlive.length) break;
          targetEnemy = remAlive[0];
        }

        const audioMap = {
          star_pulse: 'laser',
          star_slash: 'aegis_star',
          star_salvo: 'aegis_star',
          solar_fire: 'burn',
          solar_sweep: 'heavy',
          solar_detonate: 'explode',
          solar_beam: 'heavy',
          shield_ram: 'bastion_ram',
          shield_wave: 'bastion_ram',
          fortress_dome: 'shield',
          shadow_dart: 'slash',
          shadow_mark: 'buff',
          shadow_execute: 'spectre_exec',
          psi_ray: 'laser',
          drone_deploy: 'nexus_drone',
          chrono_stasis: 'nexus_chrono',
          psi_singularity: 'nexus_chrono',
          orbital: 'heavy',
          singularity: 'nexus_chrono',
          beam: 'heavy',
          emp: 'heavy',
          detonate: 'explode',
          plasma: 'burn',
          darkslash: 'spectre_exec',
          power: 'buff',
          warp: 'buff',
          drone: 'nexus_drone',
          rapid: 'laser',
          lance: 'laser',
          lightning: 'laser'
        };
        const audioKey = audioMap[def.vfx] || def.vfx;
        AD.Audio.play(audioKey);

        const aliveAnchors = this.stage
          ? c.enemies.map((e, i) => e.hp > 0 ? this.stage.getEnemyAnchor(i, c.enemies.length) : null).filter(Boolean)
          : [];
        const targetAnchor = (this.stage && targetEnemy)
          ? this.stage.getEnemyAnchor(c.enemies.indexOf(targetEnemy), c.enemies.length)
          : null;

        if (this.stage) {
          this.stage.playCardVfx(def.vfx, pAnchor, targetAnchor, def.target === 'all', aliveAnchors, def.classId);
        }

        // Wait briefly for arcing plasma/solar projectile to travel before numbers pop!
        if (this.stage && (def.vfx === 'plasma' || def.vfx === 'solar_fire')) {
          await sleep(175);
        }

        if (def.selfDmg) {
          c.player.hp = Math.max(1, c.player.hp - def.selfDmg);
          this.run.hp = c.player.hp;
          if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 44, `自损 -${def.selfDmg}❤`, '#f43f5e', 20);
        }

        let gainBlk = def.block || 0;
        if (def.comboBlock && cardsBefore >= (def.comboReq || 2)) gainBlk += def.comboBlock;
        if (def.blockIfEnemyBurn && c.enemies.some(e => e.hp > 0 && (e.status.burn || 0) > 0)) gainBlk += def.blockIfEnemyBurn;
        if (gainBlk > 0) this._gainPlayerBlock(gainBlk, false);
        if (def.doubleBlock && c.player.block > 0) {
          this._gainPlayerBlock(c.player.block, false);
        }

        if (def.heal) {
          const gained = Math.min(c.player.maxHp - c.player.hp, def.heal);
          c.player.hp += gained;
          this.run.hp = c.player.hp;
          if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 52, `+${gained} 生命`, '#34d399', 22);
        }

        if (def.cleanse) {
          delete c.player.status.weak;
          delete c.player.status.vulnerable;
          delete c.player.status.burn;
          if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 60, '负面净化!', '#7dd3fc', 20);
        }

        if (def.dmg != null || def.fromBlock) {
          let hits = def.hits || 1;
          if (def.comboHits && cardsBefore >= (def.comboReq || 3)) hits = def.comboHits;

          if (def.target === 'all') {
            for (let h = 0; h < hits; h++) {
              c.enemies.forEach(e => {
                if (e.hp > 0) {
                  const dmg = AD.Data.calcCardDamage(def.dmg || 0, snapshot, e, def);
                  this._dealDamageToEnemy(e, dmg, false);
                }
              });
              if (hits > 1 && h < hits - 1) await sleep(130);
            }
          } else if (targetEnemy && targetEnemy.hp > 0) {
            let killed = false;
            for (let h = 0; h < hits; h++) {
              if (targetEnemy.hp <= 0) break;
              const hpBefore = targetEnemy.hp;
              const dmg = AD.Data.calcCardDamage(def.dmg || 0, snapshot, targetEnemy, def);
              if (this._dealDamageToEnemy(targetEnemy, dmg, false)) killed = true;
              const hpDealt = Math.max(0, hpBefore - targetEnemy.hp);
              if (def.onHitBlock) this._gainPlayerBlock(def.onHitBlock, false);
              if (def.lifesteal && hpDealt > 0) {
                const healAmt = Math.min(c.player.maxHp - c.player.hp, Math.ceil(hpDealt * def.lifesteal));
                if (healAmt > 0) {
                  c.player.hp += healAmt;
                  this.run.hp = c.player.hp;
                  if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 54, `虹吸 +${healAmt}❤`, '#34d399', 20);
                }
              }
              if (hits > 1 && h < hits - 1) {
                await sleep(130);
                if (this.stage) this.stage.playCardVfx(def.vfx, pAnchor, targetAnchor, false, []);
              }
            }
            if (killed && def.killEnergy) {
              c.player.energy += def.killEnergy;
              if (def.killDraw) this._drawCards(def.killDraw);
              if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 68, `收割回能 +${def.killEnergy}⚡`, '#e879f9', 21);
              this.pushLog('收割', `暗物质刃斩杀回复 +${def.killEnergy} 能量，抽 ${def.killDraw} 牌`, '#e879f9');
            }
          }

          if (castNum === casts - 1) {
            c.firstAttackThisCombat = false;
            delete c.player.status.nextAtkBonus;
          }
        }

        const applyTargets = def.target === 'all'
          ? c.enemies.filter(e => e.hp > 0)
          : (targetEnemy && targetEnemy.hp > 0 ? [targetEnemy] : []);

        for (const t of applyTargets) {
          const ea = this.stage ? this.stage.getEnemyAnchor(c.enemies.indexOf(t), c.enemies.length) : { x: 700, y: 300 };
          if (def.vuln) {
            t.status.vulnerable = (t.status.vulnerable || 0) + def.vuln;
            if (this.stage) this.stage.spawnFloatingText(ea.x, ea.y - 54, `+${def.vuln} 易伤`, '#f43f5e', 18);
          }
          if (def.weak) {
            t.status.weak = (t.status.weak || 0) + def.weak;
            if (this.stage) this.stage.spawnFloatingText(ea.x, ea.y - 54, `+${def.weak} 干扰`, '#c084fc', 18);
          }
          if (def.burn) {
            t.status.burn = (t.status.burn || 0) + def.burn;
            if (this.stage) this.stage.spawnFloatingText(ea.x, ea.y - 54, `+${def.burn} 灼烧`, '#fb923c', 18);
          }
          if (def.mark) {
            this._applyMark(t, def.mark);
          }
          if (def.doubleBurn) {
            if ((t.status.burn || 0) > 0) {
              t.status.burn *= 2;
              if (this.stage) this.stage.spawnFloatingText(ea.x, ea.y - 58, `灼烧翻倍 (${t.status.burn})`, '#fde047', 21);
            } else if (this.stage) {
              this.stage.spawnFloatingText(ea.x, ea.y - 52, '目标无灼烧', '#94a3b8', 17);
            }
          }
          if (def.triggerBurn && (t.status.burn || 0) > 0) {
            const bDmg = t.status.burn;
            if (this.stage) this.stage.spawnRing(ea.x, ea.y, '#fb923c', 135, 0.44, 4.5);
            this._dealDamageToEnemy(t, bDmg, true);
          }
        }

        if (def.allBurn) {
          c.enemies.forEach(e => {
            if (e.hp > 0) e.status.burn = (e.status.burn || 0) + def.allBurn;
          });
        }
        if (def.allWeak) {
          c.enemies.forEach(e => {
            if (e.hp > 0) e.status.weak = (e.status.weak || 0) + def.allWeak;
          });
        }
        if (def.energy) {
          c.player.energy += def.energy;
          if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 56, `+${def.energy}⚡`, '#facc15', 23);
        }
        if (def.comboEnergy && cardsBefore >= (def.comboReq || 3)) {
          c.player.energy += def.comboEnergy;
          if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 58, `连击 +${def.comboEnergy}⚡`, '#fde047', 21);
        }
        if (def.draw) this._drawCards(def.draw);
        if (def.strength) c.player.status.strength = (c.player.status.strength || 0) + def.strength;
        if (def.thorns) c.player.status.thorns = (c.player.status.thorns || 0) + def.thorns;
        if (def.drone) c.player.status.drone = (c.player.status.drone || 0) + def.drone;
        if (def.triggerDrones) await this._fireDrones(def.triggerDrones);
        if (def.shieldDamage) c.player.status.shieldDamage = (c.player.status.shieldDamage || 0) + def.shieldDamage;
        if (def.nextAtkBonus) c.player.status.nextAtkBonus = (c.player.status.nextAtkBonus || 0) + def.nextAtkBonus;
        if (def.doubleAtk) c.player.status.doubleAtk = (c.player.status.doubleAtk || 0) + def.doubleAtk;
        if (def.retainShield) c.player.status.retainShield = Math.max(c.player.status.retainShield || 0, def.retainShield);
        if (def.resonanceCore) c.player.status.resonanceCore = (c.player.status.resonanceCore || 0) + def.resonanceCore;
        if (def.nextEnergy) c.player.status.nextEnergy = (c.player.status.nextEnergy || 0) + def.nextEnergy;
        if (def.burnAura) c.player.status.burnAura = (c.player.status.burnAura || 0) + def.burnAura;
        if (def.attackLaser) c.player.status.attackLaser = (c.player.status.attackLaser || 0) + def.attackLaser;
        if (def.fortressAura) c.player.status.fortressAura = (c.player.status.fortressAura || 0) + def.fortressAura;
        if (def.shadowClone) c.player.status.shadowClone = (c.player.status.shadowClone || 0) + def.shadowClone;
        if (def.markAmp) c.player.status.markAmp = (c.player.status.markAmp || 0) + def.markAmp;
        if (def.mothership) c.player.status.mothership = (c.player.status.mothership || 0) + def.mothership;

        if (def.type === 'attack' && (c.player.status.attackLaser || 0) > 0) {
          const alive = c.enemies.filter(e => e.hp > 0);
          if (alive.length) {
            const randE = alive[Math.floor(Math.random() * alive.length)];
            const rIdx = c.enemies.indexOf(randE);
            if (this.stage) {
              const rea = this.stage.getEnemyAnchor(rIdx, c.enemies.length);
              this.stage.spawnBeam(pAnchor.x + 25, pAnchor.y - 30, rea.x, rea.y, '#f43f5e', 5, 0.2);
            }
            this._dealDamageToEnemy(randE, c.player.status.attackLaser, true);
          }
        }

        if (castNum < casts - 1) {
          this.notify();
          await sleep(240);
        }
      }

      if (def.type === 'power') {
        // Active power
      } else if (def.exhaust) {
        c.exhaustPile.push(card);
      } else {
        c.discardPile.push(card);
      }

      if (c.cardsPlayedThisTurn === 3 && !c.quantumCapUsedThisTurn && this.hasRelic('quantum_cap')) {
        c.quantumCapUsedThisTurn = true;
        c.player.energy += 1;
        this.pushLog('遗物', '量子电容器触发：返还 +1 能量', '#facc15');
        if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 68, '量子电容 +1⚡', '#facc15', 20);
        AD.Audio.play('buff');
      }

      const resReq = this.getResonanceThreshold();
      if (c.cardsPlayedThisTurn >= resReq && !c.resonanceTriggeredThisTurn) {
        c.resonanceTriggeredThisTurn = true;
        c.player.energy += 1;
        AD.Audio.play('resonance');
        if (this.stage) this.stage.playResonanceBurst();
        if (this.hasRelic('perpetual_matrix')) this._drawCards(1);
        this.emitBanner({
          actor: 'system',
          title: '✦ 星辰谐振爆发！',
          subtitle: `单回合 ${resReq} 连击达成 · 立即回复 +1 能量` + (this.hasRelic('perpetual_matrix') ? ' + 抽 1 牌' : '') + (this.hasRelic('pulse_amp') ? ' + 全体 9 伤！' : ''),
          color: '#fde047',
          duration: 1350
        });
        this.pushLog('谐振', `触发「星辰谐振」(${resReq}连) 回复 +1 能量！`, '#fde047');

        if (c.player.status.resonanceCore > 0) {
          this._drawCards(c.player.status.resonanceCore);
          c.player.energy += 1;
        }
        if (this.hasRelic('pulse_amp')) {
          c.enemies.forEach((e, i) => {
            if (e.hp > 0) {
              if (this.stage) {
                const ea = this.stage.getEnemyAnchor(i, c.enemies.length);
                this.stage.spawnBeam(pAnchor.x + 30, pAnchor.y, ea.x, ea.y, '#fde047', 9, 0.3, true);
              }
              this._dealDamageToEnemy(e, 9, true);
            }
          });
        }
      }

      if (c.player.hp <= 0) {
        this._handleDefeat();
        return true;
      }
      if (c.enemies.every(e => e.hp <= 0)) {
        this.notify();
        await sleep(420);
        this._handleCombatVictory();
        return true;
      }

      c.busy = false;
      this.notify();
      return true;
    }

    async endPlayerTurn() {
      const c = this.combat;
      if (!c || c.busy || c.ended) return;
      c.busy = true;
      AD.Audio.play('click');

      while (c.hand.length > 0) c.discardPile.push(c.hand.pop());
      this.notify();

      const pAnchor = this.stage ? this.stage.getPlayerAnchor() : { x: 220, y: 300 };

      if ((c.player.status.drone || 0) > 0) {
        const alive = c.enemies.filter(e => e.hp > 0);
        if (alive.length) {
          const target = alive[Math.floor(Math.random() * alive.length)];
          const idx = c.enemies.indexOf(target);
          const ea = this.stage ? this.stage.getEnemyAnchor(idx, c.enemies.length) : { x: 700, y: 300 };
          this.emitBanner({ actor: 'player', title: '✦ 蜂群僚机自动齐射', subtitle: `锁定 ${target.def.name} · 造成 ${c.player.status.drone} 点伤害`, color: '#34d399', duration: 900 });
          AD.Audio.play('laser');
          if (this.stage) this.stage.spawnBeam(pAnchor.x + 25, pAnchor.y - 28, ea.x, ea.y, '#34d399', 6, 0.26);
          this._dealDamageToEnemy(target, c.player.status.drone, true);
          this.notify();
          await sleep(280);
        }
      }

      if ((c.player.status.burnAura || 0) > 0) {
        c.enemies.forEach(e => {
          if (e.hp > 0) e.status.burn = (e.status.burn || 0) + c.player.status.burnAura;
        });
        this.pushLog('聚变炉', `全体敌舰施加 +${c.player.status.burnAura} 灼烧`, '#fb923c');
      }

      let burnedAny = false;
      for (const e of c.enemies) {
        if (e.hp > 0 && (e.status.burn || 0) > 0) {
          burnedAny = true;
          const b = e.status.burn;
          const ea = this.stage ? this.stage.getEnemyAnchor(c.enemies.indexOf(e), c.enemies.length) : { x: 700, y: 300 };
          AD.Audio.play('burn');
          if (this.stage) {
            this.stage.spawnRing(ea.x, ea.y, '#fb923c', 82, 0.34, 3);
            this.stage.spawnParticles(ea.x, ea.y, '#fb923c', 20, { speedMax: 200 });
          }
          this._dealDamageToEnemy(e, b, true);
          e.status.burn = Math.floor(b / 2);
          if (e.status.burn <= 0) delete e.status.burn;
        }
      }
      if (burnedAny) {
        this.pushLog('灼烧', '敌舰等离子灼烧结算完毕', '#fb923c');
        this.notify();
        await sleep(320);
      }

      if (c.enemies.every(e => e.hp <= 0)) {
        await sleep(300);
        this._handleCombatVictory();
        return;
      }

      if (c.player.status.weak) {
        c.player.status.weak--;
        if (c.player.status.weak <= 0) delete c.player.status.weak;
      }
      if (c.player.status.vulnerable) {
        c.player.status.vulnerable--;
        if (c.player.status.vulnerable <= 0) delete c.player.status.vulnerable;
      }

      // Enemy turn with telegraphed wind-up & action banners!
      const activeEnemies = c.enemies.slice();
      for (const enemy of activeEnemies) {
        if (enemy.hp <= 0 || c.ended) continue;
        enemy.block = 0;
        const intent = enemy.intent;
        if (!intent) continue;

        const idx = c.enemies.indexOf(enemy);
        const ea = this.stage ? this.stage.getEnemyAnchor(idx, c.enemies.length) : { x: 700, y: 300 };

        // Describe enemy skill clearly in banner + log
        let summary = '';
        if (intent.type === 'attack' || intent.type === 'attackBlock' || intent.type === 'attackDebuff') {
          const d = this.calcEnemyIntentDamage(enemy, intent);
          summary = `攻击造成 ${d} 点伤害` + (intent.block ? ` + ${intent.block} 护盾` : '') + (intent.status ? ` + 施加 ${intent.statusVal} ${AD.Data.STATUS_META[intent.status].name}` : '');
        } else if (intent.type === 'multiAttack') {
          const d = this.calcEnemyIntentDamage(enemy, intent);
          summary = `连射 ${d} × ${intent.hits} 次（总计 ${d * intent.hits} 伤害）`;
        } else if (intent.type === 'block') {
          summary = `展开高能护盾 +${intent.block}`;
        } else if (intent.type === 'buff' || intent.type === 'charge') {
          summary = `强化自身` + (intent.status ? ` +${intent.statusVal} ${AD.Data.STATUS_META[intent.status].name}` : '') + (intent.block ? ` + ${intent.block} 盾` : '');
        } else if (intent.type === 'debuff') {
          summary = `向我方发射战术干扰` + (intent.block ? ` 并 +${intent.block} 盾` : '');
        } else if (intent.type === 'summon') {
          summary = `撕开虚空召唤浮游炮增援 +${intent.block} 盾`;
        }

        this.emitBanner({
          actor: 'enemy',
          title: `⚠ ${enemy.def.name} · ${intent.label}`,
          subtitle: summary,
          color: enemy.def.color,
          duration: 1050
        });
        this.pushLog('敌方', `${enemy.def.name} 施放【${intent.label}】— ${summary}`, enemy.def.color);

        // Telegraphed wind-up animation before enemy strikes!
        if (this.stage) {
          this.stage.triggerEnemyCharge(enemy.uid, ea.x, ea.y, enemy.def.color);
          await sleep(220);
        }

        if (intent.block) {
          enemy.block += intent.block;
          AD.Audio.play('shield');
          if (this.stage) {
            this.stage.spawnRing(ea.x, ea.y, '#38bdf8', 82, 0.36, 3.2);
            this.stage.spawnFloatingText(ea.x, ea.y - 36, `+${intent.block} 盾`, '#38bdf8', 20);
          }
        }

        if (intent.type === 'attack' || intent.type === 'multiAttack' || intent.type === 'attackBlock' || intent.type === 'attackDebuff') {
          const hits = intent.hits || 1;
          const dmg = this.calcEnemyIntentDamage(enemy, intent);
          for (let h = 0; h < hits; h++) {
            if (enemy.hp <= 0 || c.player.hp <= 0) break;
            if (this.stage) {
              this.stage.triggerEnemyLunge(enemy.uid);
              this.stage.playEnemyAttackVfx(intent.vfx || (dmg >= 16 ? 'heavy' : 'laser'), ea, pAnchor, enemy.def.color);
            }
            AD.Audio.play(dmg >= 16 || intent.vfx === 'beam' ? 'heavy' : (intent.vfx === 'slash' ? 'slash' : 'laser'));
            if (this.stage && intent.vfx === 'plasma') await sleep(170);
            this._damagePlayer(dmg, enemy, false);
            this.notify();
            if (hits > 1 && h < hits - 1) await sleep(210);
          }
          if (intent.type === 'attackDebuff' && c.player.hp > 0 && intent.status) {
            c.player.status[intent.status] = (c.player.status[intent.status] || 0) + intent.statusVal;
            if (this.stage) {
              const meta = AD.Data.STATUS_META[intent.status];
              this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 62, `+${intent.statusVal} ${meta.name}`, meta.color, 19);
            }
          }
        } else if (intent.type === 'buff' || intent.type === 'charge') {
          if (intent.status) {
            enemy.status[intent.status] = (enemy.status[intent.status] || 0) + intent.statusVal;
            const meta = AD.Data.STATUS_META[intent.status];
            if (this.stage) {
              this.stage.spawnSigil(ea.x, ea.y, meta.color, 'power', 0.55);
              this.stage.spawnFloatingText(ea.x, ea.y - 54, `+${intent.statusVal} ${meta.name}`, meta.color, 20);
            }
          }
          AD.Audio.play('buff');
        } else if (intent.type === 'debuff') {
          if (intent.status) {
            c.player.status[intent.status] = (c.player.status[intent.status] || 0) + intent.statusVal;
            const meta = AD.Data.STATUS_META[intent.status];
            if (this.stage) this.stage.spawnFloatingText(pAnchor.x, pAnchor.y - 52, `+${intent.statusVal} ${meta.name}`, meta.color, 19);
          }
          if (intent.status2) {
            c.player.status[intent.status2] = (c.player.status[intent.status2] || 0) + intent.statusVal2;
          }
          if (this.stage) this.stage.spawnLightning(ea.x - 28, ea.y, pAnchor.x, pAnchor.y, '#c084fc', 0.34);
          AD.Audio.play('burn');
        } else if (intent.type === 'summon') {
          const aliveCount = c.enemies.filter(e => e.hp > 0).length;
          if (aliveCount < 3) {
            const spawned = this._spawnEnemy(intent.summonId || 'void_drone', c.node.layer);
            c.enemies.push(spawned);
            AD.Audio.play('buff');
            if (this.stage) {
              const sIdx = c.enemies.length - 1;
              const sa = this.stage.getEnemyAnchor(sIdx, c.enemies.length);
              this.stage.spawnVortex(sa.x, sa.y, '#a855f7', 0.55);
              this.stage.spawnFloatingText(sa.x, sa.y - 36, '增援抵达!', '#c084fc', 20);
            }
          }
        }

        if (enemy.status.weak) {
          enemy.status.weak--;
          if (enemy.status.weak <= 0) delete enemy.status.weak;
        }
        if (enemy.status.vulnerable) {
          enemy.status.vulnerable--;
          if (enemy.status.vulnerable <= 0) delete enemy.status.vulnerable;
        }

        this.notify();
        if (c.player.hp <= 0) {
          await sleep(300);
          this._handleDefeat();
          return;
        }
        if (c.enemies.every(e => e.hp <= 0)) {
          await sleep(320);
          this._handleCombatVictory();
          return;
        }
        await sleep(380);
      }

      if ((c.player.status.burn || 0) > 0 && c.player.hp > 0) {
        const b = c.player.status.burn;
        AD.Audio.play('burn');
        this._damagePlayer(b, null, true);
        c.player.status.burn = Math.floor(b / 2);
        if (c.player.status.burn <= 0) delete c.player.status.burn;
        this.notify();
        await sleep(280);
        if (c.player.hp <= 0) {
          this._handleDefeat();
          return;
        }
      }

      c.busy = false;
      this.startPlayerTurn();
    }

    calcEnemyIntentDamage(enemy, intent) {
      if (!intent || intent.value == null) return 0;
      const diff = this.getDifficultyDef();
      let dmg = Math.round(intent.value * (diff.dmgMult || 1)) + (enemy.status.strength || 0);
      if ((enemy.status.weak || 0) > 0) dmg = Math.floor(dmg * 0.75);
      if (this.combat && (this.combat.player.status.vulnerable || 0) > 0) dmg = Math.floor(dmg * 1.5);
      return Math.max(0, dmg);
    }

    _handleCombatVictory() {
      const c = this.combat;
      if (!c || c.ended) return;
      c.ended = true;
      c.busy = false;
      this.combatStartSnapshot = null;
      this._preCombatRunState = null;
      this.run.hp = c.player.hp;

      let healMsg = '';
      if (this.hasRelic('nano_bay')) {
        const gained = Math.min(this.run.maxHp - this.run.hp, 6);
        this.run.hp += gained;
        if (gained > 0) healMsg = `纳米修复舱恢复 +${gained} 生命`;
      }

      AD.Audio.play('victory');

      const diff = this.getDifficultyDef();
      if (c.node.type === 'boss') {
        if ((this.run.act || 1) >= 4) {
          this.stats.wins++;
          this.stats.bestAct = 4;
          this._saveStats();
          this.lastRunReport = (AD.Account && AD.Account.getActiveAccount())
            ? AD.Account.recordRunResult(this.run, true)
            : null;
          this.stats = this._loadStats();
          this.clearSavedRun();
          this.screen = 'victory';
          this.notify();
          return;
        }
        const clearedAct = this.run.act || 1;
        const healAmt = Math.min(this.run.maxHp - this.run.hp, Math.round(this.run.maxHp * (diff.bossHealPct || 0.25)));
        this.run.hp += healAmt;
        let bossCredits = 85 + clearedAct * 28;
        if (this.hasRelic('bounty_scanner')) bossCredits = Math.round(bossCredits * 1.35);
        this.run.credits += bossCredits;

        this.actClear = {
          clearedAct,
          nextAct: clearedAct + 1,
          bossName: (AD.Data.ACTS[clearedAct] || AD.Data.ACTS[1]).bossName,
          credits: bossCredits,
          healAmt,
          bossRelics: AD.Data.rollBossRelics(this.run.relics, 3),
          relicPicked: null,
          rareCards: AD.Data.rollRewardCards(3, true, true, this.run.ship.id),
          cardResolved: false
        };
        this.screen = 'act_clear';
        this.notify();
        return;
      }

      const actScale = (this.run.act || 1);
      const isElite = c.node.type === 'elite';
      let credits = isElite ? (60 + actScale * 14 + Math.floor(Math.random() * 18)) : (26 + actScale * 8 + Math.floor(Math.random() * 14));
      if (this.hasRelic('bounty_scanner')) credits = Math.round(credits * 1.35);
      this.run.credits += credits;

      let grantedRelic = null;
      if (isElite || Math.random() < 0.16) {
        grantedRelic = this.grantRandomRelic();
      }

      let droppedPotion = null;
      if (isElite || Math.random() < 0.38) {
        droppedPotion = AD.Data.rollRandomPotion();
      }

      this.reward = {
        isElite,
        credits,
        relic: grantedRelic,
        potion: droppedPotion,
        potionTaken: false,
        healMsg,
        cards: AD.Data.rollRewardCards(3, isElite, false, this.run.ship.id),
        cardTaken: false,
        cardSkipped: false,
        pickedCard: null
      };
      this.screen = 'reward';
      this.notify();
      if (grantedRelic) {
        this.emitLootReveal([{
          kind: 'relic',
          relic: grantedRelic,
          badge: isElite ? '精英击破 · 掉落遗物' : '深空战利品 · 获得遗物'
        }]);
      }
    }

    _handleDefeat() {
      const c = this.combat;
      if (c) { c.ended = true; c.busy = false; }
      this.combatStartSnapshot = null;
      this._preCombatRunState = null;
      this.run.hp = 0;
      this.lastRunReport = (AD.Account && AD.Account.getActiveAccount())
        ? AD.Account.recordRunResult(this.run, false)
        : null;
      this.stats = this._loadStats();
      this.clearSavedRun();
      AD.Audio.play('defeat');
      this.screen = 'defeat';
      this.notify();
    }

    grantRandomRelic() {
      const owned = new Set(this.run.relics);
      const pool = Object.values(AD.Data.RELICS).filter(r => r.rarity !== 'starter' && r.rarity !== 'boss' && !owned.has(r.id));
      if (!pool.length) {
        this.run.credits += 80;
        return null;
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.run.relics.push(pick.id);
      return pick;
    }

    pickActBossRelic(index) {
      if (this.screen !== 'act_clear' || !this.actClear || this.actClear.relicPicked) return;
      const relic = this.actClear.bossRelics[index];
      if (!relic) return;
      this.run.relics.push(relic.id);
      this.actClear.relicPicked = relic;
      AD.Audio.play('resonance');
      this.notify();
      this.emitLootReveal([{ kind: 'relic', relic, badge: '已装配 · 大关传奇遗物' }]);
    }

    pickActRareCard(index) {
      if (this.screen !== 'act_clear' || !this.actClear || this.actClear.cardResolved) return;
      const card = this.actClear.rareCards[index];
      if (!card) return;
      this.run.deck.push(card);
      this.actClear.cardResolved = true;
      AD.Audio.play('buff');
      this.notify();
      this.emitLootReveal([{ kind: 'card', card, badge: '已收入 · 稀有战术卡牌' }]);
    }

    skipActRareCard() {
      if (this.screen !== 'act_clear' || !this.actClear || this.actClear.cardResolved) return;
      this.run.credits += 25;
      this.actClear.cardResolved = true;
      AD.Audio.play('click');
      this.notify();
    }

    advanceToNextAct() {
      if (this.screen !== 'act_clear' || !this.actClear) return;
      const nextAct = this.actClear.nextAct;
      const nextInfo = AD.Data.ACTS[nextAct] || AD.Data.ACTS[4];
      this.run.act = nextAct;
      this.run.actFloor = 0;
      this.run.actMaxFloors = nextInfo.layers;
      this.run.currentNodeId = null;
      this.run.map = this.generateStarMap(nextAct);
      if (nextAct > (this.stats.bestAct || 1)) {
        this.stats.bestAct = nextAct;
        this._saveStats();
      }
      this.actClear = null;
      this.screen = 'map';
      AD.Audio.play('buff');
      this.notify();
    }

    claimRewardPotion() {
      if (!this.reward || !this.reward.potion || this.reward.potionTaken) return false;
      const pot = this.reward.potion;
      const ok = this.addPotion(pot.id);
      if (!ok) {
        AD.Audio.play('error');
        return false;
      }
      this.reward.potionTaken = true;
      AD.Audio.play('buff');
      this.notify();
      this.emitLootReveal([{ kind: 'potion', potion: pot, badge: '已装填 · 战术合剂' }]);
      return true;
    }

    pickRewardCard(index) {
      if (!this.reward || this.reward.cardTaken) return;
      const card = this.reward.cards[index];
      if (!card) return;
      this.run.deck.push(card);
      this.reward.cardTaken = true;
      this.reward.pickedCard = card;
      AD.Audio.play('buff');
      // Stay on reward screen so player never misses unclaimed potions / relics!
      this.notify();
      this.emitLootReveal([{ kind: 'card', card, badge: '已收入卡组 · 新卡牌' }]);
    }

    skipRewardCard() {
      if (!this.reward || this.reward.cardTaken) return;
      this.run.credits += 15;
      this.reward.cardTaken = true;
      this.reward.cardSkipped = true;
      AD.Audio.play('click');
      this.notify();
    }

    getUnclaimedRewardItems() {
      const missing = [];
      if (this.screen === 'reward' && this.reward) {
        if (!this.reward.cardTaken) missing.push('🃏 免费 3 选 1 战术卡牌（或跳过换 +15 星币）');
        const hasPotSlot = this.run && this.run.potions.some(p => !p);
        if (this.reward.potion && !this.reward.potionTaken && hasPotSlot) {
          missing.push(`🧪 掉落的战术合剂【${this.reward.potion.name}】`);
        }
      } else if (this.screen === 'act_clear' && this.actClear) {
        if (!this.actClear.relicPicked && this.actClear.bossRelics.length > 0) {
          missing.push('👑 传奇 Boss 遗物三选一');
        }
        if (!this.actClear.cardResolved) {
          missing.push('★ 必出稀有战术卡牌三选一（或换 +25 星币）');
        }
      }
      return missing;
    }

    leaveReward() {
      if (this.screen !== 'reward') return;
      this.reward = null;
      this.screen = 'map';
      AD.Audio.play('click');
      this.notify();
    }

    // === REST STATION ===
    restHeal() {
      if (this.screen !== 'rest') return;
      const diff = this.getDifficultyDef();
      const amt = Math.round(this.run.maxHp * (diff.restHealPct || 0.30));
      this.run.hp = Math.min(this.run.maxHp, this.run.hp + amt);
      AD.Audio.play('heal');
      this.screen = 'map';
      this.notify();
    }

    restUpgradeCard(cardUid) {
      if (this.screen !== 'rest') return;
      const card = this.run.deck.find(c => c.uid === cardUid && !c.upgraded);
      if (!card) return;
      const beforeCard = { uid: card.uid, id: card.id, upgraded: false };
      card.upgraded = true;
      const afterCard = { uid: card.uid, id: card.id, upgraded: true };
      AD.Audio.play('resonance');
      this.screen = 'map';
      this.notify();
      this.emitLootReveal([{ kind: 'upgrade', beforeCard, afterCard, badge: '干船坞超频强化完成' }]);
    }

    restSupply() {
      if (this.screen !== 'rest') return;
      this.run.credits += 25;
      const pot = AD.Data.rollRandomPotion();
      const added = this.addPotion(pot.id);
      if (!added) {
        this.run.credits += 25; // bonus if belt full
      }
      AD.Audio.play('buff');
      this.screen = 'map';
      this.notify();
      if (added) {
        this.emitLootReveal([{ kind: 'potion', potion: pot, badge: '星港补给 · 获得合剂' }]);
      }
    }

    // === BLACK MARKET SHOP ===
    openShop() {
      const isFinalShop = (this.run.act || 1) >= 4;
      const classCount = isFinalShop ? 4 : 3;
      const rolled = [
        ...AD.Data.rollRewardCards(classCount, isFinalShop, false, this.run.ship.id),
        ...AD.Data.rollNeutralCards(1)
      ];
      const discountIdx = Math.floor(Math.random() * rolled.length);
      const cards = rolled.map((c, idx) => {
        const def = AD.Data.getCardDef(c);
        const origPrice = def.rarity === 'rare' ? 118 : def.rarity === 'uncommon' ? 78 : 50;
        const discount = idx === discountIdx;
        return { card: c, origPrice, price: discount ? Math.round(origPrice * 0.5) : origPrice, discount, sold: false };
      });
      const owned = new Set(this.run.relics);
      const relicPool = shuffle(Object.values(AD.Data.RELICS).filter(r => r.rarity !== 'starter' && r.rarity !== 'boss' && !owned.has(r.id)));
      const relics = relicPool.slice(0, 2).map(r => ({
        relic: r,
        price: r.rarity === 'rare' ? 145 : r.rarity === 'uncommon' ? 118 : 92,
        sold: false
      }));
      const potPool = shuffle(Object.values(AD.Data.POTIONS));
      const potions = potPool.slice(0, isFinalShop ? 3 : 2).map(p => ({ potion: p, price: p.price, sold: false }));
      const quote = isFinalShop
        ? '“前方就是最终 Boss「创世欧米茄」了！把所有星币都花光吧，带进坟墓可没用！”'
        : AD.Data.MERCHANT_LINES[Math.floor(Math.random() * AD.Data.MERCHANT_LINES.length)];

      this.shop = { cards, relics, potions, purgePrice: 55, purged: false, quote };
      this.screen = 'shop';
      this.notify();
    }

    buyShopCard(index) {
      if (this.screen !== 'shop' || !this.shop) return;
      const item = this.shop.cards[index];
      if (!item || item.sold || this.run.credits < item.price) {
        if (this.shop && item && !item.sold) this.shop.quote = '“星币不够啊船长，去击毁几艘巡逻舰再回来吧。”';
        AD.Audio.play('error'); this.notify(); return;
      }
      this.run.credits -= item.price;
      this.run.deck.push(item.card);
      item.sold = true;
      this.shop.quote = `“好眼光！【${AD.Data.getCardDef(item.card).displayName}】已经写入你的战术核心。”`;
      AD.Audio.play('buff');
      this.notify();
    }

    buyShopRelic(index) {
      if (this.screen !== 'shop' || !this.shop) return;
      const item = this.shop.relics[index];
      if (!item || item.sold || this.run.credits < item.price) {
        if (this.shop && item && !item.sold) this.shop.quote = '“这件遗物可不赊账，星币差一点都不行。”';
        AD.Audio.play('error'); this.notify(); return;
      }
      this.run.credits -= item.price;
      this.run.relics.push(item.relic.id);
      item.sold = true;
      this.shop.quote = `“【${item.relic.name}】归你了，祝你在星渊深处活下来！”`;
      AD.Audio.play('buff');
      this.notify();
    }

    buyShopPotion(index) {
      if (this.screen !== 'shop' || !this.shop) return;
      const item = this.shop.potions[index];
      if (!item || item.sold || this.run.credits < item.price) {
        if (this.shop && item && !item.sold) this.shop.quote = '“预算不够？先看看旁边的五折特价吧。”';
        AD.Audio.play('error'); this.notify(); return;
      }
      if (!this.addPotion(item.potion.id)) {
        this.shop.quote = '“你的 3 个合剂挂槽都满啦！先在顶部右键丢弃或使用一支吧。”';
        AD.Audio.play('error'); this.notify(); return;
      }
      this.run.credits -= item.price;
      item.sold = true;
      this.shop.quote = `“【${item.potion.name}】已装填进你的顶部战术合剂槽！”`;
      AD.Audio.play('buff');
      this.notify();
    }

    purgeCardInShop(cardUid) {
      if (this.screen !== 'shop' || !this.shop || this.shop.purged) return;
      if (this.run.credits < this.shop.purgePrice || this.run.deck.length <= 5) {
        AD.Audio.play('error'); return;
      }
      const idx = this.run.deck.findIndex(c => c.uid === cardUid);
      if (idx < 0) return;
      this.run.credits -= this.shop.purgePrice;
      const removed = this.run.deck.splice(idx, 1)[0];
      this.shop.purged = true;
      this.shop.quote = `“已彻底销毁【${AD.Data.getCardDef(removed).displayName}】，现在你的核心卡上手快多了！”`;
      AD.Audio.play('slash');
      this.notify();
    }

    leaveShop() {
      AD.Audio.play('click');
      this.screen = 'map';
      this.notify();
    }

    // === MYSTERY EVENT ===
    openEvent() {
      const unseen = AD.Data.EVENTS.filter(ev => !this.run.seenEvents.includes(ev.id));
      const pool = unseen.length ? unseen : AD.Data.EVENTS;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      this.run.seenEvents.push(picked.id);
      this.currentEvent = { def: picked, resolvedText: null };
      this.screen = 'event';
      this.notify();
    }

    chooseEventOption(index) {
      if (this.screen !== 'event' || !this.currentEvent || this.currentEvent.resolvedText) return;
      const choice = this.currentEvent.def.choices[index];
      if (!choice || !choice.canChoose(this.run)) return;

      const revealed = [];
      const api = {
        grantRandomRelic: () => {
          const r = this.grantRandomRelic();
          if (r) revealed.push({ kind: 'relic', relic: r, badge: '事件回收 · 星际遗物' });
          return r;
        },
        grantRandomPotion: () => {
          const p = AD.Data.rollRandomPotion();
          if (this.addPotion(p.id)) {
            revealed.push({ kind: 'potion', potion: p, badge: '事件获取 · 战术合剂' });
            return p;
          }
          this.run.credits += 30;
          return null;
        },
        addRandomCard: (rarity, upgraded, forceClass = null) => {
          const targetCls = forceClass || (this.run && this.run.ship ? this.run.ship.id : 'aegis');
          let pool = Object.values(AD.Data.CARDS).filter(c => c.classId === targetCls && c.rarity === rarity);
          if (!pool.length) pool = Object.values(AD.Data.CARDS).filter(c => c.classId === targetCls && c.rarity !== 'starter');
          const pick = pool[Math.floor(Math.random() * pool.length)];
          const inst = AD.Data.createCard(pick.id, upgraded);
          this.run.deck.push(inst);
          revealed.push({ kind: 'card', card: inst, badge: upgraded ? '事件获得 · 已超频卡牌' : '事件获得 · 战术卡牌' });
          return inst;
        },
        upgradeRandomCards: (count = 1) => {
          const pool = this.run.deck.filter(c => !c.upgraded);
          const upgradedList = [];
          for (let i = 0; i < count && pool.length > 0; i++) {
            const idx = Math.floor(Math.random() * pool.length);
            const picked = pool.splice(idx, 1)[0];
            const beforeCard = { uid: picked.uid, id: picked.id, upgraded: false };
            picked.upgraded = true;
            const afterCard = { uid: picked.uid, id: picked.id, upgraded: true };
            upgradedList.push(picked);
            revealed.push({ kind: 'upgrade', beforeCard, afterCard, badge: '随机超频强化揭晓' });
          }
          return upgradedList;
        },
        recordRemovedCard: (removed) => {
          if (removed) revealed.push({ kind: 'remove', card: removed, badge: '卡组精简 · 已移除卡牌' });
        }
      };

      const msg = choice.resolve(this.run, api);
      this.currentEvent.resolvedText = msg;
      this.currentEvent.revealedItems = revealed;
      AD.Audio.play(revealed.some(x => x.kind === 'upgrade' || x.kind === 'relic') ? 'resonance' : 'buff');
      this.notify();
      if (revealed.length > 0) {
        this.emitLootReveal(revealed);
      }
    }

    leaveEvent() {
      AD.Audio.play('click');
      this.screen = 'map';
      this.notify();
    }

    returnToTitle() {
      this.saveRunState();
      this.screen = 'title';
      this.combat = null;
      this.combatStartSnapshot = null;
      this._preCombatRunState = null;
      this.notify();
    }
  }

  AD.Game = new GameEngine();
})(window.AD = window.AD || {});
