import { BIOME_ZONES, CHARACTER_LIST, CHARACTER_MAP } from '../domain/characters';
import { getCatchUpBonus } from '../domain/matchEngine';
import type {
  CharacterId,
  EventCard,
  MatchState,
  PlayerSetup,
  StandingEntry,
  TrackLength,
} from '../domain/types';
import type { CameraMode } from '../scene/sceneManager';
import type { FullscreenState, WakeLockState } from '../services/fullscreenAndWakeLock';

export interface HudCallbacks {
  onStartMatch: (trackLength: TrackLength, players: PlayerSetup[]) => void;
  onResumeMatch: () => void;
  onRoll: () => void;
  onSelectChoice: (choiceId: string) => void;
  onToggleFullscreen: () => void;
  onToggleWakeLock: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onOpenSetup: () => void;
  onPlayAgain: () => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export class GameHUD {
  private readonly chromeLayer: HTMLDivElement;
  private readonly modalLayer: HTMLDivElement;
  private toastTimer: number | null = null;
  private toastEl: HTMLDivElement | null = null;
  private pendingEventResolve: (() => void) | null = null;
  private setupLength: TrackLength = 300;
  private setupCount = 4;
  private setupRoster: PlayerSetup[] = [
    { characterId: 'cinnamoroll', name: '', isAI: false },
    { characterId: 'pompompurin', name: '', isAI: false },
    { characterId: 'hellokitty', name: '', isAI: false },
    { characterId: 'kuromi', name: '', isAI: true },
    { characterId: 'mymelody', name: '', isAI: true },
    { characterId: 'pochacco', name: '', isAI: true },
  ];

  private fullscreenState: FullscreenState = { isFullscreen: false, isImmersiveFallback: false };
  private wakeLockState: WakeLockState = { isLocked: false, isSupported: true };
  private cameraMode: CameraMode = 'follow';
  private muted = false;
  private isBusy = false;

  constructor(
    root: HTMLElement,
    private readonly callbacks: HudCallbacks
  ) {
    this.chromeLayer = document.createElement('div');
    this.chromeLayer.style.cssText =
      'display:flex;flex-direction:column;justify-content:space-between;width:100%;height:100%;pointer-events:none;';
    this.modalLayer = document.createElement('div');
    root.innerHTML = '';
    root.append(this.chromeLayer, this.modalLayer);
  }

  public setDeviceStates(
    fs: FullscreenState,
    wl: WakeLockState,
    cam: CameraMode,
    muted: boolean
  ): void {
    this.fullscreenState = fs;
    this.wakeLockState = wl;
    this.cameraMode = cam;
    this.muted = muted;
  }

  public setBusy(busy: boolean): void {
    this.isBusy = busy;
    const rollBtn = this.chromeLayer.querySelector<HTMLButtonElement>('#btn-roll');
    if (rollBtn) {
      rollBtn.disabled = busy;
    }
  }

  public showToast(message: string, durationMs = 2400): void {
    if (!this.toastEl) return;
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    if (this.toastTimer !== null) {
      clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl?.classList.remove('visible');
    }, durationMs);
  }

