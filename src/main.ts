import './style.css';
import {
  chooseBestAIOption,
  createMatch,
  executeTurnRoll,
  resolvePendingChoice,
} from './domain/matchEngine';
import type { MatchState, PlayerSetup, TrackLength, TurnStepLog } from './domain/types';
import { SceneManager } from './scene/sceneManager';
import { SoundEngine } from './services/audio';
import { DeviceDisplayController } from './services/fullscreenAndWakeLock';
import {
  clearSavedMatchState,
  loadSavedMatchState,
  saveMatchState,
} from './services/storage';
import { GameHUD } from './ui/hud';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const hudRoot = document.querySelector<HTMLDivElement>('#hud-root')!;

const sceneManager = new SceneManager(canvas);
const sound = new SoundEngine();

let currentMatch: MatchState | null = null;
let lastSetup: { trackLength: TrackLength; players: PlayerSetup[] } | null = null;
let isAnimating = false;
let matchGeneration = 0;
let aiTimer: number | null = null;

function cancelInFlightTurn(): void {
  matchGeneration += 1;
  clearAITimer();
  isAnimating = false;
  sceneManager.hideDice();
  hud.closeEventModal();
}

function clearAITimer(): void {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

const deviceDisplay = new DeviceDisplayController({
  onFullscreenChange: () => refreshHUD(),
  onWakeLockChange: () => refreshHUD(),
});

const hud = new GameHUD(hudRoot, {
  onStartMatch: (trackLength, players) => {
    cancelInFlightTurn();
    clearSavedMatchState();
    lastSetup = { trackLength, players };
    currentMatch = createMatch({ trackLength, players });
    saveMatchState(currentMatch);
    sound.startBgm();
    sceneManager.loadMatch(currentMatch);
    refreshHUD();
    hud.showToast(`🦖 冒險開始！目標 ${trackLength} 步撤離直升機坪！`, 2600);
    scheduleAIIfNeeded();
  },

  onResumeMatch: () => {
    cancelInFlightTurn();
    const saved = loadSavedMatchState();
    if (!saved) return;
    currentMatch = saved;
    sound.startBgm();
    sceneManager.loadMatch(currentMatch);
    refreshHUD();
    hud.showToast('💾 已恢復上一場賽局！', 2200);
    if (currentMatch.status === 'awaiting_choice' && currentMatch.pendingChoice) {
      void promptPendingChoice();
    } else {
      scheduleAIIfNeeded();
    }
  },

  onRoll: () => {
    void handleRollAction();
  },

  onSelectChoice: (choiceId) => {
    void handleChoiceSelection(choiceId);
  },

  onToggleFullscreen: () => {
    void deviceDisplay.toggleFullscreen().then((fs) => {
      refreshHUD();
      if (fs.isImmersiveFallback) {
        hud.showToast('📱 已切換為 iOS 沉浸式滿版模式（建議橫拿投影）', 2400);
      }
    });
  },

  onToggleWakeLock: () => {
    void deviceDisplay.toggleWakeLock().then((wl) => {
      refreshHUD();
      if (!wl.isSupported) {
        hud.showToast('⚠️ 此瀏覽器不支援螢幕常亮 API', 2200);
      } else {
        hud.showToast(wl.isLocked ? '☀️ 螢幕常亮已開啟（投影不休眠）' : '🌙 已關閉螢幕常亮', 2000);
      }
    });
  },

  onToggleCamera: () => {
    const mode = sceneManager.toggleCameraMode();
    refreshHUD();
    hud.showToast(mode === 'overview' ? '🗺️ 切換為全島俯瞰視角' : '🎥 切換為角色跟隨視角', 1600);
  },

  onToggleMute: () => {
    const muted = sound.toggleMute();
    refreshHUD();
    hud.showToast(muted ? '🔇 已靜音' : '🔊 音效與背景音樂已開啟', 1400);
  },

  onOpenSetup: () => {
    clearAITimer();
    hud.renderSetupModal(loadSavedMatchState(), currentMatch !== null);
  },

  onPlayAgain: () => {
    cancelInFlightTurn();
    if (!lastSetup && currentMatch) {
      lastSetup = {
        trackLength: currentMatch.trackLength,
        players: currentMatch.players.map((p) => ({
          characterId: p.characterId,
          name: p.name,
          isAI: p.isAI,
        })),
      };
    }
    if (!lastSetup) {
      hud.renderSetupModal(null, false);
      return;
    }
    currentMatch = createMatch(lastSetup);
    saveMatchState(currentMatch);
    sceneManager.loadMatch(currentMatch);
    refreshHUD();
    hud.showToast('🧧 新一場賽局開始！祝大家新春好手氣！', 2400);
    scheduleAIIfNeeded();
  },
});

function refreshHUD(): void {
  hud.setDeviceStates(
    deviceDisplay.getFullscreenState(),
    deviceDisplay.getWakeLockState(),
    sceneManager.getCameraMode(),
    sound.isMuted()
  );
  if (currentMatch) {
    hud.renderPlayHUD(currentMatch);
    hud.setBusy(isAnimating);
  }
}

async function playTurnLogs(
  logs: TurnStepLog[],
  finalState: MatchState,
  gen: number
): Promise<boolean> {
  for (const log of logs) {
    if (gen !== matchGeneration) return false;
    switch (log.kind) {
      case 'skippedMud': {
        const p = finalState.players.find((pl) => pl.id === log.playerId);
        sound.playMud();
        sceneManager.setPlayerMood(log.playerId, 'stun');
        hud.showToast(`🟤 ${p?.name ?? ''} 還在泥沼裡掙扎，本回合暫停！`, 3600);
        await delay(2600);
        sceneManager.setPlayerMood(log.playerId, 'idle');
        break;
      }

      case 'rolled': {
        const p = finalState.players.find((pl) => pl.id === log.playerId);
        sceneManager.setActivePlayer(log.playerId);
        sound.playDiceRoll();
        await sceneManager.playDiceRoll(log.playerId, log.dieValue);
        if (gen !== matchGeneration) return false;
        const bonusTxt = log.catchUpBonus > 0 ? ` + 順風 ${log.catchUpBonus}` : '';
        hud.showToast(`🎲 ${p?.name ?? ''} 擲出 ${log.dieValue} 點${bonusTxt}！`, 3600);
        await delay(500);
        if (gen !== matchGeneration) return false;
        await sceneManager.animateHopPath(log.playerId, log.from, log.to, (step) => {
          sound.playHop(step);
        });
        sceneManager.hideDice();
        await delay(450);
        break;
      }

      case 'tileBoost': {
        const p = finalState.players.find((pl) => pl.id === log.playerId);
        sound.playBoost();
        const label = log.tileType === 'shortcut' ? '🚀 叢林滑索捷徑' : '💨 翼龍加速風道';
        hud.showToast(`⚡ 連鎖觸發！${p?.name ?? ''} 踩到${label} +${log.delta} 步！`, 4200);
        await delay(950);
        if (gen !== matchGeneration) return false;
        await sceneManager.animateHopPath(log.playerId, log.from, log.to, (step) => {
          sound.playHop(step);
        });
        await delay(500);
        break;
      }

      case 'tileMud': {
        const p = finalState.players.find((pl) => pl.id === log.playerId);
        sound.playMud();
        sceneManager.setPlayerMood(log.playerId, 'stun');
        hud.showToast(`🟤 ${p?.name ?? ''} 踩進沼澤泥沼，下回合暫停一次！`, 4000);
        await delay(2000);
        sceneManager.setPlayerMood(log.playerId, 'idle');
        break;
      }

      case 'cardDrawn': {
        const p = finalState.players.find((pl) => pl.id === log.playerId);
        if (log.card.deck === 'chance') {
          sound.playChance();
        } else {
          sound.playFate();
        }
        await hud.showEventModal(log.card, p?.name ?? '', log.summary);
        if (gen !== matchGeneration) return false;
        for (const mv of log.movements) {
          if (gen !== matchGeneration) return false;
          await sceneManager.animateHopPath(mv.playerId, mv.from, mv.to, (step) => {
            sound.playHop(step);
          });
        }
        await delay(600);
        break;
      }

      case 'chainStoppedRevisited': {
        hud.showToast('🛡️ 回到本回合已觸發過的步格，連鎖結束！', 3400);
        await delay(1800);
        break;
      }

      case 'finished': {
        sound.playVictory();
        sceneManager.showPodiumCelebration(log.standings);
        await delay(2600);
        if (gen !== matchGeneration) return false;
        hud.showPodiumModal(log.standings, finalState.trackLength);
        break;
      }
    }
  }

  if (gen !== matchGeneration) return false;
  if (finalState.status !== 'finished') {
    sceneManager.syncAllPlayerPositions(finalState);
    sceneManager.setActivePlayer(finalState.players[finalState.currentPlayerIndex]?.id ?? null);
  }
  return true;
}

async function handleRollAction(): Promise<void> {
  if (!currentMatch || currentMatch.status !== 'playing' || isAnimating) return;
  clearAITimer();
  const gen = matchGeneration;
  isAnimating = true;
  hud.setBusy(true);
  sound.startBgm();

  const { state: next, logs } = executeTurnRoll(currentMatch);
  currentMatch = next;
  saveMatchState(currentMatch);

  const completed = await playTurnLogs(logs, currentMatch, gen);
  if (!completed) return;

  isAnimating = false;
  refreshHUD();

  if (currentMatch.status === 'awaiting_choice' && currentMatch.pendingChoice) {
    await promptPendingChoice();
  } else {
    scheduleAIIfNeeded();
  }
}

async function promptPendingChoice(): Promise<void> {
  if (!currentMatch || !currentMatch.pendingChoice) return;
  const gen = matchGeneration;
  const pending = currentMatch.pendingChoice;
  const player = currentMatch.players.find((p) => p.id === pending.playerId);
  if (!player) return;

  sound.playChance();
  if (player.isAI) {
    hud.showToast(`🤖 ${player.name} 正在思考機會卡抉擇...`, 2200);
    await delay(1900);
    if (gen !== matchGeneration || !currentMatch?.pendingChoice) return;
    const choiceId = chooseBestAIOption(currentMatch, pending.card);
    await handleChoiceSelection(choiceId);
    return;
  }

  await hud.showEventModal(pending.card, player.name);
}

async function handleChoiceSelection(choiceId: string): Promise<void> {
  if (!currentMatch || currentMatch.status !== 'awaiting_choice' || isAnimating) return;
  const gen = matchGeneration;
  isAnimating = true;
  hud.setBusy(true);

  const { state: next, logs } = resolvePendingChoice(currentMatch, choiceId);
  currentMatch = next;
  saveMatchState(currentMatch);

  const completed = await playTurnLogs(logs, currentMatch, gen);
  if (!completed) return;

  isAnimating = false;
  refreshHUD();

  if (currentMatch.status === 'awaiting_choice' && currentMatch.pendingChoice) {
    await promptPendingChoice();
  } else {
    scheduleAIIfNeeded();
  }
}

function scheduleAIIfNeeded(): void {
  clearAITimer();
  if (!currentMatch || currentMatch.status !== 'playing' || isAnimating) return;
  const active = currentMatch.players[currentMatch.currentPlayerIndex];
  if (!active || !active.isAI) return;

  aiTimer = window.setTimeout(() => {
    void handleRollAction();
  }, 1700);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

// Boot into scenic preview + setup modal
const previewMatch = createMatch({
  trackLength: 150,
  seed: 2026,
  players: [
    { characterId: 'cinnamoroll', isAI: false },
    { characterId: 'pompompurin', isAI: false },
    { characterId: 'hellokitty', isAI: false },
    { characterId: 'kuromi', isAI: false },
  ],
});
sceneManager.loadMatch(previewMatch);
sceneManager.setCameraMode('overview');
hud.renderSetupModal(loadSavedMatchState());

window.addEventListener('pagehide', () => {
  sound.dispose();
  deviceDisplay.dispose();
});
