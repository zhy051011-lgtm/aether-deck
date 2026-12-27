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
      this.showcaseRoot = document.getElementById('showcase-root');
      this._showcaseOpenAt = 0;
      this._showcaseActive = false;

      this.selectedShipId = AD.Data.SHIPS[0].id;
      this.selectedDifficulty = 0;
      this.selectedHandIdx = null;
      this.hoveredHandIdx = null;
      this.dragState = null;
      this.hoveredEnemyIdx = null;
      this.modalState = null;
      this.compendiumTab = 'cards';
      this.compendiumUpgraded = false;
      this.compendiumFilter = 'all';
      this.compendiumClassFilter = 'all';
      this.upgradeConfirmUid = null;
      this.accountTab = 'profile';
      this.lbTab = 'score';
      this.lbIncludeNpc = true;
      this.lbSearchQuery = '';
      this._previewIdentity = null;
      this._onboardDismissed = false;
      this._toastTimer = null;

      const activeAcc = AD.Account ? AD.Account.getActiveAccount() : null;
      if (activeAcc && activeAcc.avatarShip) {
        this.selectedShipId = activeAcc.avatarShip;
      }

      this._bannerTimer = null;
      this._bannerFadeTimer = null;

      this._syncViewportScale();
      this.stage = new AD.CanvasStage(document.getElementById('space-canvas'));
      AD.Game.bindStage(this.stage);
      AD.Game.onUpdate = () => this.render();
      AD.Game.onCastBanner = (payload) => this.showCastBanner(payload);
      AD.Game.onLootReveal = (items) => this.openLootShowcase(items);
      this.stage.onResize = () => {
        this._syncViewportScale();
        if (AD.Game.screen === 'combat') this._positionCombatAnchors();
      };

      this._bindGlobalEvents();
      if (AD.Audio && AD.Audio.syncScene) {
        AD.Audio.syncScene(AD.Game.screen, AD.Game.run, AD.Game.combat);
      }
      this.render();

      if (AD.Account && AD.Account.needsOnboarding() && !this._onboardDismissed) {
        setTimeout(() => {
          if (AD.Account.needsOnboarding() && !this.modalState) {
            this.openWelcomeModal();
          }
        }, 120);
      }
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

    _syncViewportScale() {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 800;
      const root = document.documentElement;
      if (w <= 760) {
        root.style.setProperty('--ui-scale', '1');
        root.style.setProperty('--ui-w-scale', '1');
        root.style.setProperty('--ui-h-scale', '1');
        root.classList.remove('compact-desktop');
        return;
      }
      const ws = w / 1440;
      const hs = h / 880;
      const s = Math.max(0.56, Math.min(1.06, Math.min(ws, hs)));
      root.style.setProperty('--ui-scale', s.toFixed(4));
      root.style.setProperty('--ui-w-scale', Math.max(0.54, Math.min(1.06, ws)).toFixed(4));
      root.style.setProperty('--ui-h-scale', Math.max(0.54, Math.min(1.06, hs)).toFixed(4));
      root.classList.toggle('compact-desktop', w < 1180 || h < 740);
    }

    _bindGlobalEvents() {
      window.addEventListener('resize', () => {
        this._syncViewportScale();
        if (AD.Game.screen === 'combat') this._positionCombatAnchors();
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
          this._syncViewportScale();
          if (AD.Game.screen === 'combat') this._positionCombatAnchors();
        });
      }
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
        const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        const typing = (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable));
        if (this._showcaseActive) {
          if ((e.key === 'Escape' || e.key === 'Enter' || e.code === 'Space') && (Date.now() - this._showcaseOpenAt > 320)) {
            e.preventDefault();
            this.closeLootShowcase();
          }
          return;
        }
        if (this.modalState) {
          if (e.key === 'Escape') this.closeModal();
          return;
        }
        if (typing) return;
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
        if (e.key === 'q' || e.key === 'Q') {
          e.preventDefault();
          this._clearSelection();
          AD.Game.useActiveShipSkill();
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

    async _copyText(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (e) {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        ta.remove();
        return !!ok;
      } catch (e) {
        return false;
      }
    }

    async shareGame() {
      const url = window.location.href;
      const acc = AD.Account ? AD.Account.getActiveAccount() : null;
      const who = acc ? `我是指挥官【${acc.username}】(${acc.code})，` : '';
      const shareData = {
        title: '星渊牌阵 · AETHER DECK',
        text: `${who}邀你来玩 Blender 3D 四大星域深空肉鸽卡牌，手机打开就能玩，来排行榜一决高下！`,
        url
      };
      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (e) {}
      }
      if (await this._copyText(`${shareData.text}\n${url}`)) {
        this.showToast('✦ 分享文案与链接已复制，快发给微信好友吧！');
        return;
      }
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

      const clsMeta = (AD.Data.CLASS_META && def.classId && AD.Data.CLASS_META[def.classId]) ? AD.Data.CLASS_META[def.classId] : null;
      const clsTagHtml = (clsMeta && (def.classId === 'neutral' || !combat))
        ? `<span class="card-class-tag" style="color:${clsMeta.color}">${clsMeta.short}</span>`
        : '';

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
            <span>${typeLabel}${def.target === 'all' ? ' · 全体' : ''}</span>${clsTagHtml}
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
      const diffDef = AD.Game.getDifficultyDef();
      const diffBadgeHtml = diffDef.id > 0
        ? `<span class="hud-diff-badge" style="color:${diffDef.color}">${diffDef.id === 2 ? '☠' : '★'}${diffDef.short}</span>`
        : '';
      const ultInfo = AD.Game.getUltCharge();
      const hudUltHtml = `<span class="hud-diff-badge hud-desktop-only" style="color:${ultInfo.ready ? '#fde047' : '#7dd3fc'}" title="每击杀 10 艘敌舰攒满可释放旗舰终极技">⚡大招 ${ultInfo.current}/${ultInfo.max}</span>`;
      const resReq = AD.Game.getResonanceThreshold();
      const combatCombo = inCombat ? AD.Game.combat.cardsPlayedThisTurn : 0;
      const combatRes = inCombat ? AD.Game.combat.resonanceTriggeredThisTurn : false;
      const mPips = Array.from({ length: resReq }, (_, i) => i + 1).map(n => `<span class="combo-pip ${combatCombo >= n ? 'lit' : ''}"></span>`).join('');
      const mobileComboHtml = inCombat
        ? `<div class="mobile-combo-inline ${combatRes ? 'resonated' : ''}"><span>${combatRes ? '✦谐振' : `连击 ${combatCombo}/${resReq}`}</span><div class="combo-pips" style="gap:3px">${mPips}</div></div>`
        : `<span style="font-size:11px; color:#64748b; white-space:nowrap;">💾 自动存档</span>`;

      const activeAcc = AD.Account ? AD.Account.getActiveAccount() : null;
      const hudAcctHtml = activeAcc
        ? `<button class="hud-account-chip hud-desktop-only" id="btn-hud-account" title="指挥官档案 · ${AD.Account.escapeHtml(activeAcc.code)}">
            ${AD.Account.crestSvg(activeAcc.uid, 20)}
            <span>${AD.Account.escapeHtml(activeAcc.username)}</span>
          </button>`
        : '';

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
            ${diffBadgeHtml}
            ${hudUltHtml}
            <div class="potion-belt hud-desktop-only">${potionsHtml}</div>
          </div>

          <div class="relic-bar hud-desktop-only">${relicsHtml}</div>

          <div class="hud-group">
            ${hudAcctHtml}
            ${inCombat && AD.Game.combatStartSnapshot ? `<button class="hud-btn hud-desktop-only hud-restart-btn" id="btn-restart-combat" title="重开本关（回到第 1 回合开场，初始手牌与牌堆顺序不变）">↺ 重开</button>` : ''}
            <button class="hud-btn" id="btn-view-deck">🃏 ${run.deck.length}</button>
            <button class="hud-btn hud-desktop-only" id="btn-hud-lb">🏆 排行</button>
            <button class="hud-btn hud-desktop-only" id="btn-compendium">📚 图鉴</button>
            <button class="hud-btn hud-desktop-only" id="btn-guide">？ 指南</button>
            <button class="hud-btn hud-desktop-only" id="btn-bgm" title="${AD.Audio.bgmMuted ? '开启背景音乐' : '正在播放：' + AD.Audio.getCurrentTrackLabel()}">${AD.Audio.bgmMuted ? '🎵✕' : '🎵'}</button>
            <button class="hud-btn hud-desktop-only" id="btn-mute" title="${AD.Audio.sfxMuted ? '开启战斗音效' : '关闭战斗音效'}">${AD.Audio.sfxMuted ? '🔇' : '🔊'}</button>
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
      const restartBtn = this.topHud.querySelector('#btn-restart-combat');
      if (restartBtn) restartBtn.onclick = () => this.openRestartCombatConfirmModal();
      const acctBtn = this.topHud.querySelector('#btn-hud-account');
      if (acctBtn) acctBtn.onclick = () => this.openAccountModal('profile');
      const lbBtn = this.topHud.querySelector('#btn-hud-lb');
      if (lbBtn) lbBtn.onclick = () => this.openLeaderboardModal();
      const compBtn = this.topHud.querySelector('#btn-compendium');
      if (compBtn) compBtn.onclick = () => this.openCompendiumModal();
      const guideBtn = this.topHud.querySelector('#btn-guide');
      if (guideBtn) guideBtn.onclick = () => this.openGuideModal();
      const bgmBtn = this.topHud.querySelector('#btn-bgm');
      if (bgmBtn) bgmBtn.onclick = () => {
        AD.Audio.toggleBgm();
        this.renderTopHud();
        this.showToast(AD.Audio.bgmMuted ? '🎵 已关闭背景音乐' : `🎵 正在播放：${AD.Audio.getCurrentTrackLabel()}`, 2000);
      };
      const muteBtn = this.topHud.querySelector('#btn-mute');
      if (muteBtn) muteBtn.onclick = () => { AD.Audio.toggleSfx(); this.renderTopHud(); };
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
      const activeAccForResume = AD.Account ? AD.Account.getActiveAccount() : null;
      const resumeOwnerTag = activeAccForResume
        ? ` · 专属归属：${AD.Account.escapeHtml(activeAccForResume.username)} (#${AD.Account.escapeHtml(activeAccForResume.code)})`
        : '';
      const resumeHtml = saved ? `
        <div class="resume-card">
          <div class="resume-info">
            <div class="resume-thumb">${AD.Art.ship3DHtml(saved.ship.id, saved.ship.name)}</div>
            <div>
              <div style="font-size:11px; font-weight:800; color:#34d399; letter-spacing:1.2px;">💾 独立自动存档 · ${screenLabelMap[saved.screen] || '航行中'}${resumeOwnerTag}</div>
              <div style="font-size:16px; font-weight:900; color:${saved.ship.color}; margin-top:2px;">${saved.ship.name}</div>
              <div class="resume-meta-row">
                <span style="color:#7dd3fc"><b>${saved.actShortName}</b> ${saved.actFloor}/${saved.actMaxFloors}层</span>
                <span>❤ <b>${saved.hp}/${saved.maxHp}</b></span>
                <span style="color:#facc15">✦ <b>${saved.credits}</b></span>
                <span>🃏 <b>${saved.deckCount}</b> 牌</span>
              </div>
              ${saved.screen === 'combat' ? `<div style="font-size:11px; color:#7dd3fc; margin-top:4px;">↺ 退出重进将从本关第 1 回合重新出牌（手牌顺序不变）</div>` : ''}
            </div>
          </div>
          <button class="btn-continue" id="btn-continue-run">▶ 继续上次航行</button>
        </div>
      ` : '';

      const shipsHtml = AD.Data.SHIPS.map(s => {
        const relic = AD.Data.RELICS[s.relicId];
        const pot = AD.Data.POTIONS[s.starterPotion];
        const sk = s.activeSkill;
        const poolCount = Object.values(AD.Data.CARDS).filter(c => c.classId === s.id).length;
        const sel = s.id === this.selectedShipId;
        return `<div class="ship-card ${sel ? 'selected' : ''}" data-ship="${s.id}" style="--ship-col:${s.color}">
          <div class="ship-preview-box">
            <span class="ship-hud-tag">3D // ${s.code}</span>
            ${AD.Art.ship3DHtml(s.id, s.name)}
          </div>
          <div class="ship-header">
            <span class="ship-name" style="color:${s.color}">${s.name}</span>
            <span class="ship-role">${s.role}</span>
          </div>
          <div class="ship-stat-pills">
            <span class="ship-stat-pill" style="color:#fb7185">❤ ${s.hp}</span>
            <span class="ship-stat-pill" style="color:#facc15">⚡ ${s.energy}能</span>
            <span class="ship-stat-pill" style="color:#7dd3fc">🃏 抽${s.draw || 5}</span>
            <span class="ship-stat-pill" style="color:#34d399">✦ ${s.credits || 60}币</span>
          </div>
          <p class="ship-desc">${s.desc}</p>
          <div class="ship-skill-box" style="border-color:color-mix(in srgb, ${sk.color} 45%, transparent)">
            <div class="ship-skill-head" style="color:${sk.color}"><span>${sk.icon} 终极技 · ${sk.name}</span><span>击杀${sk.killCost || 10}充能</span></div>
            <div>${sk.desc}</div>
          </div>
          <div class="ship-meta">
            <span>遗物 <strong style="color:${relic.color}">${relic.name}</strong></span>
            <strong style="color:${pot.color}">🧪 ${pot.name}</strong>
          </div>
          <button type="button" class="ship-deck-preview-btn" data-preview-deck="${s.id}">🃏 查看专属初始牌组 &amp; ${poolCount} 张职业卡池</button>
        </div>`;
      }).join('');

      const curDiff = AD.Data.DIFFICULTIES[this.selectedDifficulty] || AD.Data.DIFFICULTIES[0];
      const diffHtml = `
        <div class="diff-selector">
          <div class="diff-pills-row">
            ${AD.Data.DIFFICULTIES.map(d => `
              <button type="button" class="diff-pill ${d.id === this.selectedDifficulty ? 'active' : ''}" data-diff="${d.id}" style="--diff-col:${d.color}">
                <span>${d.tag} ${d.name}</span>
                ${d.scoreMult > 1 ? `<span style="font-size:11px; color:${d.color}">×${d.scoreMult}分</span>` : ''}
              </button>
            `).join('')}
          </div>
          <div class="diff-desc-line" style="color:${curDiff.color}">◈ ${curDiff.desc}</div>
        </div>
      `;

      const acc = AD.Account ? AD.Account.getActiveAccount() : null;
      const esc = AD.Account ? AD.Account.escapeHtml : (s => String(s || ''));
      let commanderBarHtml = '';
      if (acc) {
        const rankInfo = AD.Account.getRankInfo(acc.xp || 0);
        const achCount = (acc.achievements || []).length;
        const achTotal = AD.Account.ACHIEVEMENTS.length;
        const cloudTag = AD.Account.isCloudEnabled()
          ? `<span style="color:#34d399">☁ 云端已连</span>`
          : `<span style="color:#7dd3fc">🔐 独立档案</span>`;
        commanderBarHtml = `
          <div class="commander-bar">
            <div class="commander-bar-left">
              ${AD.Account.crestSvg(acc.uid, 48)}
              <div class="commander-ident">
                <div class="commander-name-line">
                  <span class="commander-name">${esc(acc.username)}</span>
                  <span class="commander-code-chip" id="btn-copy-cmd-code" title="点击复制专属指挥官编号">#${esc(acc.code)}</span>
                  <span class="rank-pill" style="color:${rankInfo.current.color}">${rankInfo.current.icon} Lv.${rankInfo.current.level} ${esc(rankInfo.current.title)}</span>
                  ${acc.isGuest ? `<span class="guest-pill" id="btn-upgrade-guest">游客 · 点此转正</span>` : ''}
                </div>
                <div class="commander-sub-line">
                  <span>${esc(acc.motto || '星辰大海，牌阵为锋')}</span>
                  <span>·</span>
                  <span>XP <div class="xp-mini-track"><div class="xp-mini-fill" style="width:${rankInfo.pct}%"></div></div> ${acc.xp || 0}${rankInfo.next ? '/' + rankInfo.next.xp : ' MAX'}</span>
                  <span>·</span>
                  <span>🏅 ${achCount}/${achTotal}</span>
                  <span>·</span>
                  ${cloudTag}
                </div>
              </div>
            </div>
            <div class="commander-bar-actions">
              <button class="btn-secondary" id="btn-open-account" style="padding:8px 14px; font-size:13px;">🪪 档案 / 换号</button>
              <button class="btn-secondary" id="btn-open-lb" style="padding:8px 14px; font-size:13px; border-color:rgba(250,204,21,0.5); color:#fde047;">🏆 排行榜</button>
            </div>
          </div>
        `;
      } else {
        commanderBarHtml = `
          <div class="commander-bar">
            <div class="commander-bar-left">
              ${AD.Account.crestSvg('preview_new_commander', 44)}
              <div class="commander-ident">
                <div class="commander-name-line">
                  <span class="commander-name">尚未创建专属指挥官账号</span>
                  <span class="rank-pill" style="color:#38bdf8">✦ 每人独一无二星徽 &amp; 编号</span>
                </div>
                <div class="commander-sub-line">
                  <span>创建后享独立自动存档、军衔勋章、换手机同步口令与好友排行榜 PK</span>
                </div>
              </div>
            </div>
            <div class="commander-bar-actions">
              <button class="btn-continue" id="btn-open-welcome" style="padding:8px 16px; font-size:13px;">✦ 领取专属账号</button>
              <button class="btn-secondary" id="btn-open-lb" style="padding:8px 14px; font-size:13px; border-color:rgba(250,204,21,0.5); color:#fde047;">🏆 排行榜</button>
            </div>
          </div>
        `;
      }

      this.screenRoot.innerHTML = `
        <div class="title-screen">
          <div class="title-hero">
            <div class="title-kicker"><span>AETHER DECK</span></div>
            <h1 class="title-main">星渊牌阵</h1>
            <p class="title-sub">构筑星舰牌阵 · 跃迁无尽星渊</p>
          </div>
          ${commanderBarHtml}
          ${resumeHtml}
          <div class="ship-grid">${shipsHtml}</div>
          ${diffHtml}
          <div class="title-actions">
            <button class="btn-primary" id="btn-launch">${saved ? '✦ 开始新游戏 · NEW RUN' : '✦ 启航出击 · LAUNCH RUN'}</button>
            <button class="btn-secondary" id="btn-title-compendium">📚 星渊全图鉴</button>
            <button class="btn-secondary" id="btn-title-guide">玩法说明</button>
            <button class="btn-secondary" id="btn-title-share">📤 分享给朋友</button>
            <button class="btn-secondary" id="btn-title-bgm">${AD.Audio.bgmMuted ? '🎵 音乐:关' : '🎵 音乐:开'}</button>
            <button class="btn-secondary" id="btn-title-mute">${AD.Audio.sfxMuted ? '🔇 音效:关' : '🔊 音效:开'}</button>
          </div>
          <div class="stats-strip">
            <span>总出航 <strong>${stats.runs}</strong></span>
            <span>终极通关 <strong>${stats.wins}</strong></span>
            <span>最高星域 <strong>第 ${stats.bestAct || 1} 幕</strong></span>
            <span>最高连击 <strong>${stats.bestCombo} 连</strong></span>
          </div>
        </div>
      `;

      const copyCodeBtn = this.screenRoot.querySelector('#btn-copy-cmd-code');
      if (copyCodeBtn && acc) {
        copyCodeBtn.onclick = async () => {
          const ok = await this._copyText(`${acc.username} #${acc.code}`);
          this.showToast(ok ? `✦ 已复制指挥官编号：#${acc.code}` : `你的指挥官编号：#${acc.code}`);
        };
      }
      const upgradeGuestBtn = this.screenRoot.querySelector('#btn-upgrade-guest');
      if (upgradeGuestBtn) upgradeGuestBtn.onclick = () => this.openAccountModal('profile');
      const openAcctBtn = this.screenRoot.querySelector('#btn-open-account');
      if (openAcctBtn) openAcctBtn.onclick = () => this.openAccountModal('profile');
      const openWelcomeBtn = this.screenRoot.querySelector('#btn-open-welcome');
      if (openWelcomeBtn) openWelcomeBtn.onclick = () => this.openWelcomeModal();
      const openLbBtn = this.screenRoot.querySelector('#btn-open-lb');
      if (openLbBtn) openLbBtn.onclick = () => this.openLeaderboardModal();

      const contBtn = this.screenRoot.querySelector('#btn-continue-run');
      if (contBtn) contBtn.onclick = () => AD.Game.continueSavedRun();
      this.screenRoot.querySelectorAll('.ship-card').forEach(el => {
        el.onclick = () => {
          this.selectedShipId = el.dataset.ship;
          AD.Audio.play('click');
          this.renderTitle();
        };
      });
      this.screenRoot.querySelectorAll('[data-preview-deck]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const sid = btn.dataset.previewDeck;
          const sh = AD.Data.SHIPS.find(x => x.id === sid);
          if (!sh) return;
          this.compendiumTab = 'cards';
          this.compendiumClassFilter = sid;
          this.compendiumFilter = 'all';
          this.openCompendiumModal();
        };
      });
      this.screenRoot.querySelectorAll('[data-diff]').forEach(btn => {
        btn.onclick = () => {
          this.selectedDifficulty = parseInt(btn.dataset.diff, 10) || 0;
          AD.Audio.play('click');
          this.renderTitle();
        };
      });
      this.screenRoot.querySelector('#btn-launch').onclick = () => {
        if (AD.Account && AD.Account.needsOnboarding()) {
          AD.Account.registerAccount({ isGuest: true, avatarShip: this.selectedShipId });
          AD.Game.stats = AD.Game._loadStats();
        }
        if (saved) {
          this.openNewGameConfirmModal(saved);
        } else {
          AD.Game.startNewRun(this.selectedShipId, this.selectedDifficulty);
        }
      };
      this.screenRoot.querySelector('#btn-title-compendium').onclick = () => this.openCompendiumModal();
      this.screenRoot.querySelector('#btn-title-guide').onclick = () => this.openGuideModal();
      this.screenRoot.querySelector('#btn-title-share').onclick = () => this.shareGame();
      this.screenRoot.querySelector('#btn-title-bgm').onclick = () => {
        AD.Audio.toggleBgm();
        this.renderTitle();
        this.showToast(AD.Audio.bgmMuted ? '🎵 已关闭背景音乐' : `🎵 正在播放：${AD.Audio.getCurrentTrackLabel()}`, 2200);
      };
      this.screenRoot.querySelector('#btn-title-mute').onclick = () => { AD.Audio.toggleSfx(); this.renderTitle(); };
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
      const sk = c.ship.activeSkill || { name: '超频', icon: '⚡', color: '#38bdf8', killCost: 10, desc: '' };
      const ult = AD.Game.getUltCharge();
      const ultPct = Math.round((ult.current / ult.max) * 100);
      const skReady = AD.Game.canUseActiveSkill();
      const skTip = `<div class="tooltip-title" style="color:${sk.color}">${sk.icon} 旗舰终极技 · ${sk.name}</div><div>${sk.desc}</div><div class="tooltip-kw" style="font-size:11.5px">${ult.ready ? '<span style="color:#4ade80">✦ 能量已满！点击或按 [Q] 免费释放</span>' : `击杀充能：<b>${ult.current} / ${ult.max}</b>（每击杀 ${ult.max} 艘敌舰攒满释放，跨战斗保留）`}</div>`;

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
              <div style="display:flex; align-items:center; gap:5px;">
                <div class="mobile-energy-pill ${c.player.energy <= 0 ? 'empty' : ''}">⚡ ${c.player.energy}/${c.player.maxEnergy}</div>
                <button class="mobile-skill-btn ${skReady ? 'ready' : 'charging'}" id="m-btn-skill" style="--sk-col:${sk.color}">
                  <span class="mobile-skill-fill" style="width:${ultPct}%"></span>
                  <span class="mobile-skill-label">${sk.icon} ${ult.ready ? `${sk.name.slice(0, 2)}!` : `${ult.current}/${ult.max}`}</span>
                </button>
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
              <button class="ship-skill-btn ${skReady ? 'ready' : 'charging'}" id="btn-ship-skill" style="--sk-col:${sk.color}" data-tip="${skTip.replace(/"/g, '&quot;')}">
                <span>${sk.icon} ${sk.name}</span>
                <div class="ult-charge-track"><div class="ult-charge-fill" style="width:${ultPct}%"></div></div>
                <span style="font-size:10px; color:${ult.ready ? '#fde047' : '#94a3b8'}">${ult.ready ? '✦ 满能释放 [Q]' : `击杀充能 ${ult.current}/${ult.max}`}</span>
              </button>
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
      const hbW = Math.round(140 * msc);
      const hbH = Math.round(126 * msc);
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
        const hb = el.querySelector('.enemy-hitbox');
        if (hb && window.innerWidth > 760) {
          hb.style.width = hbW + 'px';
          hb.style.height = hbH + 'px';
        }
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

      const triggerUltClick = () => {
        if (!AD.Game.canUseActiveSkill()) {
          const u = AD.Game.getUltCharge();
          const skDef = c.ship && c.ship.activeSkill;
          AD.Audio.play('error');
          this.showToast(`⚡ 【${skDef ? skDef.name : '旗舰大招'}】充能 ${u.current}/${u.max}（每击杀 ${u.max} 艘敌舰攒满释放，跨场保留）`, 2400);
          return;
        }
        this._clearSelection();
        AD.Game.useActiveShipSkill();
      };
      const skBtn = this.screenRoot.querySelector('#btn-ship-skill');
      if (skBtn) skBtn.onclick = triggerUltClick;
      const mSkBtn = this.screenRoot.querySelector('#m-btn-skill');
      if (mSkBtn) mSkBtn.onclick = triggerUltClick;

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

    // === REWARD SCREEN (WITH ACCIDENTAL-SKIP GUARD & RELIC SHOWCASE) ===
    renderReward() {
      const rw = AD.Game.reward;
      if (!rw) return;

      const hasPotSlot = AD.Game.run.potions.some(p => !p);
      let potionLootHtml = '';
      if (rw.potion) {
        if (rw.potionTaken) {
          potionLootHtml = `<div class="loot-pill" style="border-color:#34d399; color:#34d399">✔ 已收入合剂【${rw.potion.name}】</div>`;
        } else {
          potionLootHtml = `<div class="loot-pill claimable" id="btn-claim-pot" style="border-color:${rw.potion.color}; color:${rw.potion.color}">
            <span style="width:22px;height:22px;display:inline-flex">${AD.Art.potionSvg(rw.potion.icon)}</span>
            <span><b>点击拾取合剂【${rw.potion.name}】</b>— ${rw.potion.desc}${hasPotSlot ? '' : '（槽位已满）'}</span>
          </div>`;
        }
      }

      const relicBannerHtml = rw.relic ? `
        <div class="reward-relic-banner" id="btn-inspect-rw-relic" style="--rel-col:${rw.relic.color}" title="点击展开大图查看遗物">
          <div class="reward-relic-icon" style="color:${rw.relic.color}">${AD.Art.relicSvg(rw.relic.icon)}</div>
          <div class="reward-relic-info">
            <div class="reward-relic-tag">◈ 新获得星际遗物 · 已自动装备（点击重看详情）</div>
            <div class="reward-relic-name" style="color:${rw.relic.color}">${rw.relic.name}</div>
            <div class="reward-relic-desc">${rw.relic.desc}</div>
          </div>
        </div>
      ` : '';

      let cardsSectionHtml = '';
      if (!rw.cardTaken) {
        const cardsHtml = rw.cards.map((c, i) => `
          <div class="reward-card-slot" data-pick="${i}">
            ${this.renderCardHTML(c)}
            <button class="btn-secondary" style="padding:6px 18px; font-size:12px;">收入卡组</button>
          </div>
        `).join('');
        cardsSectionHtml = `
          <div style="font-size:14px; color:#cbd5e1;">从以下 3 张战术卡牌中选择 1 张加入你的卡组：</div>
          <div class="reward-cards-row">${cardsHtml}</div>
          <button class="btn-secondary" id="btn-skip-reward">跳过选牌（改领 +15 星币）</button>
        `;
      } else if (rw.pickedCard) {
        const pDef = AD.Data.getCardDef(rw.pickedCard);
        cardsSectionHtml = `
          <div class="reward-done-chip" id="btn-inspect-picked-card" title="点击查看卡牌详情">
            <span style="color:#4ade80; font-weight:900;">✔ 已将【${pDef.displayName}】收入卡组</span>
            <span style="font-size:11.5px; color:#7dd3fc;">点击再看卡面 ↗</span>
          </div>
        `;
      } else {
        cardsSectionHtml = `
          <div class="reward-done-chip">
            <span style="color:#facc15; font-weight:900;">✔ 已跳过选牌，改领 +15 星币</span>
          </div>
        `;
      }

      const missing = AD.Game.getUnclaimedRewardItems();
      const allClaimed = missing.length === 0;

      this.screenRoot.innerHTML = `
        <div class="center-panel-wrap">
          <div class="glass-panel">
            <div class="panel-kicker">${rw.isElite ? 'ELITE VICTORY · 精英击破' : 'SECTOR CLEARED · 战斗胜利'}</div>
            <h2 class="panel-title">战利品回收舱</h2>
            <div class="loot-pills">
              <div class="loot-pill" style="color:#facc15">✦ 获得 +${rw.credits} 星币</div>
              ${potionLootHtml}
              ${rw.healMsg ? `<div class="loot-pill" style="border-color:#34d399; color:#34d399">✚ ${rw.healMsg}</div>` : ''}
            </div>
            ${relicBannerHtml}
            ${cardsSectionHtml}
            <div class="reward-footer-bar">
              <button class="${allClaimed ? 'btn-continue' : 'btn-secondary'}" id="btn-leave-reward" style="padding:11px 28px; font-size:14.5px;">
                ${allClaimed ? '✦ 战利品已收齐 · 返回星图继续航行 →' : `返回星图继续航行（还有 ${missing.length} 项未领）→`}
              </button>
            </div>
          </div>
        </div>
      `;

      this._attachCardKeywordHover(this.screenRoot);
      const potBtn = this.screenRoot.querySelector('#btn-claim-pot');
      if (potBtn) potBtn.onclick = () => AD.Game.claimRewardPotion();
      const relicInspect = this.screenRoot.querySelector('#btn-inspect-rw-relic');
      if (relicInspect && rw.relic) {
        relicInspect.onclick = () => this.openLootShowcase([{ kind: 'relic', relic: rw.relic, badge: '本关战利品遗物' }]);
      }
      const pickedInspect = this.screenRoot.querySelector('#btn-inspect-picked-card');
      if (pickedInspect && rw.pickedCard) {
        pickedInspect.onclick = () => this.openLootShowcase([{ kind: 'card', card: rw.pickedCard, badge: '已收入卡组' }]);
      }
      this.screenRoot.querySelectorAll('.reward-card-slot').forEach(el => {
        el.onclick = () => AD.Game.pickRewardCard(parseInt(el.dataset.pick, 10));
      });
      const skipBtn = this.screenRoot.querySelector('#btn-skip-reward');
      if (skipBtn) skipBtn.onclick = () => AD.Game.skipRewardCard();
      this.screenRoot.querySelector('#btn-leave-reward').onclick = () => {
        const unclaimed = AD.Game.getUnclaimedRewardItems();
        if (unclaimed.length > 0) {
          this.openUnclaimedRewardGuardModal(unclaimed, () => AD.Game.leaveReward());
        } else {
          AD.Game.leaveReward();
        }
      };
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
      if (nextBtn && readyToWarp) nextBtn.onclick = () => {
        const unclaimed = AD.Game.getUnclaimedRewardItems();
        if (unclaimed.length > 0) {
          this.openUnclaimedRewardGuardModal(unclaimed, () => AD.Game.advanceToNextAct(), `进入【${nextInfo.shortName}】`);
        } else {
          AD.Game.advanceToNextAct();
        }
      };
    }

    // === REST STATION (3 CHOICES + SIDE-BY-SIDE UPGRADE) ===
    renderRest() {
      const run = AD.Game.run;
      const diff = AD.Game.getDifficultyDef();
      const healAmt = Math.round(run.maxHp * (diff.restHealPct || 0.30));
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

    // === MYSTERY EVENT (WITH INLINE REVEAL PREVIEW STRIP) ===
    renderEvent() {
      const ev = AD.Game.currentEvent;
      if (!ev) return;

      let actionHtml = '';
      if (ev.resolvedText) {
        const items = ev.revealedItems || [];
        let previewHtml = '';
        if (items.length > 0) {
          const cardsRow = items.map((it, idx) => {
            if (it.kind === 'upgrade') {
              const defAfter = AD.Data.getCardDef(it.afterCard);
              return `<div class="event-reveal-chip" data-ev-rev="${idx}" style="border-color:#4ade80;">
                <span style="color:#4ade80; font-weight:900;">⚡ 强化：${defAfter.displayName}</span>
                <span class="event-reveal-sub">${defAfter.desc(defAfter, null, null).replace(/<[^>]+>/g, '')}</span>
                <span class="event-reveal-link">点击对比动画 ↗</span>
              </div>`;
            }
            if (it.kind === 'card') {
              const def = AD.Data.getCardDef(it.card);
              return `<div class="event-reveal-chip" data-ev-rev="${idx}" style="border-color:#38bdf8;">
                <span style="color:#7dd3fc; font-weight:900;">🃏 获得卡牌：${def.displayName}</span>
                <span class="event-reveal-sub">${def.desc(def, null, null).replace(/<[^>]+>/g, '')}</span>
                <span class="event-reveal-link">点击看大图 ↗</span>
              </div>`;
            }
            if (it.kind === 'remove') {
              const def = AD.Data.getCardDef(it.card);
              return `<div class="event-reveal-chip" data-ev-rev="${idx}" style="border-color:#c084fc;">
                <span style="color:#d8b4fe; font-weight:900;">✕ 移除卡牌：${def.displayName}</span>
                <span class="event-reveal-link">点击查看 ↗</span>
              </div>`;
            }
            if (it.kind === 'relic') {
              return `<div class="event-reveal-chip" data-ev-rev="${idx}" style="border-color:${it.relic.color};">
                <span style="color:${it.relic.color}; font-weight:900;">◈ 获得遗物：${it.relic.name}</span>
                <span class="event-reveal-sub">${it.relic.desc}</span>
                <span class="event-reveal-link">点击看遗物 ↗</span>
              </div>`;
            }
            if (it.kind === 'potion') {
              return `<div class="event-reveal-chip" data-ev-rev="${idx}" style="border-color:${it.potion.color};">
                <span style="color:${it.potion.color}; font-weight:900;">🧪 获得合剂：${it.potion.name}</span>
                <span class="event-reveal-sub">${it.potion.desc}</span>
                <span class="event-reveal-link">点击查看 ↗</span>
              </div>`;
            }
            return '';
          }).join('');
          previewHtml = `<div class="event-reveal-strip">${cardsRow}</div>`;
        }
        actionHtml = `
          <div class="event-story" style="border-color:#34d399; color:#a7f3d0;">${ev.resolvedText}</div>
          ${previewHtml}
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
      this.screenRoot.querySelectorAll('[data-ev-rev]').forEach(el => {
        el.onclick = () => {
          const item = (ev.revealedItems || [])[parseInt(el.dataset.evRev, 10)];
          if (item) this.openLootShowcase([item]);
        };
      });
      const leave = this.screenRoot.querySelector('#btn-event-leave');
      if (leave) leave.onclick = () => AD.Game.leaveEvent();
    }

    // === VICTORY / DEFEAT ===
    renderEnd(victory) {
      const run = AD.Game.run;
      const report = AD.Game.lastRunReport;
      const acc = AD.Account ? AD.Account.getActiveAccount() : null;
      const esc = AD.Account ? AD.Account.escapeHtml : (s => String(s || ''));
      const relicsHtml = run.relics.map(rid => {
        const r = AD.Data.RELICS[rid];
        return `<div class="relic-chip" style="color:${r.color}" title="${r.name}：${r.desc}">${AD.Art.relicSvg(r.icon)}</div>`;
      }).join('');

      let reportHtml = '';
      if (report && acc) {
        const achPills = (report.newlyUnlocked || []).map(a =>
          `<span class="new-ach-pill">${a.icon} 新解锁勋章：${esc(a.name)}</span>`
        ).join('');
        reportHtml = `
          <div class="run-report-card">
            <div class="run-report-top">
              <div style="display:flex; align-items:center; gap:9px;">
                ${AD.Account.crestSvg(acc.uid, 34)}
                <div>
                  <div style="font-size:13.5px; font-weight:900; color:#f8fafc;">${esc(acc.username)} <span style="font-family:monospace; color:#7dd3fc; font-size:11.5px;">#${esc(acc.code)}</span></div>
                  <div style="font-size:12px; color:#94a3b8;">
                    军衔经验 <strong style="color:#38bdf8">+${report.xpEarned} XP</strong>
                    ${report.rankedUp ? ` · <strong style="color:#facc15">🎉 晋升 ${esc(report.newRank.title)}!</strong>` : ` · ${esc(report.newRank.title)}`}
                  </div>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:11px; color:#94a3b8;">本局综合评分（已入榜）</div>
                <div style="font-size:20px; font-weight:900; color:#facc15;">🏆 ${report.entry.score}</div>
              </div>
            </div>
            ${achPills ? `<div class="new-ach-strip">${achPills}</div>` : ''}
          </div>
        `;
      }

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
            ${reportHtml}
            <div class="summary-grid">
              <div class="summary-cell"><strong>${actInfo.shortName}</strong><span>最高抵达星域</span></div>
              <div class="summary-cell"><strong>${run.turns || 1} 回合</strong><span>累计作战回合</span></div>
              <div class="summary-cell"><strong>${run.maxCombo} 连</strong><span>最高单回合连击</span></div>
              <div class="summary-cell"><strong>${run.kills} 舰</strong><span>击毁敌舰总数</span></div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">${relicsHtml}</div>
            <div style="display:flex; gap:10px; margin-top:6px; flex-wrap:wrap; justify-content:center;">
              <button class="btn-primary" id="btn-retry">✦ 再来一局（${run.ship.code}）</button>
              ${report ? `<button class="btn-continue" id="btn-copy-pk" style="padding:10px 18px; font-size:13.5px;">⚔ 复制战绩发群PK</button>` : ''}
              <button class="btn-secondary" id="btn-end-lb" style="border-color:rgba(250,204,21,0.5); color:#fde047;">🏆 荣耀排行榜</button>
              <button class="btn-secondary" id="btn-back-title">返回舰队整备页</button>
            </div>
          </div>
        </div>
      `;

      this.screenRoot.querySelector('#btn-retry').onclick = () => AD.Game.startNewRun(run.ship.id, run.difficulty || 0);
      const pkBtn = this.screenRoot.querySelector('#btn-copy-pk');
      if (pkBtn && report) {
        pkBtn.onclick = async () => {
          const ok = await this._copyText(report.challengeText);
          this.showToast(ok ? '⚔ 战绩挑战码已复制！快发到微信群让好友导入PK吧！' : '复制失败，请进排行榜页面手动复制');
        };
      }
      this.screenRoot.querySelector('#btn-end-lb').onclick = () => this.openLeaderboardModal();
      this.screenRoot.querySelector('#btn-back-title').onclick = () => AD.Game.returnToTitle();
    }

    // === MODALS (MOBILE MENU / ACCOUNT / LEADERBOARD / DECK / UPGRADE / COMPENDIUM / GUIDE) ===
    openMobileMenuModal() {
      this.modalState = { type: 'mobile_menu' };
      const acc = AD.Account ? AD.Account.getActiveAccount() : null;
      const esc = AD.Account ? AD.Account.escapeHtml : (s => String(s || ''));
      const rankInfo = acc ? AD.Account.getRankInfo(acc.xp || 0) : null;
      const accHeader = acc ? `
        <div style="display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:12px; background:rgba(12,26,56,0.9); border:1px solid rgba(56,189,248,0.4);">
          ${AD.Account.crestSvg(acc.uid, 38)}
          <div style="min-width:0; flex:1;">
            <div style="font-size:14px; font-weight:900; color:#f8fafc;">${esc(acc.username)}</div>
            <div style="font-size:11px; color:#7dd3fc; font-family:monospace;">#${esc(acc.code)} · <span style="color:${rankInfo.current.color}">${esc(rankInfo.current.title)}</span></div>
          </div>
        </div>
      ` : '';
      const bodyHtml = `
        <div style="display:flex; flex-direction:column; gap:10px; width:100%; max-width:320px;">
          ${accHeader}
          <div style="text-align:center; font-size:12px; color:#34d399; padding:5px 10px; border-radius:10px; background:rgba(52,211,153,0.1); border:1px solid rgba(52,211,153,0.3);">
            💾 你的航行进度已实时自动保存（独立账号隔离）
          </div>
          ${AD.Game.screen === 'combat' && AD.Game.combatStartSnapshot ? `<button class="btn-secondary" id="mm-restart-combat" style="border-color:rgba(56,189,248,0.68); color:#7dd3fc; background:rgba(14,38,74,0.85);">↺ 重开本关（第 1 回合 · 牌序不变）</button>` : ''}
          <button class="btn-secondary" id="mm-account">🪪 指挥官档案 / 换号 / 同步</button>
          <button class="btn-secondary" id="mm-lb" style="border-color:rgba(250,204,21,0.5); color:#fde047;">🏆 好友 / 荣耀排行榜</button>
          <button class="btn-secondary" id="mm-comp">📚 星渊全图鉴</button>
          <button class="btn-secondary" id="mm-guide">？ 玩法与机制指南</button>
          <div class="audio-panel">
            <div class="audio-track-pill">♪ ${AD.Audio.bgmMuted ? '背景音乐已暂停' : AD.Audio.getCurrentTrackLabel()}</div>
            <div class="audio-row">
              <button class="audio-toggle-btn ${AD.Audio.bgmMuted ? 'off' : ''}" id="mm-bgm">${AD.Audio.bgmMuted ? '🎵 音乐:关' : '🎵 音乐:开'}</button>
              <input class="audio-slider" id="mm-bgm-vol" type="range" min="0" max="100" value="${AD.Audio.bgmMuted ? 0 : Math.round(AD.Audio.bgmVolume * 100)}" />
            </div>
            <div class="audio-row">
              <button class="audio-toggle-btn ${AD.Audio.sfxMuted ? 'off' : ''}" id="mm-mute">${AD.Audio.sfxMuted ? '🔇 音效:关' : '🔊 音效:开'}</button>
              <input class="audio-slider" id="mm-sfx-vol" type="range" min="0" max="100" value="${AD.Audio.sfxMuted ? 0 : Math.round(AD.Audio.sfxVolume * 100)}" />
            </div>
          </div>
          <button class="btn-secondary" id="mm-share">📤 分享游戏给朋友</button>
          <button class="btn-primary" id="mm-home" style="padding:11px 18px;">⌂ 保存并返回主菜单</button>
        </div>
      `;
      this._showModal('战术菜单', bodyHtml);
      const mmRestart = this.modalRoot.querySelector('#mm-restart-combat');
      if (mmRestart) mmRestart.onclick = () => { this.closeModal(); this.openRestartCombatConfirmModal(); };
      this.modalRoot.querySelector('#mm-account').onclick = () => { this.closeModal(); this.openAccountModal('profile'); };
      this.modalRoot.querySelector('#mm-lb').onclick = () => { this.closeModal(); this.openLeaderboardModal(); };
      this.modalRoot.querySelector('#mm-comp').onclick = () => { this.closeModal(); this.openCompendiumModal(); };
      this.modalRoot.querySelector('#mm-guide').onclick = () => { this.closeModal(); this.openGuideModal(); };
      this.modalRoot.querySelector('#mm-bgm').onclick = () => { AD.Audio.toggleBgm(); this.renderTopHud(); this.openMobileMenuModal(); };
      this.modalRoot.querySelector('#mm-mute').onclick = () => { AD.Audio.toggleSfx(); this.renderTopHud(); this.openMobileMenuModal(); };
      this.modalRoot.querySelector('#mm-bgm-vol').oninput = (e) => {
        AD.Audio.setBgmVolume(parseInt(e.target.value, 10) / 100);
        const btn = this.modalRoot.querySelector('#mm-bgm');
        const pill = this.modalRoot.querySelector('.audio-track-pill');
        if (btn) {
          btn.textContent = AD.Audio.bgmMuted ? '🎵 音乐:关' : '🎵 音乐:开';
          btn.classList.toggle('off', AD.Audio.bgmMuted);
        }
        if (pill) pill.textContent = '♪ ' + (AD.Audio.bgmMuted ? '背景音乐已暂停' : AD.Audio.getCurrentTrackLabel());
        this.renderTopHud();
      };
      this.modalRoot.querySelector('#mm-sfx-vol').oninput = (e) => {
        AD.Audio.setSfxVolume(parseInt(e.target.value, 10) / 100);
        const btn = this.modalRoot.querySelector('#mm-mute');
        if (btn) {
          btn.textContent = AD.Audio.sfxMuted ? '🔇 音效:关' : '🔊 音效:开';
          btn.classList.toggle('off', AD.Audio.sfxMuted);
        }
        this.renderTopHud();
      };
      this.modalRoot.querySelector('#mm-share').onclick = () => { this.closeModal(); this.shareGame(); };
      this.modalRoot.querySelector('#mm-home').onclick = () => { this.closeModal(); this._clearSelection(); AD.Game.returnToTitle(); };
    }

    openRestartCombatConfirmModal() {
      if (!AD.Game.canRestartCurrentCombat()) {
        this.showToast('当前回合正在演算动画，请稍候片刻再重开', 1800);
        return;
      }
      this.modalState = { type: 'confirm_restart' };
      const bodyHtml = `
        <div style="display:flex; flex-direction:column; align-items:center; gap:14px; text-align:center; max-width:390px;">
          <div style="font-size:14.5px; line-height:1.7; color:#e2e8f0;">
            确认触发 <strong style="color:#38bdf8">↺ 时空回溯 · 重开本关</strong> 吗？<br>
            <span style="font-size:12.5px; color:#94a3b8;">
              · 生命值、战术合剂与大招充能将精准回滚至进关前<br>
              · 敌舰阵容、初始手牌与抽牌堆顺序<strong>保持完全不变</strong>
            </span>
          </div>
          <div style="display:flex; gap:12px; flex-wrap:wrap; justify-content:center;">
            <button class="btn-secondary" id="btn-rc-cancel" style="padding:10px 20px;">继续当前战局</button>
            <button class="btn-primary" id="btn-rc-ok" style="padding:10px 22px;">↺ 确认重开本关</button>
          </div>
        </div>
      `;
      this._showModal('↺ 重开本场战斗', bodyHtml);
      this.modalRoot.querySelector('#btn-rc-cancel').onclick = () => this.closeModal();
      this.modalRoot.querySelector('#btn-rc-ok').onclick = () => {
        this.closeModal();
        this._clearSelection();
        AD.Game.restartCurrentCombat();
      };
    }

    openUnclaimedRewardGuardModal(missingList, onProceed, actionLabel = '离开此界面') {
      this.modalState = { type: 'confirm_unclaimed' };
      const itemsHtml = missingList.map(m => `<li style="margin:4px 0; color:#fde047; font-weight:800;">${m}</li>`).join('');
      const bodyHtml = `
        <div style="display:flex; flex-direction:column; align-items:center; gap:14px; text-align:center; max-width:410px;">
          <div style="font-size:15px; font-weight:900; color:#fb7185;">⚠ 还有战利品尚未领取！</div>
          <div style="font-size:13.5px; line-height:1.6; color:#e2e8f0;">
            一旦${actionLabel}将<strong>无法返回</strong>本奖励页，你当前尚未领取：
          </div>
          <ul style="list-style:none; padding:10px 14px; margin:0; width:100%; text-align:left; border-radius:12px; background:rgba(15,23,42,0.88); border:1px solid rgba(250,204,21,0.42); font-size:13px;">
            ${itemsHtml}
          </ul>
          <div style="display:flex; gap:12px; flex-wrap:wrap; justify-content:center; width:100%;">
            <button class="btn-continue" id="btn-ug-back" style="padding:10px 22px; flex:1; min-width:140px;">↩ 返回继续领取</button>
            <button class="btn-secondary" id="btn-ug-leave" style="padding:10px 16px; border-color:rgba(244,63,94,0.5); color:#fda4af;">确认放弃并离开</button>
          </div>
        </div>
      `;
      this._showModal('确认离开奖励页', bodyHtml);
      this.modalRoot.querySelector('#btn-ug-back').onclick = () => this.closeModal();
      this.modalRoot.querySelector('#btn-ug-leave').onclick = () => {
        this.closeModal();
        if (onProceed) onProceed();
      };
    }

    // === CINEMATIC LOOT / CARD UPGRADE / RELIC SHOWCASE OVERLAY ===
    openLootShowcase(items) {
      if (!this.showcaseRoot || !items || !items.length) return;
      this._showcaseOpenAt = Date.now();
      this._showcaseActive = true;

      const rarityText = { starter: '初始', common: '普通', uncommon: '罕见', rare: '稀有', boss: '传奇 Boss 遗物' };
      const headline = items.length === 1
        ? (items[0].badge || '✦ 战利品揭晓')
        : (items.every(x => x.kind === 'upgrade') ? `⚡ 随机超频强化（共 ${items.length} 张卡牌）` : `✦ 收获揭晓（共 ${items.length} 项）`);

      const entriesHtml = items.map((it, idx) => {
        const delay = (idx * 0.12).toFixed(2);
        if (it.kind === 'upgrade') {
          const defAfter = AD.Data.getCardDef(it.afterCard);
          return `
            <div class="showcase-entry showcase-upgrade-entry" style="animation-delay:${delay}s;">
              <div class="showcase-entry-tag" style="color:#4ade80;">⚡ ${it.badge || '卡牌超频强化'} · ${defAfter.displayName}</div>
              <div class="showcase-upgrade-pair">
                <div class="showcase-card-col before">
                  <div class="showcase-col-label">强化前</div>
                  ${this.renderCardHTML(it.beforeCard)}
                </div>
                <div class="showcase-arrow">
                  <div class="showcase-arrow-bolt">⚡</div>
                  <div class="showcase-arrow-glyph">➜</div>
                  <div class="showcase-arrow-text">超频升级</div>
                </div>
                <div class="showcase-card-col after">
                  <div class="showcase-col-label" style="color:#4ade80;">强化后 +</div>
                  ${this.renderCardHTML(it.afterCard)}
                </div>
              </div>
            </div>
          `;
        }
        if (it.kind === 'card' || it.kind === 'remove') {
          const isRem = it.kind === 'remove';
          const def = AD.Data.getCardDef(it.card);
          return `
            <div class="showcase-entry ${isRem ? 'showcase-remove-entry' : ''}" style="animation-delay:${delay}s;">
              <div class="showcase-entry-tag" style="color:${isRem ? '#d8b4fe' : '#7dd3fc'};">${isRem ? '✕' : '✦'} ${it.badge || (isRem ? '已移除卡牌' : '获得卡牌')} · ${def.displayName}</div>
              <div class="showcase-single-card">${this.renderCardHTML(it.card)}</div>
            </div>
          `;
        }
        if (it.kind === 'relic' && it.relic) {
          const r = it.relic;
          return `
            <div class="showcase-entry" style="animation-delay:${delay}s;">
              <div class="showcase-entry-tag" style="color:${r.color};">◈ ${it.badge || '获得星际遗物'}</div>
              <div class="showcase-relic-card" style="--rel-col:${r.color};">
                <div class="showcase-relic-halo">
                  <div class="showcase-relic-ring"></div>
                  <div class="showcase-relic-svg" style="color:${r.color};">${AD.Art.relicSvg(r.icon)}</div>
                </div>
                <div class="showcase-relic-rarity" style="color:${r.color};">${rarityText[r.rarity] || '星际遗物'}</div>
                <div class="showcase-relic-title" style="color:${r.color};">${r.name}</div>
                <div class="showcase-relic-desc">${r.desc}</div>
              </div>
            </div>
          `;
        }
        if (it.kind === 'potion' && it.potion) {
          const p = it.potion;
          return `
            <div class="showcase-entry" style="animation-delay:${delay}s;">
              <div class="showcase-entry-tag" style="color:${p.color};">🧪 ${it.badge || '获得战术合剂'}</div>
              <div class="showcase-relic-card" style="--rel-col:${p.color};">
                <div class="showcase-relic-halo">
                  <div class="showcase-relic-ring"></div>
                  <div class="showcase-relic-svg" style="color:${p.color};">${AD.Art.potionSvg(p.icon)}</div>
                </div>
                <div class="showcase-relic-rarity" style="color:${p.color};">战术合剂 · 已装填顶部挂槽</div>
                <div class="showcase-relic-title" style="color:${p.color};">${p.name}</div>
                <div class="showcase-relic-desc">${p.desc}</div>
              </div>
            </div>
          `;
        }
        return '';
      }).join('');

      this.showcaseRoot.innerHTML = `
        <div class="showcase-stage">
          <div class="showcase-kicker">TACTICAL ACQUISITION</div>
          <div class="showcase-title">${headline}</div>
          <div class="showcase-grid">${entriesHtml}</div>
          <button class="btn-primary showcase-confirm-btn" id="btn-showcase-ok">✦ 知道了 · 收下</button>
          <div class="showcase-hint">点击按钮、按 Enter / Esc 或点击空白处关闭</div>
        </div>
      `;
      this.showcaseRoot.classList.remove('hidden');
      this._attachCardKeywordHover(this.showcaseRoot);

      const closeSafe = () => {
        if (Date.now() - this._showcaseOpenAt < 320) return;
        this.closeLootShowcase();
      };
      this.showcaseRoot.querySelector('#btn-showcase-ok').onclick = closeSafe;
      this.showcaseRoot.onclick = (e) => {
        if (e.target === this.showcaseRoot) closeSafe();
      };
    }

    closeLootShowcase() {
      if (!this.showcaseRoot) return;
      this._showcaseActive = false;
      this.hideTooltip();
      this.showcaseRoot.classList.add('hidden');
      this.showcaseRoot.innerHTML = '';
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
      this.modalRoot.querySelector('#btn-cf-new').onclick = () => { this.closeModal(); AD.Game.startNewRun(this.selectedShipId, this.selectedDifficulty); };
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
      const cardsAll = Object.values(AD.Data.CARDS).filter(c => c.classId !== 'legacy');
      const relicsAll = Object.values(AD.Data.RELICS);
      const potsAll = Object.values(AD.Data.POTIONS);
      const enemiesAll = Object.values(AD.Data.ENEMIES);

      const classPills = Object.values(AD.Data.CLASS_META).map(cm =>
        `<button class="tab-btn ${this.compendiumClassFilter === cm.id ? 'active' : ''}" data-ccls="${cm.id}" style="color:${cm.color}">${cm.short}</button>`
      ).join('');

      const tabsHtml = `
        <div class="modal-tabs">
          <button class="tab-btn ${tab === 'cards' ? 'active' : ''}" data-ctab="cards">🃏 卡牌 (${cardsAll.length})</button>
          <button class="tab-btn ${tab === 'relics' ? 'active' : ''}" data-ctab="relics">◈ 遗物 (${relicsAll.length})</button>
          <button class="tab-btn ${tab === 'potions' ? 'active' : ''}" data-ctab="potions">🧪 合剂 (${potsAll.length})</button>
          <button class="tab-btn ${tab === 'enemies' ? 'active' : ''}" data-ctab="enemies">🚀 3D 敌舰 (${enemiesAll.length})</button>
          ${tab === 'cards' ? `
            <span style="width:1px; height:18px; background:rgba(148,163,184,0.3); margin:0 4px;"></span>
            <button class="tab-btn ${this.compendiumClassFilter === 'all' ? 'active' : ''}" data-ccls="all">全职业</button>
            ${classPills}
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
        const list = cardsAll.filter(c =>
          (this.compendiumClassFilter === 'all' || c.classId === this.compendiumClassFilter) &&
          (this.compendiumFilter === 'all' || c.type === this.compendiumFilter)
        );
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
      this.modalRoot.querySelectorAll('[data-ccls]').forEach(btn => {
        btn.onclick = () => { this.compendiumClassFilter = btn.dataset.ccls; this._renderCompendium(); };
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

    // === FIRST-LAUNCH WELCOME / UNIQUE COMMANDER REGISTRATION MODAL ===
    openWelcomeModal(draft = null) {
      this.modalState = { type: 'welcome' };
      const esc = AD.Account.escapeHtml;
      if (!this._previewIdentity) this._previewIdentity = AD.Account.generateIdentityPreview();
      const state = Object.assign({
        username: '',
        password: '',
        avatarShip: this.selectedShipId || 'aegis',
        error: ''
      }, draft || {});
      const legacyNotice = AD.Account.hasLegacyData()
        ? `<div class="acct-notice">💾 检测到你之前已有航行存档与生涯战绩，领取专属指挥官账号后将 <b>100% 自动继承</b>！</div>`
        : '';

      const shipBtns = AD.Data.SHIPS.map(s => `
        <button type="button" class="ship-pick-btn ${state.avatarShip === s.id ? 'active' : ''}" data-pick-ship="${s.id}">
          ${AD.Art.ship3DHtml(s.id, s.name)}
          <span style="color:${s.color}">${s.code}</span>
        </button>
      `).join('');

      const bodyHtml = `
        <div class="acct-panel" style="max-width:460px;">
          <div style="text-align:center; font-size:13px; color:#cbd5e1; line-height:1.6;">
            每位指挥官都将生成 <b>独一无二的星际几何徽章</b> 与 <b>专属编号</b>，<br>
            享独立自动存档、军衔勋章、换机同步口令与微信好友排行榜 PK！
          </div>
          ${legacyNotice}
          <div class="crest-preview-box">
            ${AD.Account.crestSvg(this._previewIdentity.uid, 60)}
            <div style="flex:1; min-width:0;">
              <div style="font-size:11px; color:#94a3b8; font-weight:700;">专属星际族徽 · 全宇宙唯一编号</div>
              <div style="font-family:monospace; font-size:17px; font-weight:900; color:#7dd3fc; margin-top:2px;">#${esc(this._previewIdentity.code)}</div>
            </div>
            <button type="button" class="btn-secondary" id="btn-reroll-crest" style="padding:7px 11px; font-size:12px;">🎲 换星徽</button>
          </div>

          <div class="acct-field">
            <label>指挥官昵称（2～14字，将展示在排行榜与好友战报中）</label>
            <div class="acct-input-row">
              <input class="acct-input" id="wel-name" type="text" maxlength="14" placeholder="输入独特代号，例如：星尘零号" value="${esc(state.username)}" />
              <button type="button" class="btn-secondary" id="btn-rand-name" style="padding:9px 11px; font-size:12px; white-space:nowrap;">🎲 随机</button>
            </div>
          </div>

          <div class="acct-field">
            <label>登录密码（选填 · 4位以上，用于本机多账号切换防误登）</label>
            <input class="acct-input" id="wel-pass" type="password" maxlength="24" placeholder="留空则免密一键切换" value="${esc(state.password)}" />
          </div>

          <div class="acct-field">
            <label>选择默认旗舰形象</label>
            <div class="ship-picker-row">${shipBtns}</div>
          </div>

          ${state.error ? `<div class="acct-error">⚠ ${esc(state.error)}</div>` : ''}

          <button type="button" class="btn-continue" id="btn-wel-submit" style="width:100%; padding:12px 18px;">✦ 领取专属指挥官账号并启航</button>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding-top:4px;">
            <button type="button" class="hud-btn" id="btn-wel-import">📲 已有同步口令？直接导入</button>
            <button type="button" class="hud-btn" id="btn-wel-guest" style="color:#94a3b8;">先以游客快速试玩</button>
          </div>
        </div>
      `;

      this._showModal('✦ 注册专属指挥官账号', bodyHtml);
      const nameInput = this.modalRoot.querySelector('#wel-name');
      const passInput = this.modalRoot.querySelector('#wel-pass');

      this.modalRoot.querySelector('#btn-reroll-crest').onclick = () => {
        AD.Audio.play('click');
        this._previewIdentity = AD.Account.generateIdentityPreview();
        this.openWelcomeModal({ username: nameInput.value, password: passInput.value, avatarShip: state.avatarShip });
      };
      this.modalRoot.querySelector('#btn-rand-name').onclick = () => {
        AD.Audio.play('click');
        nameInput.value = AD.Account.randomCallsign();
      };
      this.modalRoot.querySelectorAll('[data-pick-ship]').forEach(btn => {
        btn.onclick = () => {
          AD.Audio.play('click');
          this.openWelcomeModal({ username: nameInput.value, password: passInput.value, avatarShip: btn.dataset.pickShip });
        };
      });
      this.modalRoot.querySelector('#btn-wel-submit').onclick = () => {
        const res = AD.Account.registerAccount({
          username: nameInput.value,
          password: passInput.value,
          avatarShip: state.avatarShip,
          presetUid: this._previewIdentity.uid,
          isGuest: false
        });
        if (!res.ok) {
          this.openWelcomeModal({ username: nameInput.value, password: passInput.value, avatarShip: state.avatarShip, error: res.error });
          return;
        }
        this._previewIdentity = null;
        this.selectedShipId = res.account.avatarShip;
        AD.Audio.play('resonance');
        this.closeModal();
        AD.Game.reloadAccountState();
        this.showToast(res.migratedLegacy
          ? `✦ 欢迎指挥官【${res.account.username}】！已自动继承历史存档与战绩`
          : `✦ 指挥官【${res.account.username}】(#${res.account.code}) 档案已建立！`, 3000);
      };
      this.modalRoot.querySelector('#btn-wel-import').onclick = () => {
        this._onboardDismissed = true;
        this.openAccountModal('sync');
      };
      this.modalRoot.querySelector('#btn-wel-guest').onclick = () => {
        this._onboardDismissed = true;
        const res = AD.Account.registerAccount({ isGuest: true, avatarShip: state.avatarShip });
        this.closeModal();
        AD.Game.reloadAccountState();
        if (res.ok) this.showToast(`已创建游客档案【${res.account.username}】，随时可在主页转正！`, 2600);
      };
    }

    // === COMMANDER ACCOUNT CENTER (PROFILE / SWITCH & CREATE / CROSS-DEVICE SYNC / CLOUD) ===
    openAccountModal(tab = null, opts = {}) {
      if (tab) this.accountTab = tab;
      this.modalState = { type: 'account', tab: this.accountTab };
      const esc = AD.Account.escapeHtml;
      const acc = AD.Account.getActiveAccount();
      const accounts = AD.Account.listAccounts();

      const tabsHtml = `
        <div class="acct-tabs">
          <button type="button" class="acct-tab-btn ${this.accountTab === 'profile' ? 'active' : ''}" data-atab="profile">👤 我的档案</button>
          <button type="button" class="acct-tab-btn ${this.accountTab === 'switch' ? 'active' : ''}" data-atab="switch">🔄 切换/新建 (${accounts.length})</button>
          <button type="button" class="acct-tab-btn ${this.accountTab === 'sync' ? 'active' : ''}" data-atab="sync">📲 换机同步</button>
          <button type="button" class="acct-tab-btn ${this.accountTab === 'cloud' ? 'active' : ''}" data-atab="cloud">☁ 云端配置</button>
        </div>
      `;

      let contentHtml = '';

      if (this.accountTab === 'profile') {
        if (!acc) {
          contentHtml = `
            <div class="acct-form-card" style="text-align:center;">
              <div style="color:#cbd5e1; font-size:14px;">当前尚未登录任何指挥官账号</div>
              <button type="button" class="btn-continue" id="btn-go-welcome">✦ 立即创建专属账号</button>
            </div>
          `;
        } else {
          const rankInfo = AD.Account.getRankInfo(acc.xp || 0);
          const st = acc.stats || {};
          const achCards = AD.Account.ACHIEVEMENTS.map(a => {
            const ok = (acc.achievements || []).includes(a.id);
            return `<div class="ach-card ${ok ? 'unlocked' : ''}" style="--ach-col:${a.color}">
              <div class="ach-title">${a.icon} ${esc(a.name)} ${ok ? '<span style="color:#34d399;font-size:10px">✓</span>' : ''}</div>
              <div class="ach-desc">${esc(a.desc)}</div>
            </div>`;
          }).join('');
          const shipBtns = AD.Data.SHIPS.map(s => `
            <button type="button" class="ship-pick-btn ${(opts.editShip || acc.avatarShip) === s.id ? 'active' : ''}" data-edit-ship="${s.id}">
              ${AD.Art.ship3DHtml(s.id, s.name)}
              <span style="color:${s.color}">${s.code}</span>
            </button>
          `).join('');

          contentHtml = `
            <div class="acct-hero-card">
              ${AD.Account.crestSvg(acc.uid, 66)}
              <div style="flex:1; min-width:180px;">
                <div class="commander-name-line">
                  <span style="font-size:19px; font-weight:900; color:#fff;">${esc(acc.username)}</span>
                  <span class="commander-code-chip" id="btn-prof-copy-id">#${esc(acc.code)}</span>
                </div>
                <div style="display:flex; align-items:center; gap:8px; margin-top:5px; flex-wrap:wrap;">
                  <span class="rank-pill" style="color:${rankInfo.current.color}">${rankInfo.current.icon} Lv.${rankInfo.current.level} ${esc(rankInfo.current.title)}</span>
                  <span style="font-size:12px; color:#94a3b8;">XP ${acc.xp || 0}${rankInfo.next ? ' / ' + rankInfo.next.xp : '（满级）'}</span>
                </div>
                <div class="xp-mini-track" style="width:100%; max-width:240px; height:7px; margin-top:6px;"><div class="xp-mini-fill" style="width:${rankInfo.pct}%"></div></div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:6px;">“${esc(acc.motto || '星辰大海，牌阵为锋')}”</div>
              </div>
              <div class="acct-hero-ship">${AD.Art.ship3DHtml(acc.avatarShip, acc.username)}</div>
            </div>

            ${acc.isGuest ? `<div class="acct-notice" style="border-color:rgba(250,204,21,0.55); color:#fde047; background:rgba(250,204,21,0.1);">⚠ 当前为游客体验档案，在下方修改为你自己的独特昵称并保存即可立即转正！</div>` : ''}

            <div class="summary-grid">
              <div class="summary-cell"><strong>${st.runs || 0}</strong><span>总出航次数</span></div>
              <div class="summary-cell"><strong>${st.wins || 0}</strong><span>终极通关次数</span></div>
              <div class="summary-cell"><strong>${st.bestWinTurns ? st.bestWinTurns + ' 回合' : '—'}</strong><span>最快通关记录</span></div>
              <div class="summary-cell"><strong>${st.bestCombo || 0} 连</strong><span>最高单回合连击</span></div>
            </div>

            <div class="acct-form-card">
              <div class="acct-form-title"><span>🏅 星渊成就勋章墙</span><span style="font-size:12px; color:#38bdf8;">${(acc.achievements || []).length} / ${AD.Account.ACHIEVEMENTS.length}</span></div>
              <div class="ach-grid">${achCards}</div>
            </div>

            <div class="acct-form-card">
              <div class="acct-form-title"><span>✏ 编辑指挥官资料${acc.isGuest ? '（保存即转正）' : ''}</span></div>
              <div class="acct-field">
                <label>指挥官昵称（2～14字）</label>
                <input class="acct-input" id="edit-name" type="text" maxlength="14" value="${esc(opts.editName != null ? opts.editName : acc.username)}" />
              </div>
              <div class="acct-field">
                <label>个性宣言（最多32字）</label>
                <input class="acct-input" id="edit-motto" type="text" maxlength="32" value="${esc(opts.editMotto != null ? opts.editMotto : (acc.motto || ''))}" placeholder="星辰大海，牌阵为锋" />
              </div>
              <div class="acct-field">
                <label>旗舰形象</label>
                <div class="ship-picker-row">${shipBtns}</div>
              </div>
              <div class="acct-field">
                <label>${acc.passHash ? '修改登录密码（留空保持原密码）' : '设置登录密码（选填 · 4位以上）'}</label>
                <input class="acct-input" id="edit-pass" type="password" maxlength="24" placeholder="留空不修改" />
              </div>
              ${opts.error ? `<div class="acct-error">⚠ ${esc(opts.error)}</div>` : ''}
              <button type="button" class="btn-primary" id="btn-save-profile" style="padding:10px 18px;">💾 保存指挥官资料</button>
            </div>
          `;
        }
      } else if (this.accountTab === 'switch') {
        if (!this._previewIdentity) this._previewIdentity = AD.Account.generateIdentityPreview();
        const rowsHtml = accounts.map(a => {
          const isCur = acc && a.uid === acc.uid;
          const rInfo = AD.Account.getRankInfo(a.xp || 0);
          const hasSave = !!AD.Account.loadSavedRunRaw(a.uid);
          const lockIcon = a.passHash ? '🔒' : '';
          const needPwBox = opts.unlockUid === a.uid;
          return `
            <div class="acct-row ${isCur ? 'current' : ''}">
              <div class="acct-row-left">
                ${AD.Account.crestSvg(a.uid, 38)}
                <div style="min-width:0; flex:1;">
                  <div style="font-size:14px; font-weight:900; color:#f8fafc;">
                    ${esc(a.username)} ${lockIcon} ${isCur ? '<span class="lb-tag self">当前登录</span>' : ''}
                  </div>
                  <div style="font-size:11.5px; color:#94a3b8; display:flex; gap:7px; flex-wrap:wrap;">
                    <span style="font-family:monospace; color:#7dd3fc;">#${esc(a.code)}</span>
                    <span style="color:${rInfo.current.color}">${esc(rInfo.current.title)}</span>
                    <span>通关 ${a.stats ? (a.stats.wins || 0) : 0}</span>
                    ${hasSave ? '<span style="color:#34d399;">💾 有未完航行</span>' : ''}
                  </div>
                </div>
              </div>
              <div class="acct-row-actions">
                ${isCur ? '' : `<button type="button" class="btn-secondary" data-switch-uid="${a.uid}" style="padding:6px 12px; font-size:12px;">切换登录</button>`}
                ${accounts.length > 1 && !isCur ? `<button type="button" class="hud-btn" data-del-uid="${a.uid}" title="删除本机此账号" style="color:#fb7185;">🗑</button>` : ''}
              </div>
              ${needPwBox ? `
                <div style="width:100%; display:flex; gap:8px; margin-top:6px;">
                  <input class="acct-input" id="unlock-pass-input" type="password" placeholder="请输入【${esc(a.username)}】的登录密码" style="padding:7px 10px; font-size:13px;" />
                  <button type="button" class="btn-continue" id="btn-unlock-confirm" data-uid="${a.uid}" style="padding:7px 14px; font-size:12.5px; white-space:nowrap;">验证进入</button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

        const newShip = opts.newShip || 'aegis';
        const newShipBtns = AD.Data.SHIPS.map(s => `
          <button type="button" class="ship-pick-btn ${newShip === s.id ? 'active' : ''}" data-new-ship="${s.id}">
            ${AD.Art.ship3DHtml(s.id, s.name)}
            <span style="color:${s.color}">${s.code}</span>
          </button>
        `).join('');

        contentHtml = `
          <div class="acct-form-card">
            <div class="acct-form-title"><span>📋 本机已注册指挥官（每个账号独立存档互不干扰）</span></div>
            <div class="acct-list">${rowsHtml || '<div style="color:#94a3b8;font-size:13px;">暂无账号</div>'}</div>
            ${opts.switchError ? `<div class="acct-error">⚠ ${esc(opts.switchError)}</div>` : ''}
          </div>

          <div class="acct-form-card">
            <div class="acct-form-title"><span>✦ 注册新的独特指挥官账号</span></div>
            <div class="crest-preview-box">
              ${AD.Account.crestSvg(this._previewIdentity.uid, 52)}
              <div style="flex:1;">
                <div style="font-size:11px; color:#94a3b8;">新账号专属星徽与唯一编号</div>
                <div style="font-family:monospace; font-size:16px; font-weight:900; color:#7dd3fc;">#${esc(this._previewIdentity.code)}</div>
              </div>
              <button type="button" class="btn-secondary" id="btn-new-reroll" style="padding:6px 10px; font-size:12px;">🎲 换星徽</button>
            </div>
            <div class="acct-field">
              <label>新指挥官昵称（不可与本机已有账号重名）</label>
              <div class="acct-input-row">
                <input class="acct-input" id="new-acct-name" type="text" maxlength="14" placeholder="输入独特昵称" value="${esc(opts.newName || '')}" />
                <button type="button" class="btn-secondary" id="btn-new-rand" style="padding:9px 11px; font-size:12px; white-space:nowrap;">🎲 随机</button>
              </div>
            </div>
            <div class="acct-field">
              <label>登录密码（选填 · 4位以上）</label>
              <input class="acct-input" id="new-acct-pass" type="password" maxlength="24" placeholder="留空则免密切换" value="${esc(opts.newPass || '')}" />
            </div>
            <div class="acct-field">
              <label>旗舰形象</label>
              <div class="ship-picker-row">${newShipBtns}</div>
            </div>
            ${opts.createError ? `<div class="acct-error">⚠ ${esc(opts.createError)}</div>` : ''}
            <button type="button" class="btn-continue" id="btn-create-acct" style="width:100%; padding:10px 18px;">✦ 创建并切换到新指挥官</button>
          </div>
        `;
      } else if (this.accountTab === 'sync') {
        const syncCode = acc ? AD.Account.exportSyncCode() : '';
        contentHtml = `
          <div class="acct-notice">
            📲 <b>无需注册第三方服务器也能换手机同步！</b><br>
            同步口令采用 SHA-256 防伪校验，完整打包你的 <b>唯一星徽、编号、军衔勋章、历史战绩</b> 以及 <b>当前打到一半的战局存档</b>。
          </div>

          <div class="acct-error" style="line-height:1.55;">
            🔒 <b>防串号安全提醒</b>：同步口令相当于你的<b>个人账号私钥</b>，仅用于发给自己换手机恢复进度，<b>切勿发到微信群里</b>！<br>
            若想发微信群和朋友比拼战绩，请点「🏆 排行榜 → 复制我的最佳战绩发群PK」（仅公开战绩，绝不泄露存档）。
          </div>

          ${acc ? `
          <div class="acct-form-card">
            <div class="acct-form-title"><span>📤 导出我的账号与进度（仅发给自己“文件传输助手”）</span></div>
            <textarea class="acct-textarea selectable-text" id="sync-export-box" readonly>${esc(syncCode)}</textarea>
            <button type="button" class="btn-continue" id="btn-copy-sync" style="width:100%; padding:10px 16px;">📋 一键复制星渊同步口令</button>
          </div>
          ` : ''}

          <div class="acct-form-card">
            <div class="acct-form-title"><span>📥 从另一台设备导入账号</span></div>
            <div class="acct-field">
              <label>粘贴从微信/剪贴板复制的同步口令（AETHER-ACC1-...）</label>
              <textarea class="acct-textarea selectable-text" id="sync-import-box" placeholder="将 AETHER-ACC1-... 粘贴到这里"></textarea>
            </div>
            ${opts.syncError ? `<div class="acct-error">⚠ ${esc(opts.syncError)}</div>` : ''}
            <button type="button" class="btn-primary" id="btn-do-import-sync" style="width:100%; padding:10px 16px;">📥 验证并恢复我的指挥官账号</button>
          </div>
        `;
      } else if (this.accountTab === 'cloud') {
        const cfg = AD.Account.getCloudConfig();
        const enabled = AD.Account.isCloudEnabled();
        contentHtml = `
          <div class="acct-notice" style="${enabled ? '' : 'background:rgba(56,189,248,0.1); border-color:rgba(56,189,248,0.4); color:#bae6fd;'}">
            ${enabled
              ? `☁ <b>Supabase 实时云端已连接</b>（状态：${esc(AD.Account.cloudStatus)}）！你的档案、存档与战绩将自动同步至云端。`
              : `💡 <b>当前为开箱即用模式（本地多账号 + 加密同步口令 + 微信战绩PK码）</b>。<br>等你方便在电脑端配置免费 Supabase 项目并执行仓库内 <code>supabase/schema.sql</code> 后，在此填入 URL 和 anon key 即可秒切全服实时云同步！`}
          </div>
          <div class="acct-form-card">
            <div class="acct-form-title"><span>🔌 Supabase 云端连接器（选配）</span></div>
            <div class="acct-field">
              <label>Supabase Project URL</label>
              <input class="acct-input" id="cloud-url" type="text" placeholder="https://xxxxxxxx.supabase.co" value="${esc(cfg ? cfg.url : '')}" />
            </div>
            <div class="acct-field">
              <label>Supabase anon public key（仅公开 key，切勿填 service_role）</label>
              <input class="acct-input" id="cloud-key" type="text" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..." value="${esc(cfg ? cfg.anonKey : '')}" />
            </div>
            ${opts.cloudError ? `<div class="acct-error">⚠ ${esc(opts.cloudError)}</div>` : ''}
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn-continue" id="btn-cloud-save" style="flex:1; padding:10px 14px;">🔌 保存并测试云端连接</button>
              ${enabled ? `<button type="button" class="btn-secondary" id="btn-cloud-clear">断开云端</button>` : ''}
            </div>
          </div>
        `;
      }

      this._showModal('🪪 指挥官账号中心', `<div class="acct-panel">${tabsHtml}${contentHtml}</div>`);

      // Tab switches
      this.modalRoot.querySelectorAll('[data-atab]').forEach(btn => {
        btn.onclick = () => {
          AD.Audio.play('click');
          this.openAccountModal(btn.dataset.atab);
        };
      });

      // Profile tab handlers
      if (this.accountTab === 'profile') {
        const goWel = this.modalRoot.querySelector('#btn-go-welcome');
        if (goWel) goWel.onclick = () => this.openWelcomeModal();
        const copyId = this.modalRoot.querySelector('#btn-prof-copy-id');
        if (copyId && acc) {
          copyId.onclick = async () => {
            const ok = await this._copyText(`${acc.username} #${acc.code}`);
            this.showToast(ok ? `✦ 已复制编号 #${acc.code}` : `编号：#${acc.code}`);
          };
        }
        let chosenShip = opts.editShip || (acc ? acc.avatarShip : 'aegis');
        this.modalRoot.querySelectorAll('[data-edit-ship]').forEach(btn => {
          btn.onclick = () => {
            AD.Audio.play('click');
            const nm = this.modalRoot.querySelector('#edit-name').value;
            const mt = this.modalRoot.querySelector('#edit-motto').value;
            this.openAccountModal('profile', { editName: nm, editMotto: mt, editShip: btn.dataset.editShip });
          };
        });
        const saveBtn = this.modalRoot.querySelector('#btn-save-profile');
        if (saveBtn) {
          saveBtn.onclick = () => {
            const nm = this.modalRoot.querySelector('#edit-name').value;
            const mt = this.modalRoot.querySelector('#edit-motto').value;
            const pw = this.modalRoot.querySelector('#edit-pass').value;
            const res = AD.Account.updateProfile({ username: nm, motto: mt, avatarShip: chosenShip, newPassword: pw });
            if (!res.ok) {
              this.openAccountModal('profile', { editName: nm, editMotto: mt, editShip: chosenShip, error: res.error });
              return;
            }
            this.selectedShipId = res.account.avatarShip;
            AD.Audio.play('buff');
            this.render();
            this.openAccountModal('profile');
            this.showToast(`✦ 指挥官【${res.account.username}】资料已更新！`);
          };
        }
      }

      // Switch / Create tab handlers
      if (this.accountTab === 'switch') {
        this.modalRoot.querySelectorAll('[data-switch-uid]').forEach(btn => {
          btn.onclick = () => {
            const uid = btn.dataset.switchUid;
            const target = AD.Account.store.accounts[uid];
            if (!target) return;
            if (target.passHash) {
              this.openAccountModal('switch', { unlockUid: uid });
              return;
            }
            AD.Game.saveRunState();
            const res = AD.Account.loginAccount(uid, '');
            if (res.ok) {
              this.selectedShipId = res.account.avatarShip;
              AD.Audio.play('buff');
              this.closeModal();
              AD.Game.reloadAccountState();
              this.showToast(`🔄 已切换至指挥官【${res.account.username}】(#${res.account.code})`);
            }
          };
        });
        const unlockBtn = this.modalRoot.querySelector('#btn-unlock-confirm');
        if (unlockBtn) {
          unlockBtn.onclick = () => {
            const uid = unlockBtn.dataset.uid;
            const pw = (this.modalRoot.querySelector('#unlock-pass-input') || {}).value || '';
            AD.Game.saveRunState();
            const res = AD.Account.loginAccount(uid, pw);
            if (!res.ok) {
              this.openAccountModal('switch', { unlockUid: uid, switchError: res.error });
              return;
            }
            this.selectedShipId = res.account.avatarShip;
            AD.Audio.play('buff');
            this.closeModal();
            AD.Game.reloadAccountState();
            this.showToast(`🔄 验证通过！欢迎回来【${res.account.username}】`);
          };
        }
        this.modalRoot.querySelectorAll('[data-del-uid]').forEach(btn => {
          btn.onclick = () => {
            const uid = btn.dataset.delUid;
            const target = AD.Account.store.accounts[uid];
            if (!target) return;
            if (btn.dataset.armed !== '1') {
              btn.dataset.armed = '1';
              btn.textContent = '确认删?';
              this.showToast(`再次点击按钮以删除本机账号【${target.username}】`, 2400);
              return;
            }
            AD.Account.deleteAccount(uid);
            AD.Audio.play('slash');
            this.openAccountModal('switch');
            this.showToast(`已移除本机账号【${target.username}】`);
          };
        });

        const newNameEl = this.modalRoot.querySelector('#new-acct-name');
        const newPassEl = this.modalRoot.querySelector('#new-acct-pass');
        const curNewShip = opts.newShip || 'aegis';
        this.modalRoot.querySelector('#btn-new-reroll').onclick = () => {
          AD.Audio.play('click');
          this._previewIdentity = AD.Account.generateIdentityPreview();
          this.openAccountModal('switch', { newName: newNameEl.value, newPass: newPassEl.value, newShip: curNewShip });
        };
        this.modalRoot.querySelector('#btn-new-rand').onclick = () => {
          AD.Audio.play('click');
          newNameEl.value = AD.Account.randomCallsign();
        };
        this.modalRoot.querySelectorAll('[data-new-ship]').forEach(btn => {
          btn.onclick = () => {
            AD.Audio.play('click');
            this.openAccountModal('switch', { newName: newNameEl.value, newPass: newPassEl.value, newShip: btn.dataset.newShip });
          };
        });
        this.modalRoot.querySelector('#btn-create-acct').onclick = () => {
          AD.Game.saveRunState();
          const res = AD.Account.registerAccount({
            username: newNameEl.value,
            password: newPassEl.value,
            avatarShip: curNewShip,
            presetUid: this._previewIdentity.uid,
            isGuest: false
          });
          if (!res.ok) {
            this.openAccountModal('switch', { newName: newNameEl.value, newPass: newPassEl.value, newShip: curNewShip, createError: res.error });
            return;
          }
          this._previewIdentity = null;
          this.selectedShipId = res.account.avatarShip;
          AD.Audio.play('resonance');
          this.closeModal();
          AD.Game.reloadAccountState();
          this.showToast(`✦ 新指挥官【${res.account.username}】(#${res.account.code}) 已创建并登录！`, 3000);
        };
      }

      // Sync tab handlers
      if (this.accountTab === 'sync') {
        const copySyncBtn = this.modalRoot.querySelector('#btn-copy-sync');
        if (copySyncBtn) {
          copySyncBtn.onclick = async () => {
            const box = this.modalRoot.querySelector('#sync-export-box');
            const ok = await this._copyText(box.value);
            this.showToast(ok ? '📋 星渊同步口令已复制！去另一台设备粘贴即可恢复全部进度' : '请长按上方文本框全选复制');
          };
        }
        const impBtn = this.modalRoot.querySelector('#btn-do-import-sync');
        if (impBtn) {
          impBtn.onclick = () => {
            const raw = (this.modalRoot.querySelector('#sync-import-box') || {}).value || '';
            AD.Game.saveRunState();
            const res = AD.Account.importSyncCode(raw);
            if (!res.ok) {
              this.openAccountModal('sync', { syncError: res.error });
              return;
            }
            this.selectedShipId = res.account.avatarShip;
            AD.Audio.play('resonance');
            this.closeModal();
            AD.Game.reloadAccountState();
            this.showToast(`✦ 已成功恢复指挥官【${res.account.username}】${res.hasRunSave ? '（含未完航行存档！）' : ''}`, 3200);
          };
        }
      }

      // Cloud tab handlers
      if (this.accountTab === 'cloud') {
        const saveCloudBtn = this.modalRoot.querySelector('#btn-cloud-save');
        if (saveCloudBtn) {
          saveCloudBtn.onclick = async () => {
            const url = this.modalRoot.querySelector('#cloud-url').value;
            const key = this.modalRoot.querySelector('#cloud-key').value;
            const setRes = AD.Account.setCloudConfig(url, key);
            if (!setRes.ok) {
              this.openAccountModal('cloud', { cloudError: setRes.error });
              return;
            }
            saveCloudBtn.textContent = '⏳ 正在测试连接...';
            saveCloudBtn.disabled = true;
            const test = await AD.Account.testCloudConnection();
            if (!test.ok) {
              this.openAccountModal('cloud', { cloudError: '连接失败：' + test.error + '（请确认已执行 supabase/schema.sql）' });
              return;
            }
            await AD.Account.syncProfileToCloud();
            await AD.Account.pullCloudLeaderboard();
            AD.Audio.play('resonance');
            this.render();
            this.openAccountModal('cloud');
            this.showToast('☁ Supabase 实时云端连接成功！');
          };
        }
        const clrCloudBtn = this.modalRoot.querySelector('#btn-cloud-clear');
        if (clrCloudBtn) {
          clrCloudBtn.onclick = () => {
            AD.Account.clearCloudConfig();
            this.render();
            this.openAccountModal('cloud');
            this.showToast('已切回本地独立账号 + 同步口令模式');
          };
        }
      }
    }

    // === FRIENDS & HALL OF FAME LEADERBOARD MODAL ===
    openLeaderboardModal(tab = null, opts = {}) {
      if (tab) this.lbTab = tab;
      this.modalState = { type: 'leaderboard', tab: this.lbTab };
      const esc = AD.Account.escapeHtml;
      const showImport = !!opts.showImport;
      const data = AD.Account.getLeaderboard({
        tab: this.lbTab,
        includeNpc: this.lbIncludeNpc,
        query: this.lbSearchQuery
      });
      const myBest = AD.Account.getBestEntryForAccount();

      const tabsHtml = `
        <div class="acct-tabs">
          <button type="button" class="acct-tab-btn ${this.lbTab === 'score' ? 'active' : ''}" data-ltab="score">👑 综合荣耀榜</button>
          <button type="button" class="acct-tab-btn ${this.lbTab === 'speed' ? 'active' : ''}" data-ltab="speed">⚡ 极速通关榜</button>
          <button type="button" class="acct-tab-btn ${this.lbTab === 'combo' ? 'active' : ''}" data-ltab="combo">🔥 最高连击榜</button>
        </div>
      `;

      const pkBarHtml = `
        <div style="display:flex; gap:8px; flex-wrap:wrap; width:100%;">
          <button type="button" class="btn-continue" id="btn-lb-copy-mine" style="flex:1; padding:9px 12px; font-size:12.5px;${!myBest ? ' opacity:0.5;' : ''}" ${!myBest ? 'disabled' : ''}>
            ⚔ ${myBest ? '复制我的最佳战绩发群PK' : '完成任意一局即可生成PK战报'}
          </button>
          <button type="button" class="btn-secondary" id="btn-lb-toggle-imp" style="flex:1; padding:9px 12px; font-size:12.5px;">
            📥 ${showImport ? '收起导入框' : '导入好友战绩码'}
          </button>
          ${AD.Account.isCloudEnabled() ? `<button type="button" class="hud-btn" id="btn-lb-cloud-pull">☁ 刷新云榜</button>` : ''}
        </div>
      `;

      const importBoxHtml = showImport ? `
        <div class="acct-form-card">
          <div class="acct-form-title"><span>📥 粘贴好友在微信群发的战绩挑战消息（整段粘贴即可）</span></div>
          <textarea class="acct-textarea selectable-text" id="lb-friend-input" placeholder="直接整段粘贴好友的【星渊牌阵 · 指挥官战报】或 AETHER-RUN1-... 代码"></textarea>
          ${opts.importError ? `<div class="acct-error">⚠ ${esc(opts.importError)}</div>` : ''}
          <button type="button" class="btn-primary" id="btn-lb-do-imp" style="padding:9px 16px;">✦ 防伪验证并拉入排行榜</button>
        </div>
      ` : '';

      const toolbarHtml = `
        <div class="lb-toolbar">
          <input class="acct-input lb-search" id="lb-search-input" type="text" placeholder="🔍 搜指挥官昵称或 #CMD 编号..." value="${esc(this.lbSearchQuery)}" />
          <label class="lb-check">
            <input type="checkbox" id="lb-npc-check" ${this.lbIncludeNpc ? 'checked' : ''} />
            <span>显示 AI 标杆对手</span>
          </label>
        </div>
        <div id="lb-my-rank-line" style="font-size:12px; color:#7dd3fc; font-weight:800;">${data.myBestRank ? `✦ 你当前在本榜排名：第 <b>${data.myBestRank}</b> / ${data.total} 名` : ''}</div>
      `;

      const buildRowsHtml = (lbData) => lbData.rows.length ? lbData.rows.map(row => {
        const e = row.entry;
        const medal = row.rank === 1 ? '🥇' : (row.rank === 2 ? '🥈' : (row.rank === 3 ? '🥉' : `#${row.rank}`));
        const topCls = row.rank <= 3 ? `top-${row.rank}` : '';
        const tagHtml = row.isSelf
          ? `<span class="lb-tag self">我</span>`
          : (row.isNpc
            ? `<span class="lb-tag npc">AI标杆</span>`
            : (e.source === 'cloud' ? `<span class="lb-tag cloud">云端</span>` : `<span class="lb-tag friend">好友</span>`));
        const actInfo = (AD.Data.ACTS && AD.Data.ACTS[e.actReached]) || { shortName: `第${e.actReached}幕`, color: '#38bdf8' };
        const ship = AD.Data.SHIPS.find(s => s.id === e.shipId) || AD.Data.SHIPS[0];
        const diffTag = e.difficulty === 2
          ? `<span class="lb-tag" style="background:rgba(244,63,94,0.2);color:#fda4af;border:1px solid #f43f5e">☠梦魇</span>`
          : (e.difficulty === 1 ? `<span class="lb-tag" style="background:rgba(251,146,60,0.2);color:#fdba74;border:1px solid #fb923c">★高危</span>` : '');

        let primaryMetric = `<div class="lb-score">🏆 ${e.score}</div><div class="lb-sub">${e.cleared ? '👑 终极通关' : `${actInfo.shortName} · ${e.floorReached}层`}</div>`;
        if (this.lbTab === 'speed') {
          primaryMetric = `<div class="lb-score" style="color:#34d399;">⚡ ${e.turns} 回合</div><div class="lb-sub">👑 通关 · 评分 ${e.score}</div>`;
        } else if (this.lbTab === 'combo') {
          primaryMetric = `<div class="lb-score" style="color:#fb923c;">🔥 ${e.maxCombo} 连击</div><div class="lb-sub">${e.cleared ? '👑 通关' : actInfo.shortName} · ${e.turns}回合</div>`;
        }

        return `
          <div class="lb-row ${topCls} ${row.isSelf ? 'is-self' : ''}">
            <div class="lb-rank-num">${medal}</div>
            <div class="lb-player">
              ${AD.Account.crestSvg(e.uid, 36)}
              <div class="lb-player-meta">
                <div class="lb-player-name">
                  <span>${esc(e.username)}</span>
                  ${tagHtml}${diffTag}
                </div>
                <div class="lb-sub">
                  <span style="font-family:monospace; color:#7dd3fc;">#${esc(e.code)}</span>
                  · <span style="color:${ship.color}">${ship.code}</span>
                  · ${e.turns}回合 · ${e.maxCombo}连击
                </div>
              </div>
            </div>
            <div class="lb-metrics">
              <div class="lb-metric-col">${primaryMetric}</div>
            </div>
          </div>
        `;
      }).join('') : `
        <div class="acct-form-card" style="text-align:center; color:#94a3b8; font-size:13px;">
          ${this.lbTab === 'speed' ? '尚无击败「创世欧米茄」的通关记录，快来拿下首杀吧！' : '没有匹配的指挥官战绩，快去完成一局或导入好友战绩码吧！'}
        </div>
      `;

      this._showModal('🏆 星渊荣耀排行榜', `<div class="acct-panel">${tabsHtml}${pkBarHtml}${importBoxHtml}${toolbarHtml}<div class="lb-list" id="lb-list-wrap">${buildRowsHtml(data)}</div></div>`);

      this.modalRoot.querySelectorAll('[data-ltab]').forEach(btn => {
        btn.onclick = () => {
          AD.Audio.play('click');
          this.openLeaderboardModal(btn.dataset.ltab, { showImport });
        };
      });
      const copyMine = this.modalRoot.querySelector('#btn-lb-copy-mine');
      if (copyMine && myBest) {
        copyMine.onclick = async () => {
          const msg = AD.Account.formatChallengeMessage(myBest);
          const ok = await this._copyText(msg);
          this.showToast(ok ? '⚔ 最佳战绩挑战报已复制！发到微信群让朋友们导入PK！' : '复制失败，请稍后重试', 3000);
        };
      }
      this.modalRoot.querySelector('#btn-lb-toggle-imp').onclick = () => {
        AD.Audio.play('click');
        this.openLeaderboardModal(this.lbTab, { showImport: !showImport });
      };
      const doImp = this.modalRoot.querySelector('#btn-lb-do-imp');
      if (doImp) {
        doImp.onclick = () => {
          const raw = (this.modalRoot.querySelector('#lb-friend-input') || {}).value || '';
          const res = AD.Account.importFriendChallenge(raw);
          if (!res.ok) {
            this.openLeaderboardModal(this.lbTab, { showImport: true, importError: res.error });
            return;
          }
          AD.Audio.play('resonance');
          this.openLeaderboardModal(this.lbTab, { showImport: false });
          this.showToast(`🏆 已验证并导入好友【${res.entry.username}】战绩（评分 ${res.entry.score}）！`, 3200);
        };
      }
      const searchEl = this.modalRoot.querySelector('#lb-search-input');
      if (searchEl) {
        searchEl.oninput = () => {
          this.lbSearchQuery = searchEl.value;
          const nextData = AD.Account.getLeaderboard({
            tab: this.lbTab,
            includeNpc: this.lbIncludeNpc,
            query: this.lbSearchQuery
          });
          const listWrap = this.modalRoot.querySelector('#lb-list-wrap');
          const rankLine = this.modalRoot.querySelector('#lb-my-rank-line');
          if (listWrap) listWrap.innerHTML = buildRowsHtml(nextData);
          if (rankLine) rankLine.innerHTML = nextData.myBestRank ? `✦ 你当前在本榜排名：第 <b>${nextData.myBestRank}</b> / ${nextData.total} 名` : '';
        };
      }
      const npcCheck = this.modalRoot.querySelector('#lb-npc-check');
      if (npcCheck) {
        npcCheck.onchange = () => {
          this.lbIncludeNpc = npcCheck.checked;
          this.openLeaderboardModal(this.lbTab, { showImport });
        };
      }
      const pullBtn = this.modalRoot.querySelector('#btn-lb-cloud-pull');
      if (pullBtn) {
        pullBtn.onclick = async () => {
          pullBtn.textContent = '⏳ 同步中...';
          pullBtn.disabled = true;
          const res = await AD.Account.pullCloudLeaderboard();
          if (res.ok) {
            this.openLeaderboardModal(this.lbTab, { showImport });
            this.showToast(`☁ 已从云端拉取 ${res.count} 条全服战绩！`);
          } else {
            this.openLeaderboardModal(this.lbTab, { showImport });
            this.showToast('云端拉取失败：' + res.error);
          }
        };
      }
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