  public renderPlayHUD(state: MatchState): void {
    const active = state.players[state.currentPlayerIndex];
    const activeChar = CHARACTER_MAP[active.characterId];
    const activeTile = state.tiles[active.position];
    const biomeInfo =
      BIOME_ZONES.find((b) => b.id === activeTile?.biome) ?? BIOME_ZONES[0];
    const catchUp = getCatchUpBonus(state, active);

    const markersHtml = state.players
      .map((p) => {
        const prof = CHARACTER_MAP[p.characterId];
        const pct = Math.min(100, (p.position / state.trackLength) * 100);
        const isCurrent = p.id === active.id;
        return `<div class="progress-marker ${isCurrent ? 'active' : ''}" style="left:${pct}%;background:${prof.primaryColor}" title="${escapeHtml(p.name)} (${p.position}/${state.trackLength})">${prof.badgeEmoji}</div>`;
      })
      .join('');

    const rollLabel = active.isAI
      ? '🤖 AI 行動中...'
      : active.skipTurns > 0
        ? '🟤 確認暫停'
        : '🎲 擲骰子';

    this.chromeLayer.innerHTML = `
      <div class="hud-top">
        <div class="biome-pill">🦖 ${biomeInfo.name} · 第 ${state.turnNumber} 回合</div>
        <div class="progress-track-wrap">
          <div class="progress-bar-rail">${markersHtml}</div>
        </div>
        <div class="toolbar">
          <button id="btn-fs" class="tool-btn ${this.fullscreenState.isFullscreen ? 'active' : ''}" title="切換全螢幕">
            ${this.fullscreenState.isFullscreen ? '🗗' : '⛶'}<span class="label"> 全螢幕</span>
          </button>
          <button id="btn-wake" class="tool-btn ${this.wakeLockState.isLocked ? 'active' : ''}" title="螢幕常亮 (Wake Lock)">
            ☀️<span class="label"> 常亮</span>
          </button>
          <button id="btn-cam" class="tool-btn ${this.cameraMode === 'overview' ? 'active' : ''}" title="切換視角">
            🎥<span class="label"> ${this.cameraMode === 'overview' ? '全島' : '跟隨'}</span>
          </button>
          <button id="btn-mute" class="tool-btn ${!this.muted ? 'active' : ''}" title="音效開關">
            ${this.muted ? '🔇' : '🔊'}
          </button>
          <button id="btn-menu" class="tool-btn" title="賽局選單">⚙️</button>
        </div>
      </div>

      <div id="hud-toast" class="hud-toast"></div>
      <div class="rotate-hint">📱 建議橫向拿手機，投影到 16:9 電視畫面最滿版！</div>

      <div class="hud-bottom">
        <div class="turn-card">
          <div class="turn-avatar" style="background:${activeChar.primaryColor}">
            ${activeChar.badgeEmoji}
          </div>
          <div class="turn-meta">
            <div class="turn-name">${escapeHtml(active.name)}${active.isAI ? ' (AI)' : ''}</div>
            <div class="turn-sub">目前進度：${active.position} / ${state.trackLength} 步</div>
            ${catchUp > 0 ? '<span class="badge-boost">💨 順風加持：擲骰自動 +1 步</span>' : ''}
            ${active.skipTurns > 0 ? '<span class="badge-mud">🟤 陷入泥沼：本回合暫停</span>' : ''}
          </div>
        </div>

        <button id="btn-roll" class="roll-btn" ${this.isBusy || active.isAI ? 'disabled' : ''}>
          ${rollLabel}
        </button>
      </div>
    `;

    this.toastEl = this.chromeLayer.querySelector<HTMLDivElement>('#hud-toast');
    this.chromeLayer.querySelector('#btn-fs')?.addEventListener('click', () => this.callbacks.onToggleFullscreen());
    this.chromeLayer.querySelector('#btn-wake')?.addEventListener('click', () => this.callbacks.onToggleWakeLock());
    this.chromeLayer.querySelector('#btn-cam')?.addEventListener('click', () => this.callbacks.onToggleCamera());
    this.chromeLayer.querySelector('#btn-mute')?.addEventListener('click', () => this.callbacks.onToggleMute());
    this.chromeLayer.querySelector('#btn-menu')?.addEventListener('click', () => this.callbacks.onOpenSetup());
    this.chromeLayer.querySelector('#btn-roll')?.addEventListener('click', () => this.callbacks.onRoll());
  }

