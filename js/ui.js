(function (AD) {
  'use strict';

  const NODE_META = {
    combat: { icon: '⚔', label: '遭遇战', color: '#fb7185' },
    elite: { icon: '💀', label: '精英舰队', color: '#facc15' },
    rest: { icon: '🛰', label: '空间站', color: '#34d399' },
    shop: { icon: '◈', label: '黑市港', color: '#38bdf8' },
    event: { icon: '✦', label: '深空奇点', color: '#c084fc' },
    boss: { icon: '👑', label: '星渊母舰', color: '#f43f5e' }
  };

  class UIController {
    constructor() {
      this.topHud = document.getElementById('top-hud');
      this.screenRoot = document.getElementById('screen-root');
      this.castLayer = document.getElementById('cast-layer');
      this.castBanner = document.getElementById('cast-banner');
      this.toastEl = document.getElementById('toast');
      this.tooltip = document.getElementById('tooltip');
      this.modalRoot = document.getElementById('modal-root');

      this.selectedShipId = AD.Data.SHIPS[0].id;
      this.selectedHandIdx = null;
      this.hoveredHandIdx = null;
      this.dragState = null;
      this.hoveredEnemyIdx = null;
      this.modalState = null;
      this.compendiumTab = 'cards';
      this.compendiumUpgraded = false;
      this.compendiumFilter = 'all';
      this.upgradeConfirmUid = null;
      this._toastTimer = null;

      this._bannerTimer = null;
      this._bannerFadeTimer = null;

      this.stage = new AD.CanvasStage(document.getElementById('space-canvas'));
      AD.Game.bindStage(this.stage);
      AD.Game.onUpdate = () => this.render();
      AD.Game.onCastBanner = (payload) => this.showCastBanner(payload);
      this.stage.onResize = () => {
        if (AD.Game.screen === 'combat') this._positionCombatAnchors();
      };

      this._bindGlobalEvents();
      this.render();
    }

    // === SKILL CAST BANNER + FLYING CARD PROJECTION ===
    showCastBanner(payload) {
      if (!payload) return;
      clearTimeout(this._bannerTimer);
      clearTimeout(this._bannerFadeTimer);

      const actorText = payload.actor === 'enemy'
        ? 'HOSTILE ACTION · 敌舰技能释放'
        : (payload.actor === 'system' ? 'TACTICAL ALERT · 战场播报' : 'COMMAND EXECUTED · 我方技能释放');

      this.castBanner.className = `cast-banner ${payload.actor === 'enemy' ? 'enemy-banner' : ''}`;
      this.castBanner.style.setProperty('--banner-col', payload.color || '#38bdf8');
      this.castBanner.innerHTML = `
        <div class="cast-banner-actor">${actorText}</div>
        <div class="cast-banner-title">${payload.title}</div>
        <div class="cast-banner-sub">${payload.subtitle || ''}</div>
      `;

      // Launch holographic flying card projection from hand toward battlefield!
      if (payload.cardInst && payload.originRect) {
        this._spawnFlyingCard(payload.cardInst, payload.originRect);
      }

      const dur = payload.duration || 1250;
      this._bannerFadeTimer = setTimeout(() => {
        this.castBanner.classList.add('fading');
      }, dur);
      this._bannerTimer = setTimeout(() => {
        this.castBanner.classList.add('hidden');
      }, dur + 290);
    }

    _spawnFlyingCard(cardInst, rect) {
      const wrap = document.createElement('div');
      wrap.innerHTML = this.renderCardHTML(cardInst, { playable: true });
      const el = wrap.firstElementChild;
      if (!el) return;
      el.classList.add('flying-card-ghost');
      el.style.left = rect.left + 'px';
      el.style.top = rect.top + 'px';
      el.style.transform = 'scale(1.05)';
      el.style.opacity = '0.96';
      this.castLayer.appendChild(el);

      const targetX = window.innerWidth * 0.46 - rect.left - rect.width * 0.5;
      const targetY = window.innerHeight * 0.34 - rect.top - rect.height * 0.5;

      requestAnimationFrame(() => {
        el.style.transform = `translate(${targetX}px, ${targetY}px) scale(0.74) rotate(-5deg)`;
        el.style.opacity = '0';
        el.style.filter = 'brightness(1.8) blur(1px)';
      });
      setTimeout(() => el.remove(), 400);
    }

    _bindGlobalEvents() {
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pagehide', () => AD.Game.saveRunState());
      window.addEventListener('beforeunload', () => AD.Game.saveRunState());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') AD.Game.saveRunState();
      });
      window.addEventListener('contextmenu', (e) => {
        if (this.selectedHandIdx !== null || this.dragState) {
          e.preventDefault();
          this._clearSelection();
        }
      });
      window.addEventListener('keydown', (e) => {
        if (this.modalState) {
          if (e.key === 'Escape') this.closeModal();
          return;
        }
        if (AD.Game.screen !== 'combat') return;
        const c = AD.Game.combat;
        if (!c || c.busy || c.ended) return;

        if (e.key === 'Escape') { this._clearSelection(); return; }
        if (e.key === 'e' || e.key === 'E' || e.code === 'Space') {
          e.preventDefault();
          this._clearSelection();
          AD.Game.endPlayerTurn();
          return;
        }
        const digit = parseInt(e.key, 10);
        if (digit >= 1 && digit <= 9 && digit - 1 < c.hand.length) {
          this._handleCardClick(digit - 1);
        }
      });
    }

    _clearSelection() {
      this.selectedHandIdx = null;
      this.dragState = null;
      this.hoveredEnemyIdx = null;
      this.stage.aimState = null;
      this.hideTooltip();
      this._refreshLiveDamagePreview();
      if (AD.Game.screen === 'combat') this.render();
    }

    showToast(msg, duration = 2200) {
      if (!this.toastEl) return;
      clearTimeout(this._toastTimer);
      this.toastEl.textContent = msg;
      this.toastEl.classList.remove('hidden');
      this._toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), duration);
    }

    async shareGame() {
      const url = window.location.href;
      const shareData = {
        title: '星渊牌阵 · AETHER DECK',
        text: '我发现一款超好玩的 Blender 3D 深空肉鸽卡牌游戏，手机打开就能玩，快来挑战虚空利维坦！',
        url
      };
      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (e) {}
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
          this.showToast('✦ 分享链接已复制，快发给朋友一起玩吧！');
          return;
        }
      } catch (e) {}
      this.showToast('请直接复制浏览器地址栏链接分享给好友！');
    }

    _findEnemyAtPoint(x, y) {
      const c = AD.Game.combat;
      if (!c) return null;
      const hitR = this.stage.isMobilePortrait() ? 72 : 98;
      let bestIdx = null;
      let bestDist = hitR * 1.45;
      for (let i = 0; i < c.enemies.length; i++) {
        if (c.enemies[i].hp <= 0) continue;
        const a = this.stage.getEnemyAnchor(i, c.enemies.length);
        const dist = Math.hypot(x - a.x, y - a.y);
        if (Math.abs(x - a.x) <= hitR && Math.abs(y - a.y) <= hitR && dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    _onPointerMove(e) {
      if (e.pointerType !== 'touch' && !this.tooltip.classList.contains('hidden')) {
        this._positionTooltip(e.clientX, e.clientY);
      }

      if (AD.Game.screen !== 'combat') return;
      const c = AD.Game.combat;
      if (!c || c.busy) return;

      if (this.dragState) {
        const dx = e.clientX - this.dragState.startX;
        const dy = e.clientY - this.dragState.startY;
        const isTouch = this.dragState.isTouch;

        // On mobile touch, let horizontal swipes scroll the hand naturally; only upward drag plays a card!
        if (!this.dragState.moved) {
          if (isTouch && Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            this.dragState = null;
            return;
          }
          const threshold = isTouch ? 18 : 10;
          if ((!isTouch && Math.hypot(dx, dy) > threshold) || (isTouch && dy < -threshold)) {
            this.dragState.moved = true;
            this.hideTooltip();
            const cardEl = this.screenRoot.querySelector(`.hand-card[data-idx="${this.dragState.handIdx}"]`);
            if (cardEl) cardEl.classList.add('dragging-card');
          }
        }
        if (this.dragState && this.dragState.moved) {
          if (isTouch) e.preventDefault();
          const card = c.hand[this.dragState.handIdx];
          if (!card) return;
          const def = AD.Data.getCardDef(card);
          // Offset aim point above fingertip on touch so finger doesn't hide the target ship!
          const aimX = e.clientX;
          const aimY = isTouch ? e.clientY - 54 : e.clientY;
          const locked = def.target === 'enemy' ? this._findEnemyAtPoint(aimX, aimY) : null;
          this.hoveredEnemyIdx = locked;
          this.stage.aimState = {
            fromX: this.dragState.startX,
            fromY: this.dragState.startY - 36,
            toX: locked != null ? this.stage.getEnemyAnchor(locked, c.enemies.length).x : aimX,
            toY: locked != null ? this.stage.getEnemyAnchor(locked, c.enemies.length).y : aimY,
            color: def.type === 'attack' ? '#fb7185' : def.type === 'skill' ? '#38bdf8' : '#facc15',
            lockedEnemyIdx: locked
          };
          this._updateEnemyTargetClasses(def.target === 'enemy', locked);
          this._refreshLiveDamagePreview();
        }
      } else if (this.selectedHandIdx !== null && e.pointerType !== 'touch') {
        const card = c.hand[this.selectedHandIdx];
        if (!card) { this._clearSelection(); return; }
        const def = AD.Data.getCardDef(card);
        const cardEl = this.screenRoot.querySelector(`.hand-card[data-idx="${this.selectedHandIdx}"]`);
        const rect = cardEl ? cardEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight - 180, width: 0 };
        const locked = def.target === 'enemy' ? this._findEnemyAtPoint(e.clientX, e.clientY) : null;
        this.hoveredEnemyIdx = locked;
        this.stage.aimState = {
          fromX: rect.left + rect.width / 2,
          fromY: rect.top + 20,
          toX: locked != null ? this.stage.getEnemyAnchor(locked, c.enemies.length).x : e.clientX,
          toY: locked != null ? this.stage.getEnemyAnchor(locked, c.enemies.length).y : e.clientY,
          color: '#fb7185',
          lockedEnemyIdx: locked
        };
        this._updateEnemyTargetClasses(true, locked);
        this._refreshLiveDamagePreview();
      }
    }

    _onPointerUp(e) {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;
      this.stage.aimState = null;

      if (AD.Game.screen !== 'combat' || !AD.Game.combat) return;
      const c = AD.Game.combat;
      const card = c.hand[ds.handIdx];
      if (!card) return;
      const def = AD.Data.getCardDef(card);
      const cardEl = this.screenRoot.querySelector(`.hand-card[data-idx="${ds.handIdx}"]`);
      const rect = cardEl ? cardEl.getBoundingClientRect() : null;

      if (!ds.moved) {
        this._handleCardClick(ds.handIdx, rect, ds.isTouch);
        return;
      }

      if (cardEl) cardEl.classList.remove('dragging-card');
      this._updateEnemyTargetClasses(false, null);
      this.hoveredEnemyIdx = null;
      this._refreshLiveDamagePreview();

      const aimX = e.clientX;
      const aimY = ds.isTouch ? e.clientY - 54 : e.clientY;
      const dockCut = this.stage.isMobilePortrait() ? 225 : 210;
      const releasedInArena = aimY < window.innerHeight - dockCut;
      if (def.target === 'enemy') {
        const enemyIdx = this._findEnemyAtPoint(aimX, aimY);
        if (enemyIdx != null) {
          this.selectedHandIdx = null;
          AD.Game.playCard(ds.handIdx, enemyIdx, rect);
        } else if (releasedInArena && c.enemies.filter(x => x.hp > 0).length === 1) {
          this.selectedHandIdx = null;
          AD.Game.playCard(ds.handIdx, null, rect);
        }
      } else if (releasedInArena) {
        this.selectedHandIdx = null;
        AD.Game.playCard(ds.handIdx, null, rect);
      }
    }

    _handleCardClick(handIdx, originRect = null, isTouch = false) {
      const c = AD.Game.combat;
      if (!c || c.busy || c.ended) return;
      if (!AD.Game.canPlayCard(handIdx)) {
        AD.Audio.play('error');
        this.showToast('能量不足，无法打出此牌', 1300);
        return;
      }
      const card = c.hand[handIdx];
      const def = AD.Data.getCardDef(card);
      const aliveCount = c.enemies.filter(e => e.hp > 0).length;
      if (!originRect) {
        const el = this.screenRoot.querySelector(`.hand-card[data-idx="${handIdx}"]`);
        if (el) originRect = el.getBoundingClientRect();
      }

      // On touchscreens: first tap selects & previews damage/keywords; second tap on same card casts!
      if (isTouch) {
        if (this.selectedHandIdx === handIdx) {
          if (def.target !== 'enemy' || aliveCount <= 1) {
            this._clearSelection();
            AD.Game.playCard(handIdx, null, originRect);
          } else {
            this._clearSelection();
          }
        } else {
          this.selectedHandIdx = handIdx;
          AD.Audio.play('click');
          this.render();
        }
        return;
      }

      if (def.target !== 'enemy' || aliveCount <= 1) {
        this._clearSelection();
        AD.Game.playCard(handIdx, null, originRect);
      } else {
        if (this.selectedHandIdx === handIdx) {
          this._clearSelection();
        } else {
          this.selectedHandIdx = handIdx;
          AD.Audio.play('click');
          this.render();
        }
      }
    }

    _updateEnemyTargetClasses(showTargetable, lockedIdx) {
      this.screenRoot.querySelectorAll('.enemy-hud').forEach(el => {
        const idx = parseInt(el.dataset.enemyIdx, 10);
        el.classList.toggle('targetable', !!showTargetable);
        el.classList.toggle('target-locked', lockedIdx === idx);
      });
    }

    // === LIVE HP DAMAGE & LETHAL PREVIEW ON ENEMIES ===
    _refreshLiveDamagePreview() {
      const c = AD.Game.combat;
      if (!c || AD.Game.screen !== 'combat') return;

      const activeIdx = this.dragState ? this.dragState.handIdx
        : (this.selectedHandIdx !== null ? this.selectedHandIdx : this.hoveredHandIdx);

      let card = (activeIdx != null && AD.Game.canPlayCard(activeIdx)) ? c.hand[activeIdx] : null;
      let def = card ? AD.Data.getCardDef(card) : null;
      if (def && def.dmg == null && !def.fromBlock && !def.triggerBurn) def = null;

      const aliveIndices = c.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);

      this.screenRoot.querySelectorAll('.enemy-hud').forEach(el => {
        const idx = parseInt(el.dataset.enemyIdx, 10);
        const enemy = c.enemies[idx];
        const previewBar = el.querySelector('.hp-preview-chunk');
        const lethalEl = el.querySelector('.lethal-badge');
        if (!enemy || !previewBar || !lethalEl) return;

        let applies = false;
        if (def) {
          if (def.target === 'all') applies = true;
          else if (this.hoveredEnemyIdx === idx) applies = true;
          else if (aliveIndices.length === 1 && aliveIndices[0] === idx) applies = true;
        }

        if (!applies) {
          previewBar.classList.add('hidden');
          lethalEl.classList.add('hidden');
          return;
        }

        let totalIncoming = 0;
        if (def.triggerBurn) {
          const b = (enemy.status.burn || 0) * (def.doubleBurn ? 2 : 1);
          totalIncoming = b;
        } else {
          let hits = def.hits || 1;
          if (def.comboHits && c.cardsPlayedThisTurn >= (def.comboReq || 3)) hits = def.comboHits;
          const multCast = (def.type === 'attack' && (c.player.status.doubleAtk || 0) > 0) ? 2 : 1;
          const perHit = AD.Data.calcCardDamage(def.dmg || 0, c, enemy, def);
          totalIncoming = perHit * hits * multCast;
        }

        const hpLoss = Math.max(0, totalIncoming - enemy.block);
        if (hpLoss <= 0) {
          previewBar.classList.add('hidden');
          lethalEl.classList.add('hidden');
          return;
        }

        const afterHp = Math.max(0, enemy.hp - hpLoss);
        const leftPct = (afterHp / enemy.maxHp) * 100;
        const widthPct = ((enemy.hp - afterHp) / enemy.maxHp) * 100;
        previewBar.style.left = leftPct + '%';
        previewBar.style.width = widthPct + '%';
        previewBar.classList.remove('hidden');
        lethalEl.classList.toggle('hidden', afterHp > 0);
      });
    }

    // === TOOLTIPS ===
    showTooltip(html, x, y) {
      this.tooltip.innerHTML = html;
      this.tooltip.classList.remove('hidden');
      this._positionTooltip(x, y);
    }

    _positionTooltip(x, y) {
      const pad = 16;
      const rect = this.tooltip.getBoundingClientRect();
      let left = x + pad;
      let top = y - rect.height - 10;
      if (left + rect.width > window.innerWidth - 10) left = x - rect.width - pad;
      if (top < 10) top = y + pad;
      this.tooltip.style.left = Math.max(8, left) + 'px';
      this.tooltip.style.top = Math.max(8, top) + 'px';
    }

    hideTooltip() {
      this.tooltip.classList.add('hidden');
    }

    // === ORNATE CARD HTML BUILDER ===
    renderCardHTML(cardInst, opts = {}) {
      const def = AD.Data.getCardDef(cardInst);
      const combat = opts.combat || null;
      const playable = opts.playable != null ? opts.playable : true;
      const typeLabel = def.type === 'attack' ? '攻击' : def.type === 'skill' ? '技能' : '能力';
      const descHtml = def.desc(def, combat, opts.targetEnemy || null);
      const hotkeyHtml = opts.hotkey ? `<span class="card-hotkey">[${opts.hotkey}]</span>` : '';
      const extraCls = [
        'game-card',
        `type-${def.type}`,
        `rarity-${def.rarity}`,
        def.upgraded ? 'upgraded-card' : '',
        opts.hand ? 'hand-card' : '',
        !playable ? 'unplayable' : '',
        opts.selected ? 'selected-card' : ''
      ].filter(Boolean).join(' ');

      const styleStr = opts.style ? `style="${opts.style}"` : '';
      const dataAttrs = opts.dataIdx != null ? `data-idx="${opts.dataIdx}"` : (opts.dataUid != null ? `data-uid="${opts.dataUid}"` : '');

      return `<div class="${extraCls}" ${styleStr} ${dataAttrs} data-card-id="${cardInst.id}">
        <div class="card-cost ${!playable && combat ? 'too-expensive' : ''}">${def.cost}</div>
        ${hotkeyHtml}
        <div class="card-inner-shell">
          <div class="card-ribbon">
            <div class="card-title ${def.upgraded ? 'upgraded' : ''}">${def.displayName}</div>
          </div>
          <div class="card-art-frame">${AD.Art.cardSvg(def.art, def.type)}</div>
          <div class="card-type-pill">
            <span class="rarity-gem ${def.rarity}"></span>
            <span>${typeLabel}${def.target === 'all' ? ' · 全体' : ''}</span>
          </div>
          <div class="card-desc"><div class="card-desc-text">${descHtml}</div></div>
        </div>
      </div>`;
    }

    _attachCardKeywordHover(container) {
      container.querySelectorAll('.game-card').forEach(el => {
        const id = el.dataset.cardId;
        const def = AD.Data.CARDS[id];
        el.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'touch') return;
          if (this.dragState && this.dragState.moved) return;
          AD.Audio.play('hover');
          if (!def || !def.keywords || !def.keywords.length) return;
          const blocks = def.keywords.map((kwKey, i) => {
            const k = AD.Data.KEYWORDS[kwKey];
            if (!k) return '';
            return `<div class="${i > 0 ? 'tooltip-kw' : ''}">
              <div class="tooltip-title" style="color:${k.color}">${k.name}</div>
              <div>${k.desc}</div>
            </div>`;
          }).join('');
          this.showTooltip(blocks, e.clientX, e.clientY);
        });
        el.addEventListener('pointerleave', () => this.hideTooltip());
      });
    }

    // === MASTER RENDER ===
    render() {
      this.hideTooltip();
      const screen = AD.Game.screen;
      this.renderTopHud();

      if (screen === 'title') this.renderTitle();
      else if (screen === 'map') this.renderMap();
      else if (screen === 'combat') this.renderCombat();
      else if (screen === 'reward') this.renderReward();
      else if (screen === 'act_clear') this.renderActClear();
      else if (screen === 'rest') this.renderRest();
      else if (screen === 'shop') this.renderShop();
      else if (screen === 'event') this.renderEvent();
      else if (screen === 'victory' || screen === 'defeat') this.renderEnd(screen === 'victory');
    }

    renderTopHud() {
      const run = AD.Game.run;
      if (!run || AD.Game.screen === 'title') {
        this.topHud.classList.add('hidden');
        return;
      }
      this.topHud.classList.remove('hidden');

      const inCombat = AD.Game.screen === 'combat' && AD.Game.combat;
      const curHp = inCombat ? AD.Game.combat.player.hp : run.hp;
      const pct = Math.max(0, Math.min(100, (curHp / run.maxHp) * 100));

      const potionsHtml = run.potions.map((pid, idx) => {
        if (!pid) return `<div class="potion-slot" data-pot-empty="${idx}" title="空战术合剂槽（战斗或黑市获取）"></div>`;
        const p = AD.Data.POTIONS[pid];
        const usable = inCombat || !p.combatOnly;
        return `<div class="potion-slot filled ${!usable ? 'disabled-pot' : ''}" style="color:${p.color}" data-pot-slot="${idx}">
          ${AD.Art.potionSvg(p.icon)}
        </div>`;
      }).join('');

      const relicsHtml = run.relics.map(rid => {
        const r = AD.Data.RELICS[rid];
        if (!r) return '';
        return `<div class="relic-chip" style="color:${r.color}" data-relic="${r.id}">${AD.Art.relicSvg(r.icon)}</div>`;
      }).join('');

      const actInfo = AD.Data.ACTS[run.act || 1] || AD.Data.ACTS[1];
      const resReq = AD.Game.getResonanceThreshold();
      const combatCombo = inCombat ? AD.Game.combat.cardsPlayedThisTurn : 0;
      const combatRes = inCombat ? AD.Game.combat.resonanceTriggeredThisTurn : false;
      const mPips = Array.from({ length: resReq }, (_, i) => i + 1).map(n => `<span class="combo-pip ${combatCombo >= n ? 'lit' : ''}"></span>`).join('');
      const mobileComboHtml = inCombat
        ? `<div class="mobile-combo-inline ${combatRes ? 'resonated' : ''}"><span>${combatRes ? '✦谐振' : `连击 ${combatCombo}/${resReq}`}</span><div class="combo-pips" style="gap:3px">${mPips}</div></div>`
        : `<span style="font-size:11px; color:#64748b; white-space:nowrap;">💾 自动存档</span>`;

      this.topHud.innerHTML = `
        <div class="hud-row-main">
          <div class="hud-group">
            <div class="hud-ship-badge">
              <span class="hud-dot" style="color:${run.ship.color}; background:${run.ship.color}"></span>
              <span>${run.ship.code}</span>
            </div>
            <div class="hud-stat">
              <span>❤ ${curHp}/${run.maxHp}</span>
              <div class="hud-hp-bar"><div class="hud-hp-fill" style="width:${pct}%"></div></div>
            </div>
            <div class="hud-stat hud-credits">✦ ${run.credits}</div>
            <div class="hud-floor" style="border-color:${actInfo.color}; color:${actInfo.color}">${actInfo.shortName} ${Math.max(1, run.actFloor || run.floor)}/${run.actMaxFloors || actInfo.layers}</div>
            <div class="potion-belt hud-desktop-only">${potionsHtml}</div>
          </div>

          <div class="relic-bar hud-desktop-only">${relicsHtml}</div>

          <div class="hud-group">
            <button class="hud-btn" id="btn-view-deck">🃏 ${run.deck.length}</button>
            <button class="hud-btn hud-desktop-only" id="btn-compendium">📚 图鉴</button>
            <button class="hud-btn hud-desktop-only" id="btn-guide">？ 指南</button>
            <button class="hud-btn hud-desktop-only" id="btn-mute">${AD.Audio.muted ? '🔇' : '🔊'}</button>
            <button class="hud-btn hud-desktop-only" id="btn-home">⌂</button>
            <button class="hud-btn hud-mobile-only" id="btn-mobile-menu">☰ 菜单</button>
          </div>
        </div>

        <div class="hud-row-sub">
          <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
            <div class="potion-belt">${potionsHtml}</div>
            <div class="relic-bar">${relicsHtml}</div>
          </div>
          ${mobileComboHtml}
        </div>
      `;

      // Potion interactions (desktop 1-click, mobile confirm sheet to avoid accidental taps!)
      this.topHud.querySelectorAll('[data-pot-slot]').forEach(el => {
        const slot = parseInt(el.dataset.potSlot, 10);
        const p = AD.Data.POTIONS[run.potions[slot]];
        el.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'touch') return;
          const hint = (inCombat || !p.combatOnly)
            ? '<span style="color:#4ade80">左键点击立即使用</span> · 右键丢弃'
            : '<span style="color:#94a3b8">仅限战斗中使用</span> · 右键丢弃';
          this.showTooltip(`<div class="tooltip-title" style="color:${p.color}">🧪 ${p.name}</div><div>${p.desc}</div><div class="tooltip-kw" style="font-size:11.5px">${hint}</div>`, e.clientX, e.clientY);
        });
        el.addEventListener('pointerleave', () => this.hideTooltip());
        el.onclick = () => {
          if (window.innerWidth <= 760) {
            this.openPotionConfirmModal(slot, p, inCombat || !p.combatOnly);
          } else {
            AD.Game.usePotion(slot);
          }
        };
        el.oncontextmenu = (e) => { e.preventDefault(); AD.Game.discardPotion(slot); };
      });

      this.topHud.querySelectorAll('.relic-chip').forEach(el => {
        const r = AD.Data.RELICS[el.dataset.relic];
        el.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'touch') return;
          this.showTooltip(`<div class="tooltip-title" style="color:${r.color}">${r.name}</div><div>${r.desc}</div>`, e.clientX, e.clientY);
        });
        el.addEventListener('pointerleave', () => this.hideTooltip());
        el.onclick = () => {
          if (window.innerWidth <= 760) this.showToast(`◈ ${r.name}：${r.desc}`, 2800);
        };
      });

      this.topHud.querySelector('#btn-view-deck').onclick = () => this.openPileModal('当前完整卡组', run.deck);
      const compBtn = this.topHud.querySelector('#btn-compendium');
      if (compBtn) compBtn.onclick = () => this.openCompendiumModal();
      const guideBtn = this.topHud.querySelector('#btn-guide');
      if (guideBtn) guideBtn.onclick = () => this.openGuideModal();
      const muteBtn = this.topHud.querySelector('#btn-mute');
      if (muteBtn) muteBtn.onclick = () => { AD.Audio.toggleMute(); this.renderTopHud(); };
      const homeBtn = this.topHud.querySelector('#btn-home');
      if (homeBtn) homeBtn.onclick = () => { this._clearSelection(); AD.Game.returnToTitle(); };
      const mMenu = this.topHud.querySelector('#btn-mobile-menu');
      if (mMenu) mMenu.onclick = () => this.openMobileMenuModal();
    }

    // === TITLE SCREEN (WITH AUTO-SAVE CONTINUE / NEW GAME) ===
    renderTitle() {
      const stats = AD.Game.stats;
      const saved = AD.Game.getSavedRunMeta();
      const screenLabelMap = {
        combat: '⚔ 战斗中', map: '🗺 星图航线', shop: '◈ 黑市空间港',
        rest: '🛰 空间站整备', reward: '🎁 战利品回收', act_clear: '👑 大关突破奖励', event: '✦ 深空奇点'
      };
      const resumeHtml = saved ? `
        <div class="resume-card">
          <div class="resume-info">
            <div class="resume-thumb">${AD.Art.ship3DHtml(saved.ship.id, saved.ship.name)}</div>
            <div>
              <div style="font-size:11px; font-weight:800; color:#34d399; letter-spacing:1.5px;">💾 检测到自动存档 · ${screenLabelMap[saved.screen] || '航行中'}</div>
              <div style="font-size:16px; font-weight:900; color:${saved.ship.color}; margin-top:2px;">${saved.ship.name}</div>
              <div class="resume-meta-row">
                <span style="color:#7dd3fc"><b>${saved.actShortName}</b> ${saved.actFloor}/${saved.actMaxFloors}层</span>
                <span>❤ <b>${saved.hp}/${saved.maxHp}</b></span>
                <span style="color:#facc15">✦ <b>${saved.credits}</b></span>
                <span>🃏 <b>${saved.deckCount}</b> 牌</span>
              </div>
            </div>
          </div>
          <button class="btn-continue" id="btn-continue-run">▶ 继续上次航行</button>
        </div>
      ` : '';

      const shipsHtml = AD.Data.SHIPS.map(s => {
        const relic = AD.Data.RELICS[s.relicId];
        const pot = AD.Data.POTIONS[s.starterPotion];
        const sel = s.id === this.selectedShipId;
        return `<div class="ship-card ${sel ? 'selected' : ''}" data-ship="${s.id}" style="--ship-col:${s.color}">
          <div class="ship-preview-box">
            <span class="ship-hud-tag">3D CLASS // ${s.code}</span>
            ${AD.Art.ship3DHtml(s.id, s.name)}
          </div>
          <div class="ship-header">
            <span class="ship-name" style="color:${s.color}">${s.name}</span>
            <span class="ship-role">${s.role}</span>
          </div>
          <p class="ship-desc">${s.desc}</p>
          <div class="ship-ratings">
            <div class="rating-row"><span style="width:28px">火力</span><div class="rating-bar"><div class="rating-fill" style="width:${s.ratings.atk}%; background:linear-gradient(90deg,#e11d48,#fb7185)"></div></div><strong style="width:22px;text-align:right;color:#fda4af">${s.ratings.atk}</strong></div>
            <div class="rating-row"><span style="width:28px">防御</span><div class="rating-bar"><div class="rating-fill" style="width:${s.ratings.def}%; background:linear-gradient(90deg,#0284c7,#38bdf8)"></div></div><strong style="width:22px;text-align:right;color:#7dd3fc">${s.ratings.def}</strong></div>
            <div class="rating-row"><span style="width:28px">机动</span><div class="rating-bar"><div class="rating-fill" style="width:${s.ratings.tempo}%; background:linear-gradient(90deg,#d97706,#fde047)"></div></div><strong style="width:22px;text-align:right;color:#fef08a">${s.ratings.tempo}</strong></div>
          </div>
          <div class="ship-meta">
            <span>耐久 <strong>${s.hp}</strong></span>
            <span>遗物 <strong style="color:${relic.color}">${relic.name}</strong></span>
          </div>
          <div style="font-size:11.5px; color:#94a3b8; display:flex; justify-content:space-between;">
            <span>随舰合剂</span>
            <strong style="color:${pot.color}">🧪 ${pot.name}</strong>
          </div>
        </div>`;
      }).join('');

      this.screenRoot.innerHTML = `
        <div class="title-screen">
          <div class="title-hero">
            <div class="title-kicker">3-ACT CAMPAIGN + ULTIMATE BOSS · BLENDER 3D FLEET</div>
            <h1 class="title-main">星渊牌阵 · AETHER DECK</h1>
            <p class="title-sub">四大星域史诗战役 · 42 张超频卡牌 · 20 件星际遗物 · 19 艘 Blender 3D 实模战舰</p>
          </div>
          ${resumeHtml}
          <div class="ship-grid">${shipsHtml}</div>
          <div class="title-actions">
            <button class="btn-primary" id="btn-launch">${saved ? '✦ 开始新游戏 · NEW RUN' : '✦ 启航出击 · LAUNCH RUN'}</button>
            <button class="btn-secondary" id="btn-title-compendium">📚 星渊全图鉴</button>
            <button class="btn-secondary" id="btn-title-guide">玩法说明</button>
            <button class="btn-secondary" id="btn-title-share">📤 分享给朋友</button>
            <button class="btn-secondary" id="btn-title-mute">${AD.Audio.muted ? '🔇 静音' : '🔊 音效'}</button>
          </div>
          <div class="stats-strip">
            <span>总出航 <strong>${stats.runs}</strong></span>
            <span>终极通关 <strong>${stats.wins}</strong></span>
            <span>最高星域 <strong>第 ${stats.bestAct || 1} 幕</strong></span>
            <span>最高连击 <strong>${stats.bestCombo} 连</strong></span>
          </div>
        </div>
      `;

      const contBtn = this.screenRoot.querySelector('#btn-continue-run');
      if (contBtn) contBtn.onclick = () => AD.Game.continueSavedRun();
      this.screenRoot.querySelectorAll('.ship-card').forEach(el => {
        el.onclick = () => {
          this.selectedShipId = el.dataset.ship;
          AD.Audio.play('click');
          this.renderTitle();
        };
      });
      this.screenRoot.querySelector('#btn-launch').onclick = () => {
        if (saved) {
          this.openNewGameConfirmModal(saved);
        } else {
          AD.Game.startNewRun(this.selectedShipId);
        }
      };
      this.screenRoot.querySelector('#btn-title-compendium').onclick = () => this.openCompendiumModal();
      this.screenRoot.querySelector('#btn-title-guide').onclick = () => this.openGuideModal();
      this.screenRoot.querySelector('#btn-title-share').onclick = () => this.shareGame();
      this.screenRoot.querySelector('#btn-title-mute').onclick = () => { AD.Audio.toggleMute(); this.renderTitle(); };
    }

    // === 10-LAYER STAR MAP ===
    renderMap() {
      const run = AD.Game.run;
      const map = run.map;
      const reachable = AD.Game.getReachableNodeIds();
      const nodeMap = new Map(map.nodes.map(n => [n.id, n]));

      let linesSvg = '';
      map.nodes.forEach(n => {
        n.next.forEach(tid => {
          const t = nodeMap.get(tid);
          if (!t) return;
          const active = (n.id === run.currentNodeId && reachable.has(tid)) || (n.visited && t.visited);
          const stroke = active ? '#38bdf8' : 'rgba(148, 163, 184, 0.24)';
          const width = active ? 2.8 : 1.5;
          const dash = active ? '' : 'stroke-dasharray="5 5"';
          linesSvg += `<line data-from="${n.id}" data-to="${tid}" x1="${n.x * 100}%" y1="${n.y * 100}%" x2="${t.x * 100}%" y2="${t.y * 100}%" stroke="${stroke}" stroke-width="${width}" ${dash} />`;
        });
      });

      const layerTags = map.byLayer.map((row, l) => {
        const y = row[0].y * 100;
        return `<div class="map-layer-tag" style="top:${y}%">SECTOR ${String(l + 1).padStart(2, '0')}</div>`;
      }).join('');

      const nodesHtml = map.nodes.map(n => {
        const meta = NODE_META[n.type];
        const isReach = reachable.has(n.id);
        const isCur = n.id === run.currentNodeId;
        const cls = [
          'map-node',
          n.type === 'boss' ? 'boss-node' : '',
          n.visited ? 'visited' : '',
          isCur ? 'current' : '',
          isReach ? 'reachable' : ''
        ].filter(Boolean).join(' ');
        return `<div class="${cls}" data-node="${n.id}" style="left:${n.x * 100}%; top:${n.y * 100}%; --node-color:${meta.color}">
          <span>${meta.icon}</span>
          <span class="map-node-label">${meta.label}</span>
        </div>`;
      }).join('');

      // Deck composition stats
      let atkC = 0, sklC = 0, powC = 0, upC = 0;
      run.deck.forEach(c => {
        const t = AD.Data.CARDS[c.id].type;
        if (t === 'attack') atkC++; else if (t === 'skill') sklC++; else powC++;
        if (c.upgraded) upC++;
      });
      const tot = Math.max(1, run.deck.length);

      const legendHtml = Object.entries(NODE_META).map(([, m]) => `
        <div class="legend-item">
          <span class="legend-icon" style="color:${m.color}">${m.icon}</span>
          <span>${m.label}</span>
        </div>
      `).join('');

      const actInfo = AD.Data.ACTS[run.act || 1] || AD.Data.ACTS[1];
      const isFinalAct = (run.act || 1) === 4;
      const mapHeight = isFinalAct ? 440 : 820;

      this.screenRoot.innerHTML = `
        <div class="map-screen">
          <div class="map-board-wrap" id="map-scroll">
            <div class="map-board-inner" style="height:${mapHeight}px">
              <svg class="map-lines-svg">${linesSvg}</svg>
              ${layerTags}
              ${nodesHtml}
            </div>
          </div>
          <aside class="map-sidebar">
            <div class="act-banner-pill" style="--act-col:${actInfo.color}">${actInfo.name}</div>
            <div style="font-size:12.5px; color:#cbd5e1; line-height:1.55;">
              ${actInfo.desc}<br>
              <span style="color:#fb7185">关底强敌：<b>${actInfo.bossName}</b></span>
            </div>
            <div class="deck-breakdown">
              <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:800;">
                <span>当前牌组构筑 (${run.deck.length} 张)</span>
                <span style="color:#4ade80">超频 +${upC}</span>
              </div>
              <div class="deck-bar-track">
                <div style="width:${(atkC / tot) * 100}%; background:#fb7185"></div>
                <div style="width:${(sklC / tot) * 100}%; background:#38bdf8"></div>
                <div style="width:${(powC / tot) * 100}%; background:#facc15"></div>
              </div>
              <div style="display:flex; justify-content:space-between; font-size:11.5px; color:#cbd5e1;">
                <span style="color:#fb7185">攻击 ${atkC}</span>
                <span style="color:#38bdf8">技能 ${sklC}</span>
                <span style="color:#facc15">能力 ${powC}</span>
              </div>
            </div>
            <div class="map-legend">${legendHtml}</div>
            <div class="map-tip">
              <strong style="color:#fde047">✦ 实战要诀：</strong><br>
              • 顶部栏已装备 <b>3 格战术合剂槽</b>，战斗中点击即刻生效。<br>
              • 单回合打满 <b>4 张牌</b> 触发「星辰谐振」+1 能量！<br>
              • 黑市每次刷新 1 张 <b>5 折特惠卡</b>，别错过精简初始牌的机会。
            </div>
          </aside>
        </div>
      `;

      // Auto-scroll map to keep current / reachable nodes centered
      const scroller = this.screenRoot.querySelector('#map-scroll');
      if (scroller) {
        const focusNode = run.currentNodeId ? nodeMap.get(run.currentNodeId) : map.byLayer[0][0];
        if (focusNode) {
          const targetScroll = focusNode.y * 820 - scroller.clientHeight * 0.62;
          scroller.scrollTop = Math.max(0, targetScroll);
        }
      }

      this.screenRoot.querySelectorAll('.map-node.reachable').forEach(el => {
        el.onclick = () => AD.Game.selectMapNode(el.dataset.node);
        el.onmouseenter = () => {
          AD.Audio.play('hover');
          // Highlight future outgoing routes from hovered node!
          this.screenRoot.querySelectorAll(`.map-lines-svg line[data-from="${el.dataset.node}"]`).forEach(ln => {
            ln.setAttribute('stroke', '#fde047');
            ln.setAttribute('stroke-width', '3');
          });
        };
        el.onmouseleave = () => {
          this.screenRoot.querySelectorAll(`.map-lines-svg line[data-from="${el.dataset.node}"]`).forEach(ln => {
            ln.setAttribute('stroke', 'rgba(148, 163, 184, 0.24)');
            ln.setAttribute('stroke-width', '1.5');
          });
        };
      });
    }

    // === COMBAT SCREEN ===
    renderCombat() {
      const c = AD.Game.combat;
      if (!c) return;

      const comboCount = c.cardsPlayedThisTurn;
      const resReq = AD.Game.getResonanceThreshold();
      const pips = Array.from({ length: resReq }, (_, i) => i + 1).map(n => `<span class="combo-pip ${comboCount >= n ? 'lit' : ''}"></span>`).join('');
      const pStatuses = this._renderStatusBadges(c.player.status);
      const pHpPct = Math.max(0, Math.min(100, (c.player.hp / c.player.maxHp) * 100));

      const logLines = (c.log || []).slice(0, 3).map(entry =>
        `<div class="combat-log-line"><span class="log-tag" style="color:${entry.color}">[${entry.actor}]</span>${entry.text}</div>`
      ).join('') || `<div class="combat-log-line" style="color:#64748b">等待战术指令…</div>`;

      const msc = this.stage.getShipScale();
      const enemiesHtml = c.enemies.map((e, idx) => {
        if (e.hp <= 0) return '';
        const hpPct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
        const intentHtml = this._renderIntentPill(e);
        const statuses = this._renderStatusBadges(e.status);
        const tag = e.def.ultimateBoss
          ? (e.phase2 ? '<span style="color:#fde047">[二阶段]</span> ' : '<span style="color:#f43f5e">[终极BOSS]</span> ')
          : (e.def.boss ? '<span style="color:#f43f5e">[BOSS]</span> ' : (e.def.elite ? '<span style="color:#facc15">[精英]</span> ' : ''));
        const isTargetMode = this.selectedHandIdx !== null;
        const offsetTop = Math.round((e.def.boss ? 114 : 76 * (e.def.scale || 1)) * msc);
        const offsetBot = Math.round((e.def.boss ? 102 : 70 * (e.def.scale || 1)) * msc);
        return `<div class="entity-hud enemy-hud ${isTargetMode ? 'targetable' : ''}" data-enemy-idx="${idx}" style="--anchor-top:${offsetTop}px; --anchor-bot:${offsetBot}px;">
          <div class="lethal-badge hidden">☠ 斩杀!</div>
          ${intentHtml}
          <div class="enemy-hitbox"></div>
          <div class="entity-plate">
            <div class="entity-name-row">
              <span class="entity-name">${tag}${e.def.name}</span>
              ${e.block > 0 ? `<span class="shield-tag">🛡 ${e.block}</span>` : ''}
            </div>
            <div class="hp-track">
              <div class="hp-fill enemy-hp" style="width:${hpPct}%"></div>
              <div class="hp-preview-chunk hidden"></div>
              <span class="hp-text">${e.hp} / ${e.maxHp}</span>
            </div>
            <div class="status-row">${statuses}</div>
          </div>
        </div>`;
      }).join('');

      const handLen = c.hand.length;
      const anyPlayable = c.hand.some((_, i) => AD.Game.canPlayCard(i));
      const handHtml = c.hand.map((card, i) => {
        const mid = (handLen - 1) / 2;
        const offset = i - mid;
        const rot = offset * (handLen > 6 ? 2.6 : 3.5);
        const y = Math.abs(offset) * Math.abs(offset) * 2.1;
        const playable = AD.Game.canPlayCard(i);
        return this.renderCardHTML(card, {
          combat: c,
          hand: true,
          playable,
          selected: this.selectedHandIdx === i,
          hotkey: i < 9 ? i + 1 : null,
          dataIdx: i,
          style: `--fan-rot:${rot.toFixed(1)}deg; --fan-y:${y.toFixed(1)}px; z-index:${10 + i};`
        });
      }).join('');

      let aimHint = '';
      if (this.selectedHandIdx !== null && c.hand[this.selectedHandIdx]) {
        const sDef = AD.Data.getCardDef(c.hand[this.selectedHandIdx]);
        const aliveCnt = c.enemies.filter(e => e.hp > 0).length;
        const needEnemy = sDef.target === 'enemy' && aliveCnt > 1;
        aimHint = `<div class="aim-hint-banner">${needEnemy ? `🎯 【${sDef.displayName}】请点击目标敌舰释放` : `👆 【${sDef.displayName}】再次点击此牌或上滑立即施放`}</div>`;
      }

      const playerBotOffset = Math.round(86 * msc);

      this.screenRoot.innerHTML = `
        <div class="combat-layer">
          <div class="combat-log">
            <div class="combat-log-head">TACTICAL FEED · 第 ${c.turn} 回合</div>
            ${logLines}
          </div>

          <div class="combo-bar ${c.resonanceTriggeredThisTurn ? 'resonated' : ''}" id="combo-bar">
            <span class="combo-label">${c.resonanceTriggeredThisTurn ? '✦ 星辰谐振已爆发!' : `连击 ${comboCount}/${resReq}`}</span>
            <div class="combo-pips">${pips}</div>
          </div>

          <div class="entity-hud player-hud" id="player-hud" style="--anchor-bot:${playerBotOffset}px;">
            <div class="entity-plate">
              <div class="entity-name-row">
                <span class="entity-name" style="color:${c.ship.color}">${c.ship.name}</span>
                ${c.player.block > 0 ? `<span class="shield-tag">🛡 ${c.player.block}</span>` : ''}
              </div>
              <div class="hp-track">
                <div class="hp-fill player-hp" style="width:${pHpPct}%"></div>
                <span class="hp-text">${c.player.hp} / ${c.player.maxHp}</span>
              </div>
              <div class="status-row">${pStatuses}</div>
            </div>
          </div>

          ${enemiesHtml}
          ${aimHint}

          <div class="combat-dock">
            <div class="mobile-action-bar">
              <div style="display:flex; align-items:center; gap:6px;">
                <div class="mobile-energy-pill ${c.player.energy <= 0 ? 'empty' : ''}">⚡ ${c.player.energy}/${c.player.maxEnergy}</div>
                <button class="mobile-mini-btn" id="m-btn-draw">抽 ${c.drawPile.length}</button>
                <button class="mobile-mini-btn" id="m-btn-discard">弃 ${c.discardPile.length}</button>
                ${c.exhaustPile.length > 0 ? `<button class="mobile-mini-btn" id="m-btn-exhaust">消 ${c.exhaustPile.length}</button>` : ''}
              </div>
              <button class="mobile-end-btn ${!anyPlayable && !c.busy ? 'pulse-ready' : ''}" id="m-btn-end" ${c.busy ? 'disabled' : ''}>结束回合</button>
            </div>

            <div class="dock-side">
              <div class="energy-orb ${c.player.energy <= 0 ? 'empty' : ''}">
                <div class="energy-val">${c.player.energy}/${c.player.maxEnergy}</div>
                <div class="energy-sub">ENERGY</div>
              </div>
              <div class="pile-row">
                <button class="pile-btn" id="btn-draw-pile"><span>${c.drawPile.length}</span>抽牌堆</button>
              </div>
            </div>

            <div class="hand-zone" id="hand-zone">${handHtml}</div>

            <div class="dock-side">
              <button class="end-turn-btn ${!anyPlayable && !c.busy ? 'pulse-ready' : ''}" id="btn-end-turn" ${c.busy ? 'disabled' : ''}>结束回合 [E]</button>
              <div class="pile-row">
                <button class="pile-btn" id="btn-discard-pile"><span>${c.discardPile.length}</span>弃牌</button>
                ${c.exhaustPile.length > 0 ? `<button class="pile-btn" id="btn-exhaust-pile"><span>${c.exhaustPile.length}</span>消耗</button>` : ''}
              </div>
            </div>
          </div>
        </div>
      `;

      this._positionCombatAnchors();
      this._bindCombatInteractions();
      this._refreshLiveDamagePreview();
    }

    _positionCombatAnchors() {
      const c = AD.Game.combat;
      if (!c) return;
      const hudOffset = this.topHud.classList.contains('hidden') ? 0 : this.topHud.offsetHeight;
      const dockEl = this.screenRoot.querySelector('.combat-dock');
      const dockH = dockEl ? dockEl.offsetHeight : (window.innerWidth <= 760 ? 220 : 256);
      this.stage.setSafeBounds(hudOffset, dockH);

      const msc = this.stage.getShipScale();
      const pHud = this.screenRoot.querySelector('#player-hud');
      if (pHud) {
        const pa = this.stage.getPlayerAnchor();
        pHud.style.left = pa.x + 'px';
        pHud.style.top = (pa.y - hudOffset) + 'px';
        pHud.style.setProperty('--anchor-bot', Math.round(76 * msc) + 'px');
      }
      this.screenRoot.querySelectorAll('.enemy-hud').forEach(el => {
        const idx = parseInt(el.dataset.enemyIdx, 10);
        const e = c.enemies[idx];
        const ea = this.stage.getEnemyAnchor(idx, c.enemies.length);
        el.style.left = ea.x + 'px';
        el.style.top = (ea.y - hudOffset) + 'px';
        if (e) {
          const offsetTop = Math.round((e.def.boss ? 102 : 66 * (e.def.scale || 1)) * msc);
          const offsetBot = Math.round((e.def.boss ? 92 : 60 * (e.def.scale || 1)) * msc);
          el.style.setProperty('--anchor-top', offsetTop + 'px');
          el.style.setProperty('--anchor-bot', offsetBot + 'px');
        }
      });
    }

    _bindCombatInteractions() {
      const c = AD.Game.combat;
      if (!c) return;

      this.screenRoot.querySelectorAll('.hand-card').forEach(el => {
        const idx = parseInt(el.dataset.idx, 10);
        el.addEventListener('pointerenter', () => {
          this.hoveredHandIdx = idx;
          this._refreshLiveDamagePreview();
        });
        el.addEventListener('pointerleave', () => {
          if (this.hoveredHandIdx === idx) {
            this.hoveredHandIdx = null;
            this._refreshLiveDamagePreview();
          }
        });
        el.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || c.busy) return;
          if (!AD.Game.canPlayCard(idx)) {
            AD.Audio.play('error');
            if (e.pointerType === 'touch') this.showToast('能量不足，无法打出此牌', 1300);
            return;
          }
          this.dragState = { handIdx: idx, startX: e.clientX, startY: e.clientY, moved: false, isTouch: e.pointerType === 'touch' };
        });
      });

      this._attachCardKeywordHover(this.screenRoot);

      const layerEl = this.screenRoot.querySelector('.combat-layer');
      if (layerEl) {
        layerEl.addEventListener('click', (e) => {
          if (e.target === layerEl && this.selectedHandIdx !== null) this._clearSelection();
        });
      }

      this.screenRoot.querySelectorAll('.enemy-hud').forEach(el => {
        const enemyIdx = parseInt(el.dataset.enemyIdx, 10);
        el.addEventListener('click', () => {
          if (this.selectedHandIdx !== null) {
            const hIdx = this.selectedHandIdx;
            const cardEl = this.screenRoot.querySelector(`.hand-card[data-idx="${hIdx}"]`);
            const rect = cardEl ? cardEl.getBoundingClientRect() : null;
            this._clearSelection();
            AD.Game.playCard(hIdx, enemyIdx, rect);
          }
        });
      });

      this.screenRoot.querySelectorAll('[data-tip]').forEach(el => {
        el.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'touch') return;
          this.showTooltip(el.dataset.tip, e.clientX, e.clientY);
        });
        el.addEventListener('pointerleave', () => this.hideTooltip());
        el.addEventListener('click', (e) => {
          if (window.innerWidth <= 760 && this.selectedHandIdx === null) {
            e.stopPropagation();
            const clean = el.dataset.tip.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            this.showToast(clean, 2800);
          }
        });
      });

      const comboBar = this.screenRoot.querySelector('#combo-bar');
      if (comboBar) {
        comboBar.addEventListener('pointerenter', (e) => {
          this.showTooltip(`<div class="tooltip-title" style="color:#fde047">连击与星辰谐振</div><div>单回合内每出 1 张牌连击 +1；打出第 4 张牌立即爆发「星辰谐振」回复 <b>+1 能量</b>（每回合限 1 次）！</div>`, e.clientX, e.clientY);
        });
        comboBar.addEventListener('pointerleave', () => this.hideTooltip());
      }

      const endBtn = this.screenRoot.querySelector('#btn-end-turn');
      if (endBtn) endBtn.onclick = () => { this._clearSelection(); AD.Game.endPlayerTurn(); };
      const drawBtn = this.screenRoot.querySelector('#btn-draw-pile');
      if (drawBtn) drawBtn.onclick = () => this.openPileModal('抽牌堆（排序预览）', c.drawPile.slice().sort((a, b) => a.id.localeCompare(b.id)));
      const discBtn = this.screenRoot.querySelector('#btn-discard-pile');
      if (discBtn) discBtn.onclick = () => this.openPileModal('弃牌堆', c.discardPile);
      const exBtn = this.screenRoot.querySelector('#btn-exhaust-pile');
      if (exBtn) exBtn.onclick = () => this.openPileModal('消耗堆（本场已移出）', c.exhaustPile);

      // Mobile dock buttons
      const mEnd = this.screenRoot.querySelector('#m-btn-end');
      if (mEnd) mEnd.onclick = () => { this._clearSelection(); AD.Game.endPlayerTurn(); };
      const mDraw = this.screenRoot.querySelector('#m-btn-draw');
      if (mDraw) mDraw.onclick = () => this.openPileModal('抽牌堆（排序预览）', c.drawPile.slice().sort((a, b) => a.id.localeCompare(b.id)));
      const mDisc = this.screenRoot.querySelector('#m-btn-discard');
      if (mDisc) mDisc.onclick = () => this.openPileModal('弃牌堆', c.discardPile);
      const mEx = this.screenRoot.querySelector('#m-btn-exhaust');
      if (mEx) mEx.onclick = () => this.openPileModal('消耗堆（本场已移出）', c.exhaustPile);
    }

    _renderStatusBadges(statusObj) {
      return Object.entries(statusObj || {}).filter(([, v]) => v > 0).map(([k, v]) => {
        const m = AD.Data.STATUS_META[k];
        if (!m) return '';
        const tip = `<div class="tooltip-title" style="color:${m.color}">${m.name}</div><div>${m.desc.replace('{v}', v)}</div>`;
        return `<span class="status-badge" style="color:${m.color}" data-tip="${tip.replace(/"/g, '&quot;')}">${m.icon} ${v}</span>`;
      }).join('');
    }

    _renderIntentPill(enemy) {
      const it = enemy.intent;
      if (!it) return '';
      let icon = '⚔', text = '', col = '#f43f5e', detail = it.label || '';
      if (it.type === 'attack' || it.type === 'attackBlock' || it.type === 'attackDebuff') {
        const d = AD.Game.calcEnemyIntentDamage(enemy, it);
        text = `${d}`;
        if (it.block) text += ` + 🛡${it.block}`;
        if (it.type === 'attackDebuff') text += ' + ☣';
        detail = `<b>${it.label}</b>：预计造成 <b>${d}</b> 点伤害` + (it.block ? `，展开 ${it.block} 护盾` : '') + (it.status ? `，附加 ${it.statusVal} 层${AD.Data.STATUS_META[it.status].name}` : '');
      } else if (it.type === 'multiAttack') {
        const d = AD.Game.calcEnemyIntentDamage(enemy, it);
        text = `${d}×${it.hits}`;
        detail = `<b>${it.label}</b>：连续攻击 ${it.hits} 次，每次 <b>${d}</b> 伤（总计 ${d * it.hits}）`;
      } else if (it.type === 'block') {
        icon = '🛡'; col = '#38bdf8'; text = `+${it.block}`;
        detail = `<b>${it.label}</b>：展开 ${it.block} 点高能护盾`;
      } else if (it.type === 'buff' || it.type === 'charge') {
        icon = it.type === 'charge' ? '☄' : '⚡'; col = '#facc15'; text = it.type === 'charge' ? '蓄能重击' : '强化';
        if (it.block) text += ` +🛡${it.block}`;
        detail = `<b>${it.label}</b>：强化自身火力并准备猛攻`;
      } else if (it.type === 'debuff') {
        icon = '☣'; col = '#c084fc'; text = '干扰';
        detail = `<b>${it.label}</b>：向我方施加负面状态` + (it.block ? `并获得 ${it.block} 护盾` : '');
      } else if (it.type === 'summon') {
        icon = '◈'; col = '#a855f7'; text = '召唤增援';
        detail = `<b>${it.label}</b>：撕开虚空召唤浮游炮并获得 ${it.block} 护盾`;
      }
      const tip = `<div class="tooltip-title" style="color:${col}">敌舰下回合意图</div><div>${detail}</div>`;
      return `<div class="intent-pill" style="--intent-col:${col}" data-tip="${tip.replace(/"/g, '&quot;')}">${icon} ${text}</div>`;
    }

    // === REWARD SCREEN ===
    renderReward() {
      const rw = AD.Game.reward;
      if (!rw) return;

      const cardsHtml = rw.cards.map((c, i) => `
        <div class="reward-card-slot" data-pick="${i}">
          ${this.renderCardHTML(c)}
          <button class="btn-secondary" style="padding:6px 18px; font-size:12px;">收入卡组</button>
        </div>
      `).join('');

      const hasPotSlot = AD.Game.run.potions.some(p => !p);
      let potionLootHtml = '';
      if (rw.potion) {
        if (rw.potionTaken) {
          potionLootHtml = `<div class="loot-pill" style="border-color:#34d399; color:#34d399">✔ 已收入合剂【${rw.potion.name}】</div>`;
        } else {
          potionLootHtml = `<div class="loot-pill claimable" id="btn-claim-pot" style="border-color:${rw.potion.color}; color:${rw.potion.color}">
            <span style="width:22px;height:22px;display:inline-flex">${AD.Art.potionSvg(rw.potion.icon)}</span>
            <span>点击拾取合剂【${rw.potion.name}】${hasPotSlot ? '' : '（槽位已满）'}</span>
          </div>`;
        }
      }

      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel">
            <div class="panel-kicker">${rw.isElite ? 'ELITE VICTORY · 精英击破' : 'SECTOR CLEARED · 战斗胜利'}</div>
            <h2 class="panel-title">战利品回收舱</h2>
            <div class="loot-pills">
              <div class="loot-pill" style="color:#facc15">✦ 获得 +${rw.credits} 星币</div>
              ${rw.relic ? `<div class="loot-pill" style="border-color:${rw.relic.color}; color:${rw.relic.color}">
                <span style="width:20px;height:20px;display:inline-flex">${AD.Art.relicSvg(rw.relic.icon)}</span>
                <span>获得遗物【${rw.relic.name}】— ${rw.relic.desc}</span>
              </div>` : ''}
              ${potionLootHtml}
              ${rw.healMsg ? `<div class="loot-pill" style="border-color:#34d399; color:#34d399">✚ ${rw.healMsg}</div>` : ''}
            </div>
            <div style="font-size:14px; color:#cbd5e1;">从以下 3 张战术卡牌中选择 1 张加入你的卡组：</div>
            <div class="reward-cards-row">${cardsHtml}</div>
            <button class="btn-secondary" id="btn-skip-reward">跳过选牌（改领 +15 星币）</button>
          </div>
        </div>
      `;

      this._attachCardKeywordHover(this.screenRoot);
      const potBtn = this.screenRoot.querySelector('#btn-claim-pot');
      if (potBtn) potBtn.onclick = () => AD.Game.claimRewardPotion();
      this.screenRoot.querySelectorAll('.reward-card-slot').forEach(el => {
        el.onclick = () => AD.Game.pickRewardCard(parseInt(el.dataset.pick, 10));
      });
      this.screenRoot.querySelector('#btn-skip-reward').onclick = () => AD.Game.skipRewardCard();
    }

    // === ACT CLEAR BOSS RELIC & RARE CARD TRANSITION ===
    renderActClear() {
      const ac = AD.Game.actClear;
      if (!ac) return;
      const clearedInfo = AD.Data.ACTS[ac.clearedAct] || AD.Data.ACTS[1];
      const nextInfo = AD.Data.ACTS[ac.nextAct] || AD.Data.ACTS[4];

      const relicsHtml = ac.bossRelics.map((r, i) => {
        const picked = ac.relicPicked && ac.relicPicked.id === r.id;
        const dimmed = ac.relicPicked && !picked;
        return `<div class="boss-relic-card ${picked ? 'picked' : ''} ${dimmed ? 'dimmed' : ''}" data-act-relic="${i}">
          <div class="relic-chip" style="color:${r.color}; width:46px; height:46px;">${AD.Art.relicSvg(r.icon)}</div>
          <div style="font-size:15px; font-weight:900; color:${r.color}">${r.name}</div>
          <div style="font-size:12px; color:#e2e8f0; line-height:1.5;">${r.desc}</div>
          <div style="font-size:11.5px; font-weight:800; color:${picked ? '#4ade80' : '#facc15'}">${picked ? '✔ 已装备核心遗物' : '点击装配'}</div>
        </div>`;
      }).join('');

      const cardsSectionHtml = ac.cardResolved
        ? `<div class="loot-pill" style="border-color:#34d399; color:#34d399">✔ 稀有战利品卡牌已处理完毕</div>`
        : `<div style="font-size:13.5px; color:#fde047; font-weight:800;">★ 必出稀有战术卡牌（三选一）：</div>
           <div class="reward-cards-row">${ac.rareCards.map((c, i) => `
             <div class="reward-card-slot" data-act-card="${i}">
               ${this.renderCardHTML(c)}
               <button class="btn-secondary" style="padding:5px 14px; font-size:12px;">加入卡组</button>
             </div>
           `).join('')}</div>
           <button class="btn-secondary" id="btn-act-skip-card" style="padding:7px 18px; font-size:12.5px;">跳过选牌（改领 +25 星币）</button>`;

      const readyToWarp = !!ac.relicPicked || ac.bossRelics.length === 0;

      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel" style="border-color:${nextInfo.color}">
            <div class="panel-kicker" style="color:${clearedInfo.color}">ACT ${ac.clearedAct} CLEARED · ${clearedInfo.name} 击破！</div>
            <h2 class="panel-title">👑 已击破【${ac.bossName}】！</h2>
            <div class="loot-pills">
              <div class="loot-pill" style="color:#facc15">✦ 赏金 +${ac.credits} 星币</div>
              <div class="loot-pill" style="border-color:#34d399; color:#34d399">✚ 船体修复 +${ac.healAmt} 生命</div>
            </div>

            <div style="font-size:14px; font-weight:800; color:#fde047;">◈ 选择 1 件「大关传奇遗物」（将大幅改变后续星域构筑！）：</div>
            <div class="boss-relic-grid">${relicsHtml}</div>

            ${cardsSectionHtml}

            <div style="width:100%; padding:12px 16px; border-radius:14px; background:rgba(5,9,22,0.72); border:1px solid ${nextInfo.color}; text-align:center;">
              <div style="font-size:12px; color:#94a3b8;">下一跃迁星域</div>
              <div style="font-size:17px; font-weight:900; color:${nextInfo.color}; margin:3px 0;">${nextInfo.name}</div>
              <div style="font-size:12.5px; color:#cbd5e1;">${nextInfo.desc}</div>
            </div>

            <button class="btn-primary" id="btn-next-act" ${!readyToWarp ? 'disabled style="opacity:0.45; cursor:not-allowed;"' : ''}>
              ${readyToWarp ? `✦ 开启跃迁：进入【${nextInfo.shortName}】 →` : '请先在上方挑选 1 件传奇 Boss 遗物'}
            </button>
          </div>
        </div>
      `;

      this._attachCardKeywordHover(this.screenRoot);
      this.screenRoot.querySelectorAll('[data-act-relic]').forEach(el => {
        el.onclick = () => AD.Game.pickActBossRelic(parseInt(el.dataset.actRelic, 10));
      });
      this.screenRoot.querySelectorAll('[data-act-card]').forEach(el => {
        el.onclick = () => AD.Game.pickActRareCard(parseInt(el.dataset.actCard, 10));
      });
      const skipBtn = this.screenRoot.querySelector('#btn-act-skip-card');
      if (skipBtn) skipBtn.onclick = () => AD.Game.skipActRareCard();
      const nextBtn = this.screenRoot.querySelector('#btn-next-act');
      if (nextBtn && readyToWarp) nextBtn.onclick = () => AD.Game.advanceToNextAct();
    }

    // === REST STATION (3 CHOICES + SIDE-BY-SIDE UPGRADE) ===
    renderRest() {
      const run = AD.Game.run;
      const healAmt = Math.round(run.maxHp * 0.35);
      const upgradable = run.deck.filter(c => !c.upgraded);

      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel">
            <div class="scene-header">
              ${AD.Art.sceneSvg('rest')}
              <div>
                <div class="panel-kicker">ORBITAL DRYDOCK · 空间站干船坞</div>
                <h2 class="panel-title">停靠星港整备休整</h2>
                <div style="font-size:13px; color:#94a3b8; margin-top:4px;">船坞机械臂已对接，请选择一项整备维护协议：</div>
              </div>
            </div>
            <div class="rest-options">
              <div class="choice-card" id="rest-heal">
                <div class="choice-icon" style="color:#34d399">✚</div>
                <div class="choice-title">纳米船体维修</div>
                <div class="choice-desc">恢复 <strong style="color:#34d399">+${healAmt}</strong> 点舰体耐久（35% 最大生命）。<br>当前耐久：${run.hp} / ${run.maxHp}</div>
              </div>
              <div class="choice-card ${upgradable.length === 0 ? 'disabled' : ''}" id="rest-upgrade">
                <div class="choice-icon" style="color:#facc15">⚡</div>
                <div class="choice-title">核心协议超频</div>
                <div class="choice-desc">选择 1 张卡牌永久升级至 <strong style="color:#4ade80">+</strong> 版本，支持查看<b>升级前后并排对比</b>！</div>
              </div>
              <div class="choice-card" id="rest-supply">
                <div class="choice-icon" style="color:#c084fc">🧪</div>
                <div class="choice-title">星港补给搜寻</div>
                <div class="choice-desc">获取 <b>1 支随机战术合剂</b> 与 <strong style="color:#facc15">+25 星币</strong>（合剂槽满则折算额外星币）。</div>
              </div>
            </div>
          </div>
        </div>
      `;

      this.screenRoot.querySelector('#rest-heal').onclick = () => AD.Game.restHeal();
      this.screenRoot.querySelector('#rest-supply').onclick = () => AD.Game.restSupply();
      if (upgradable.length > 0) {
        this.screenRoot.querySelector('#rest-upgrade').onclick = () => this.openUpgradePickerModal(upgradable);
      }
    }

    // === BLACK MARKET SHOP (MERCHANT + 50% OFF + POTIONS) ===
    renderShop() {
      const run = AD.Game.run;
      const shop = AD.Game.shop;
      if (!shop) return;

      const cardsHtml = shop.cards.map((item, i) => {
        const canBuy = !item.sold && run.credits >= item.price;
        return `<div class="reward-card-slot ${item.sold ? 'sold-badge' : ''}" data-buy-card="${i}">
          ${item.discount && !item.sold ? '<div class="discount-ribbon">50% OFF</div>' : ''}
          ${this.renderCardHTML(item.card)}
          <div class="price-tag ${!canBuy && !item.sold ? 'cant-afford' : ''}">
            ${item.sold ? '已售罄' : (item.discount ? `<s>${item.origPrice}</s>✦ ${item.price}` : `✦ ${item.price} 星币`)}
          </div>
        </div>`;
      }).join('');

      const relicsHtml = shop.relics.map((item, i) => {
        const canBuy = !item.sold && run.credits >= item.price;
        const r = item.relic;
        return `<div class="shop-item-card ${item.sold ? 'sold-badge' : ''}" data-buy-relic="${i}">
          <div class="relic-chip" style="color:${r.color}">${AD.Art.relicSvg(r.icon)}</div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:800; font-size:13.5px; color:${r.color}">${r.name}</div>
            <div style="font-size:11.5px; color:#cbd5e1; margin:2px 0;">${r.desc}</div>
            <div class="price-tag ${!canBuy && !item.sold ? 'cant-afford' : ''}" style="display:inline-block; padding:2px 8px; font-size:11.5px;">
              ${item.sold ? '已购买' : `✦ ${item.price} 星币`}
            </div>
          </div>
        </div>`;
      }).join('');

      const potionsHtml = shop.potions.map((item, i) => {
        const canBuy = !item.sold && run.credits >= item.price;
        const p = item.potion;
        return `<div class="shop-item-card ${item.sold ? 'sold-badge' : ''}" data-buy-pot="${i}">
          <div class="potion-slot filled" style="color:${p.color}; width:38px; height:38px; flex-shrink:0;">${AD.Art.potionSvg(p.icon)}</div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:800; font-size:13.5px; color:${p.color}">${p.name}</div>
            <div style="font-size:11.5px; color:#cbd5e1; margin:2px 0;">${p.desc}</div>
            <div class="price-tag ${!canBuy && !item.sold ? 'cant-afford' : ''}" style="display:inline-block; padding:2px 8px; font-size:11.5px;">
              ${item.sold ? '已购买' : `✦ ${item.price} 星币`}
            </div>
          </div>
        </div>`;
      }).join('');

      const canPurge = !shop.purged && run.credits >= shop.purgePrice && run.deck.length > 5;

      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel">
            <div class="scene-header">
              ${AD.Art.sceneSvg('merchant')}
              <div style="flex:1">
                <div class="panel-kicker">BLACK MARKET PORT · 黑市空间港</div>
                <h2 class="panel-title">军火与黑市交易所 <span style="color:#facc15; font-size:19px;">（余额 ✦ ${run.credits}）</span></h2>
                <div class="merchant-quote">${shop.quote}</div>
              </div>
            </div>

            <div class="reward-cards-row">${cardsHtml}</div>

            <div class="shop-lower-grid">
              <div class="shop-section-box">
                <div class="shop-section-title">◈ 走私星际遗物</div>
                ${relicsHtml || '<div style="color:#64748b; font-size:12px;">遗物已全部收集！</div>'}
              </div>
              <div class="shop-section-box">
                <div class="shop-section-title">🧪 军用战术合剂</div>
                ${potionsHtml}
              </div>
            </div>

            <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap; justify-content:center;">
              <button class="btn-secondary" id="btn-shop-purge" ${!canPurge ? 'disabled style="opacity:0.45;cursor:not-allowed"' : ''}>
                🗑 精简卡组：永久移除 1 张牌（${shop.purged ? '本港已用' : `✦ ${shop.purgePrice} 星币`}）
              </button>
              <button class="btn-primary" id="btn-shop-leave" style="padding:10px 28px;">离开空间港 →</button>
            </div>
          </div>
        </div>
      `;

      this._attachCardKeywordHover(this.screenRoot);
      this.screenRoot.querySelectorAll('[data-buy-card]').forEach(el => {
        el.onclick = () => AD.Game.buyShopCard(parseInt(el.dataset.buyCard, 10));
      });
      this.screenRoot.querySelectorAll('[data-buy-relic]').forEach(el => {
        el.onclick = () => AD.Game.buyShopRelic(parseInt(el.dataset.buyRelic, 10));
      });
      this.screenRoot.querySelectorAll('[data-buy-pot]').forEach(el => {
        el.onclick = () => AD.Game.buyShopPotion(parseInt(el.dataset.buyPot, 10));
      });
      const purgeBtn = this.screenRoot.querySelector('#btn-shop-purge');
      if (purgeBtn && canPurge) {
        purgeBtn.onclick = () => {
          this.openSimplePickerModal('选择 1 张卡牌永久移出卡组', run.deck, (uid) => {
            this.closeModal();
            AD.Game.purgeCardInShop(uid);
          }, '确认移除');
        };
      }
      this.screenRoot.querySelector('#btn-shop-leave').onclick = () => AD.Game.leaveShop();
    }

    // === MYSTERY EVENT ===
    renderEvent() {
      const ev = AD.Game.currentEvent;
      if (!ev) return;

      let actionHtml = '';
      if (ev.resolvedText) {
        actionHtml = `
          <div class="event-story" style="border-color:#34d399; color:#a7f3d0;">${ev.resolvedText}</div>
          <button class="btn-primary" id="btn-event-leave">继续星际航行 →</button>
        `;
      } else {
        const btns = ev.def.choices.map((ch, i) => {
          const ok = ch.canChoose(AD.Game.run);
          return `<button class="event-btn" data-choice="${i}" ${!ok ? 'disabled' : ''}>
            <strong style="font-size:15px;">${ch.label}</strong>
            <span class="event-btn-hint">${ch.hint}${!ok ? '（条件不足）' : ''}</span>
          </button>`;
        }).join('');
        actionHtml = `<div class="event-choices">${btns}</div>`;
      }

      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel">
            <div class="scene-header">
              ${AD.Art.sceneSvg(ev.def.scene || 'anomaly')}
              <div>
                <div class="panel-kicker">ANOMALY DETECTED · ${ev.def.tag}</div>
                <h2 class="panel-title">${ev.def.title}</h2>
              </div>
            </div>
            <div class="event-story">${ev.def.story}</div>
            ${actionHtml}
          </div>
        </div>
      `;

      this.screenRoot.querySelectorAll('[data-choice]').forEach(el => {
        el.onclick = () => AD.Game.chooseEventOption(parseInt(el.dataset.choice, 10));
      });
      const leave = this.screenRoot.querySelector('#btn-event-leave');
      if (leave) leave.onclick = () => AD.Game.leaveEvent();
    }

    // === VICTORY / DEFEAT ===
    renderEnd(victory) {
      const run = AD.Game.run;
      const relicsHtml = run.relics.map(rid => {
        const r = AD.Data.RELICS[rid];
        return `<div class="relic-chip" style="color:${r.color}" title="${r.name}：${r.desc}">${AD.Art.relicSvg(r.icon)}</div>`;
      }).join('');

      const actInfo = AD.Data.ACTS[run.act || 1] || AD.Data.ACTS[1];
      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel" style="border-color:${victory ? '#facc15' : '#f43f5e'}">
            <div class="panel-kicker" style="color:${victory ? '#fde047' : '#fb7185'}">${victory ? 'ULTIMATE CAMPAIGN CLEARED' : 'HULL INTEGRITY CRITICAL'}</div>
            <h2 class="panel-title" style="color:${victory ? '#fde047' : '#fb7185'}">
              ${victory ? '👑 史诗凯旋！你击破了终极 Boss 创世欧米茄！' : '💥 舰体失联 · 航行终止'}
            </h2>
            <p style="margin:0; color:#cbd5e1; text-align:center;">
              ${victory ? `你驾驶【${run.ship.name}】横跨全部四大星域，击败四大关底霸主，完成了传奇牌阵构筑！` : `你的舰队止步于【${actInfo.name}】第 ${run.actFloor || run.floor}/${run.actMaxFloors || actInfo.layers} 层。调整构筑思路，再次向星渊发起突围吧！`}
            </p>
            <div class="summary-grid">
              <div class="summary-cell"><strong>${actInfo.shortName}</strong><span>最高抵达星域</span></div>
              <div class="summary-cell"><strong>${run.kills}</strong><span>击毁敌舰</span></div>
              <div class="summary-cell"><strong>${run.maxCombo} 连</strong><span>最高单回合连击</span></div>
              <div class="summary-cell"><strong>${run.relics.length}</strong><span>收集遗物数</span></div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">${relicsHtml}</div>
            <div style="display:flex; gap:12px; margin-top:6px; flex-wrap:wrap; justify-content:center;">
              <button class="btn-primary" id="btn-retry">✦ 再来一局（${run.ship.code}）</button>
              <button class="btn-secondary" id="btn-end-share">📤 分享给朋友</button>
              <button class="btn-secondary" id="btn-back-title">返回舰队整备页</button>
            </div>
          </div>
        </div>
      `;

      this.screenRoot.querySelector('#btn-retry').onclick = () => AD.Game.startNewRun(run.ship.id);
      this.screenRoot.querySelector('#btn-end-share').onclick = () => this.shareGame();
      this.screenRoot.querySelector('#btn-back-title').onclick = () => AD.Game.returnToTitle();
    }

    // === MODALS (DECK / UPGRADE COMPARE / COMPENDIUM / GUIDE) ===
    openMobileMenuModal() {
      this.modalState = { type: 'mobile_menu' };
      const bodyHtml = `
        <div style="display:flex; flex-direction:column; gap:10px; width:100%; max-width:320px;">
          <div style="text-align:center; font-size:12.5px; color:#34d399; padding:6px 10px; border-radius:10px; background:rgba(52,211,153,0.1); border:1px solid rgba(52,211,153,0.3);">
            💾 你的航行进度已实时自动保存
          </div>
          <button class="btn-secondary" id="mm-comp">📚 星渊全图鉴</button>
          <button class="btn-secondary" id="mm-guide">？ 玩法与机制指南</button>
          <button class="btn-secondary" id="mm-mute">${AD.Audio.muted ? '🔇 开启游戏音效' : '🔊 关闭游戏音效'}</button>
          <button class="btn-secondary" id="mm-share">📤 分享游戏给朋友</button>
          <button class="btn-primary" id="mm-home" style="padding:11px 18px;">⌂ 保存并返回主菜单</button>
        </div>
      `;
      this._showModal('战术菜单', bodyHtml);
      this.modalRoot.querySelector('#mm-comp').onclick = () => { this.closeModal(); this.openCompendiumModal(); };
      this.modalRoot.querySelector('#mm-guide').onclick = () => { this.closeModal(); this.openGuideModal(); };
      this.modalRoot.querySelector('#mm-mute').onclick = () => { AD.Audio.toggleMute(); this.renderTopHud(); this.openMobileMenuModal(); };
      this.modalRoot.querySelector('#mm-share').onclick = () => { this.closeModal(); this.shareGame(); };
      this.modalRoot.querySelector('#mm-home').onclick = () => { this.closeModal(); this._clearSelection(); AD.Game.returnToTitle(); };
    }

    openNewGameConfirmModal(saved) {
      this.modalState = { type: 'confirm_new' };
      const bodyHtml = `
        <div style="display:flex; flex-direction:column; align-items:center; gap:14px; text-align:center; max-width:380px;">
          <div style="font-size:15px; line-height:1.65; color:#e2e8f0;">
            当前存在自动存档：<strong style="color:${saved.ship.color}">${saved.ship.name}</strong>（<b>${saved.actShortName}</b> 第 <b>${saved.actFloor}/${saved.actMaxFloors}</b> 层，❤ ${saved.hp}/${saved.maxHp}）。<br>
            开始新游戏将覆盖旧存档，确认重新启航吗？
          </div>
          <div style="display:flex; gap:12px; flex-wrap:wrap; justify-content:center;">
            <button class="btn-continue" id="btn-cf-cont" style="padding:10px 20px;">▶ 继续旧存档</button>
            <button class="btn-primary" id="btn-cf-new" style="padding:10px 20px;">✦ 覆盖并开新局</button>
          </div>
        </div>
      `;
      this._showModal('确认开始新游戏', bodyHtml);
      this.modalRoot.querySelector('#btn-cf-cont').onclick = () => { this.closeModal(); AD.Game.continueSavedRun(); };
      this.modalRoot.querySelector('#btn-cf-new').onclick = () => { this.closeModal(); AD.Game.startNewRun(this.selectedShipId); };
    }

    openPotionConfirmModal(slotIdx, potion, usable) {
      this.modalState = { type: 'potion' };
      const bodyHtml = `
        <div style="display:flex; flex-direction:column; align-items:center; gap:14px; text-align:center; max-width:340px;">
          <div class="potion-slot filled" style="color:${potion.color}; width:56px; height:56px;">${AD.Art.potionSvg(potion.icon)}</div>
          <div style="font-size:18px; font-weight:900; color:${potion.color}">${potion.name}</div>
          <div style="font-size:14px; color:#e2e8f0; line-height:1.6;">${potion.desc}</div>
          <div style="display:flex; gap:12px; margin-top:4px;">
            <button class="btn-primary" id="btn-pot-use" style="padding:10px 22px;" ${!usable ? 'disabled style="opacity:0.45"' : ''}>🧪 ${usable ? '立即使用' : '仅战斗可用'}</button>
            <button class="btn-secondary" id="btn-pot-drop">🗑 丢弃</button>
          </div>
        </div>
      `;
      this._showModal('战术合剂确认', bodyHtml);
      const useBtn = this.modalRoot.querySelector('#btn-pot-use');
      if (useBtn && usable) {
        useBtn.onclick = () => { this.closeModal(); AD.Game.usePotion(slotIdx); };
      }
      this.modalRoot.querySelector('#btn-pot-drop').onclick = () => { this.closeModal(); AD.Game.discardPotion(slotIdx); };
    }

    openPileModal(title, cards) {
      this.modalState = { type: 'pile' };
      const bodyHtml = cards.length
        ? cards.map(c => this.renderCardHTML(c)).join('')
        : `<div style="color:#94a3b8; padding:28px;">此牌堆目前为空。</div>`;
      this._showModal(title, bodyHtml);
      this._attachCardKeywordHover(this.modalRoot);
    }

    openSimplePickerModal(title, cards, onPick, btnLabel) {
      this.modalState = { type: 'picker' };
      const bodyHtml = cards.map(c => `
        <div class="reward-card-slot" data-pick-uid="${c.uid}">
          ${this.renderCardHTML(c)}
          <button class="btn-secondary" style="padding:5px 14px; font-size:12px;">${btnLabel}</button>
        </div>
      `).join('');
      this._showModal(title, bodyHtml);
      this._attachCardKeywordHover(this.modalRoot);
      this.modalRoot.querySelectorAll('[data-pick-uid]').forEach(el => {
        el.onclick = () => onPick(parseInt(el.dataset.pickUid, 10));
      });
    }

    openUpgradePickerModal(upgradableCards) {
      this.modalState = { type: 'upgrade', cards: upgradableCards };
      this.upgradeConfirmUid = null;
      this._renderUpgradeModal();
    }

    _renderUpgradeModal() {
      const cards = this.modalState.cards;
      let compareHtml = '';
      if (this.upgradeConfirmUid != null) {
        const chosen = cards.find(c => c.uid === this.upgradeConfirmUid);
        if (chosen) {
          const upgradedCopy = Object.assign({}, chosen, { upgraded: true });
          compareHtml = `
            <div class="upgrade-compare-stage">
              <div style="font-size:14px; font-weight:800; color:#86efac;">超频对比预览 · 升级前 → 升级后</div>
              <div class="upgrade-pair">
                ${this.renderCardHTML(chosen)}
                <div class="upgrade-arrow">➔</div>
                ${this.renderCardHTML(upgradedCopy)}
              </div>
              <div style="display:flex; gap:12px;">
                <button class="btn-primary" id="btn-confirm-upgrade" style="padding:10px 26px;">⚡ 确认超频升级</button>
                <button class="btn-secondary" id="btn-cancel-upgrade">重选其他卡牌</button>
              </div>
            </div>
          `;
        }
      }

      const listHtml = cards.map(c => `
        <div class="reward-card-slot" data-preview-uid="${c.uid}">
          ${this.renderCardHTML(c)}
          <button class="btn-secondary" style="padding:5px 14px; font-size:12px;">对比升级效果</button>
        </div>
      `).join('');

      this._showModal('空间站核心超频 · 选择卡牌查看升级前后对比', compareHtml + listHtml);
      this._attachCardKeywordHover(this.modalRoot);

      this.modalRoot.querySelectorAll('[data-preview-uid]').forEach(el => {
        el.onclick = () => {
          this.upgradeConfirmUid = parseInt(el.dataset.previewUid, 10);
          AD.Audio.play('click');
          this._renderUpgradeModal();
        };
      });
      const confirmBtn = this.modalRoot.querySelector('#btn-confirm-upgrade');
      if (confirmBtn) {
        confirmBtn.onclick = () => {
          const uid = this.upgradeConfirmUid;
          this.closeModal();
          AD.Game.restUpgradeCard(uid);
        };
      }
      const cancelBtn = this.modalRoot.querySelector('#btn-cancel-upgrade');
      if (cancelBtn) {
        cancelBtn.onclick = () => { this.upgradeConfirmUid = null; this._renderUpgradeModal(); };
      }
    }

    openCompendiumModal() {
      this.modalState = { type: 'compendium' };
      this._renderCompendium();
    }

    _renderCompendium() {
      const tab = this.compendiumTab;
      const cardsAll = Object.values(AD.Data.CARDS);
      const relicsAll = Object.values(AD.Data.RELICS);
      const potsAll = Object.values(AD.Data.POTIONS);
      const enemiesAll = Object.values(AD.Data.ENEMIES);

      const tabsHtml = `
        <div class="modal-tabs">
          <button class="tab-btn ${tab === 'cards' ? 'active' : ''}" data-ctab="cards">🃏 卡牌 (${cardsAll.length})</button>
          <button class="tab-btn ${tab === 'relics' ? 'active' : ''}" data-ctab="relics">◈ 遗物 (${relicsAll.length})</button>
          <button class="tab-btn ${tab === 'potions' ? 'active' : ''}" data-ctab="potions">🧪 合剂 (${potsAll.length})</button>
          <button class="tab-btn ${tab === 'enemies' ? 'active' : ''}" data-ctab="enemies">🚀 3D 敌舰 (${enemiesAll.length})</button>
          ${tab === 'cards' ? `
            <span style="width:1px; height:18px; background:rgba(148,163,184,0.3); margin:0 4px;"></span>
            <button class="tab-btn ${this.compendiumFilter === 'all' ? 'active' : ''}" data-cflt="all">全部</button>
            <button class="tab-btn ${this.compendiumFilter === 'attack' ? 'active' : ''}" data-cflt="attack">攻击</button>
            <button class="tab-btn ${this.compendiumFilter === 'skill' ? 'active' : ''}" data-cflt="skill">技能</button>
            <button class="tab-btn ${this.compendiumFilter === 'power' ? 'active' : ''}" data-cflt="power">能力</button>
            <button class="tab-btn ${this.compendiumUpgraded ? 'active' : ''}" id="btn-toggle-up" style="color:#4ade80">⚡ 预览 +超频</button>
          ` : ''}
        </div>
      `;

      let bodyHtml = '';
      if (tab === 'cards') {
        const list = cardsAll.filter(c => this.compendiumFilter === 'all' || c.type === this.compendiumFilter);
        bodyHtml = list.map(c => this.renderCardHTML({ id: c.id, upgraded: this.compendiumUpgraded })).join('');
      } else if (tab === 'relics') {
        bodyHtml = `<div class="compendium-grid">${relicsAll.map(r => `
          <div class="comp-item">
            <div class="relic-chip" style="color:${r.color}; width:42px; height:42px;">${AD.Art.relicSvg(r.icon)}</div>
            <div>
              <div style="font-weight:900; font-size:14px; color:${r.color}">${r.name} <span style="font-size:11px; color:#94a3b8; font-weight:600">(${r.rarity})</span></div>
              <div style="font-size:12px; color:#cbd5e1; margin-top:3px; line-height:1.45;">${r.desc}</div>
            </div>
          </div>
        `).join('')}</div>`;
      } else if (tab === 'enemies') {
        bodyHtml = `<div class="compendium-grid">${enemiesAll.map(e => {
          const badge = e.ultimateBoss ? '<span style="color:#fde047">[终极BOSS]</span>' : (e.boss ? '<span style="color:#f43f5e">[关底BOSS]</span>' : (e.elite ? '<span style="color:#facc15">[精英]</span>' : '<span style="color:#94a3b8">[常规]</span>'));
          const p1 = e.plan(e, 1, null);
          const p2 = e.plan(e, 2, null);
          return `<div class="comp-enemy-card" style="--e-col:${e.color}">
            <div class="comp-enemy-stage">${AD.Art.ship3DHtml(e.sprite || e.id, e.name)}</div>
            <div style="font-weight:900; font-size:14px; color:${e.color}">${badge} ${e.name}</div>
            <div style="font-size:12px; color:#cbd5e1;">耐久 <b>${e.maxHp}</b> · 招式：${p1.label} / ${p2.label}</div>
          </div>`;
        }).join('')}</div>`;
      } else {
        bodyHtml = `<div class="compendium-grid">${potsAll.map(p => `
          <div class="comp-item">
            <div class="potion-slot filled" style="color:${p.color}; width:42px; height:42px; flex-shrink:0;">${AD.Art.potionSvg(p.icon)}</div>
            <div>
              <div style="font-weight:900; font-size:14px; color:${p.color}">${p.name}</div>
              <div style="font-size:12px; color:#cbd5e1; margin-top:3px; line-height:1.45;">${p.desc}</div>
            </div>
          </div>
        `).join('')}</div>`;
      }

      this._showModal('📚 星渊牌阵 · 全图鉴百科', bodyHtml, tabsHtml);
      this._attachCardKeywordHover(this.modalRoot);

      this.modalRoot.querySelectorAll('[data-ctab]').forEach(btn => {
        btn.onclick = () => { this.compendiumTab = btn.dataset.ctab; this._renderCompendium(); };
      });
      this.modalRoot.querySelectorAll('[data-cflt]').forEach(btn => {
        btn.onclick = () => { this.compendiumFilter = btn.dataset.cflt; this._renderCompendium(); };
      });
      const upBtn = this.modalRoot.querySelector('#btn-toggle-up');
      if (upBtn) upBtn.onclick = () => { this.compendiumUpgraded = !this.compendiumUpgraded; this._renderCompendium(); };
    }

    openGuideModal() {
      this.modalState = { type: 'guide' };
      const bodyHtml = `
        <div class="guide-content">
          <div class="guide-block">
            <h4>🎮 操作与瞄准预判</h4>
            <div>• <b>拖拽 / 点击出牌</b>：悬停或瞄准敌舰时，敌方血条会实时闪烁<b>预扣伤害</b>，达到斩杀线自动亮起 <b>☠ 斩杀!</b>。<br>
            • <b>快捷键</b>：<code>1-9</code> 选牌，<code>E</code> / <code>空格</code> 结束回合，<code>Esc</code> / 右键取消瞄准。</div>
          </div>
          <div class="guide-block">
            <h4>✦ 特色机制：连击 & 星辰谐振</h4>
            <div>• 单回合内每打 1 张牌叠加连击，打出第 <b>4 张牌</b> 爆发<b>「星辰谐振」</b>立刻回复 <b>+1 能量</b>！<br>
            • 每次施放卡牌或敌舰出招，屏幕顶部都会弹出<b>技能释放横幅</b>并记录在左上角实时战报流中。</div>
          </div>
          <div class="guide-block">
            <h4>🧪 战术合剂（药水栏）</h4>
            <div>• 顶部栏有 <b>3 格合剂槽</b>，战斗掉落、黑市购买或空间站搜寻均可获得。<br>
            • 战斗中<b>左键点击</b>合剂立即施放（急救液随时可用），<b>右键点击</b>可丢弃腾出空槽。</div>
          </div>
          <div class="guide-block">
            <h4>🌌 10 层星区爬塔策略</h4>
            <div>• 善用黑市 <b>5 折特惠卡</b> 与 <b>移除基础牌</b> 让核心构筑循环更丝滑。<br>
            • 空间站升级支持<b>升级前后并排对比</b>，进第 10 层 Boss 战前记得强化核心防御与爆发牌！</div>
          </div>
        </div>
      `;
      this._showModal('星渊牌阵 · 战术指南', bodyHtml);
    }

    _showModal(title, bodyHtml, extraHeaderHtml = '') {
      this.modalRoot.classList.remove('hidden');
      this.modalRoot.innerHTML = `
        <div class="modal-box">
          <div class="modal-header">
            <h3>${title}</h3>
            ${extraHeaderHtml}
            <button class="hud-btn" id="btn-close-modal">✕ 关闭 [Esc]</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      `;
      this.modalRoot.querySelector('#btn-close-modal').onclick = () => this.closeModal();
      this.modalRoot.onclick = (e) => {
        if (e.target === this.modalRoot) this.closeModal();
      };
    }

    closeModal() {
      this.modalState = null;
      this.hideTooltip();
      this.modalRoot.classList.add('hidden');
      this.modalRoot.innerHTML = '';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    AD.UI = new UIController();
  });
})(window.AD = window.AD || {});