  public renderSetupModal(savedMatch: MatchState | null, allowClose = false): void {
    const existing = this.modalLayer.querySelector('#setup-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'setup-overlay';
    overlay.className = 'overlay-backdrop';

    const renderContent = () => {
      const activeRoster = this.setupRoster.slice(0, this.setupCount);
      const usedChars = new Set(activeRoster.map((r) => r.characterId));

      const resumeHtml = savedMatch
        ? `
          <div class="resume-banner">
            <div>
              <strong>💾 偵測到未完成的賽局</strong>
              <div style="font-size:0.84rem;color:#cbd5e1">
                ${savedMatch.players.length} 人 · ${savedMatch.trackLength} 步賽道 · 第 ${savedMatch.turnNumber} 回合
              </div>
            </div>
            <button id="btn-resume" class="secondary-btn" style="border-color:#2ee69b;color:#2ee69b">
              繼續賽局 ▶
            </button>
          </div>
        `
        : '';

      const rosterHtml = activeRoster
        .map((slot, idx) => {
          const options = CHARACTER_LIST.map((c) => {
            const disabled = usedChars.has(c.id) && c.id !== slot.characterId;
            return `<option value="${c.id}" ${c.id === slot.characterId ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${c.badgeEmoji} ${c.defaultName}</option>`;
          }).join('');
          const defaultPlaceholder = CHARACTER_MAP[slot.characterId].defaultName;
          return `
            <div class="roster-row">
              <span style="font-weight:800;color:#ffd54f;width:24px">P${idx + 1}</span>
              <select data-char-idx="${idx}">${options}</select>
              <input data-name-idx="${idx}" type="text" maxlength="10" placeholder="${defaultPlaceholder}" value="${escapeHtml(slot.name ?? '')}" />
              <button data-ai-idx="${idx}" class="ai-toggle ${slot.isAI ? 'is-ai' : ''}">
                ${slot.isAI ? '🤖 AI' : '👤 真人'}
              </button>
            </div>
          `;
        })
        .join('');

      overlay.innerHTML = `
        <div class="modal-card">
          <h1 class="modal-title">🧧 侏羅紀三麗鷗大富翁 3D 🦖</h1>
          <p class="modal-subtitle">純步數競速 · 無限連鎖觸發 · 手機投影電視全家同樂</p>
          ${resumeHtml}
          <div class="setup-controls">
            <div class="seg-group">
              <button class="seg-btn ${this.setupLength === 300 ? 'active' : ''}" data-len="300">標準 300 步</button>
              <button class="seg-btn ${this.setupLength === 150 ? 'active' : ''}" data-len="150">快速 150 步</button>
            </div>
            <div class="seg-group">
              ${[2, 3, 4, 5, 6]
                .map(
                  (n) =>
                    `<button class="seg-btn ${this.setupCount === n ? 'active' : ''}" data-count="${n}">${n} 人</button>`
                )
                .join('')}
            </div>
          </div>
          <div class="roster-grid">${rosterHtml}</div>
          <div class="podium-actions">
            <button id="btn-start-match" class="primary-btn">🚀 開始侏羅紀大冒險！</button>
            ${allowClose ? '<button id="btn-close-setup" class="secondary-btn">返回賽局</button>' : ''}
          </div>
        </div>
      `;

      overlay.querySelector('#btn-resume')?.addEventListener('click', () => {
        overlay.remove();
        this.callbacks.onResumeMatch();
      });

      overlay.querySelector('#btn-close-setup')?.addEventListener('click', () => {
        overlay.remove();
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-len]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setupLength = Number(btn.dataset.len) as TrackLength;
          renderContent();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-count]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setupCount = Number(btn.dataset.count);
          renderContent();
        });
      });

      overlay.querySelectorAll<HTMLSelectElement>('[data-char-idx]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const i = Number(sel.dataset.charIdx);
          const nextChar = sel.value as CharacterId;
          const prevChar = this.setupRoster[i].characterId;
          // Swap with any inactive slot holding nextChar so all 6 slots remain unique
          const conflictIdx = this.setupRoster.findIndex(
            (slot, idx) => idx !== i && slot.characterId === nextChar
          );
          if (conflictIdx !== -1) {
            this.setupRoster[conflictIdx].characterId = prevChar;
          }
          this.setupRoster[i].characterId = nextChar;
          renderContent();
        });
      });

      overlay.querySelectorAll<HTMLInputElement>('[data-name-idx]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.nameIdx);
          this.setupRoster[i].name = inp.value;
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ai-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.aiIdx);
          this.setupRoster[i].isAI = !this.setupRoster[i].isAI;
          renderContent();
        });
      });

      overlay.querySelector('#btn-start-match')?.addEventListener('click', () => {
        const players = this.setupRoster.slice(0, this.setupCount).map((p) => ({ ...p }));
        overlay.remove();
        this.callbacks.onStartMatch(this.setupLength, players);
      });
    };

    renderContent();
    this.modalLayer.appendChild(overlay);
  }

  public showEventModal(
    card: EventCard,
    playerName: string,
    summary?: string
  ): Promise<void> {
    return new Promise((resolve) => {
      this.closeEventModal();
      this.pendingEventResolve = resolve;
      const overlay = document.createElement('div');
      overlay.id = 'event-overlay';
      overlay.className = 'overlay-backdrop';

      const deckLabel = card.deck === 'chance' ? '✨ 機會卡 (Chance)' : '🌋 命運卡 (Fate)';
      const isChoice = Boolean(card.choices && card.choices.length === 2 && !summary);

      const choicesHtml = isChoice
        ? `<div class="choice-list">
            ${card.choices!
              .map(
                (c) => `
                <button class="choice-btn" data-choice-id="${c.id}">
                  <strong>${c.label}</strong>
                  <span>${c.description}</span>
                </button>`
              )
              .join('')}
          </div>`
        : `<p style="font-size:1.12rem;font-weight:800;color:#ffd54f;margin:14px 0">${escapeHtml(summary ?? '')}</p>
           <button id="btn-event-ok" class="primary-btn">繼續冒險 ▶</button>`;

      overlay.innerHTML = `
        <div class="modal-card event-modal ${card.deck}">
          <div class="event-deck-tag">${deckLabel}</div>
          <div class="event-emoji">${card.emoji}</div>
          <h2 class="modal-title">${card.title}</h2>
          <p class="modal-subtitle">${escapeHtml(playerName)}：${card.description}</p>
          ${choicesHtml}
        </div>
      `;

      const finish = () => {
        overlay.remove();
        if (this.pendingEventResolve === resolve) {
          this.pendingEventResolve = null;
        }
        resolve();
      };

      if (isChoice) {
        overlay.querySelectorAll<HTMLButtonElement>('[data-choice-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.choiceId!;
            finish();
            this.callbacks.onSelectChoice(id);
          });
        });
      } else {
        overlay.querySelector('#btn-event-ok')?.addEventListener('click', finish);
        window.setTimeout(finish, 2500);
      }

      this.modalLayer.appendChild(overlay);
    });
  }

  public closeEventModal(): void {
    this.modalLayer.querySelector('#event-overlay')?.remove();
    if (this.pendingEventResolve) {
      const done = this.pendingEventResolve;
      this.pendingEventResolve = null;
      done();
    }
  }

  public showPodiumModal(standings: StandingEntry[], trackLength: TrackLength): void {
    this.modalLayer.querySelector('#podium-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'podium-overlay';
    overlay.className = 'overlay-backdrop';

    const rankCounts = new Map<number, number>();
    standings.forEach((s) => rankCounts.set(s.rank, (rankCounts.get(s.rank) ?? 0) + 1));

    const medals: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };
    const champions = standings
      .filter((s) => s.rank === 1)
      .map((s) => escapeHtml(s.name))
      .join('、');

    const rowsHtml = standings
      .map((s) => {
        const prof = CHARACTER_MAP[s.characterId];
        const isTie = (rankCounts.get(s.rank) ?? 0) > 1;
        const medal = medals[s.rank] ?? `#${s.rank}`;
        return `
          <div class="podium-row ${s.rank === 1 ? 'rank-1' : ''}">
            <div style="display:flex;align-items:center;gap:10px">
              <span style="font-size:1.3rem;font-weight:900;min-width:34px">${medal}</span>
              <span style="font-size:1.35rem">${prof.badgeEmoji}</span>
              <strong>${escapeHtml(s.name)}</strong>
              ${isTie ? '<span style="font-size:0.8rem;color:#ffd54f">（並列）</span>' : ''}
            </div>
            <div style="font-weight:800;color:#cbd5e1">
              第 ${s.rank} 名 · ${s.position} / ${trackLength} 步
            </div>
          </div>
        `;
      })
      .join('');

    overlay.innerHTML = `
      <div class="modal-card" style="width:min(540px,95vw);text-align:center">
        <h1 class="modal-title">🎆 恭喜發財！撤離成功大勝利！ 🎆</h1>
        <p class="modal-subtitle">🏆 冠軍：${champions} 率先抵達直升機坪！</p>
        <div class="podium-list">${rowsHtml}</div>
        <div class="podium-actions">
          <button id="btn-again" class="primary-btn">🔄 同陣容再戰一場</button>
          <button id="btn-reconfig" class="secondary-btn">⚙️ 重新選角</button>
        </div>
      </div>
    `;

    overlay.querySelector('#btn-again')?.addEventListener('click', () => {
      overlay.remove();
      this.callbacks.onPlayAgain();
    });
    overlay.querySelector('#btn-reconfig')?.addEventListener('click', () => {
      overlay.remove();
      this.callbacks.onOpenSetup();
    });

    this.modalLayer.appendChild(overlay);
  }
}
