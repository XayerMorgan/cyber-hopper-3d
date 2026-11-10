import './style.css';
import { CameraMode, CyberHopperGame, HUDState } from './game';

const params = new URLSearchParams(window.location.search);
const isEmbedded = params.get('embed') === '1' || window.self !== window.top;
const autoStart = params.get('autostart') === '1';
const startMuted = params.get('muted') === '1';
const rawCam = params.get('cam');
const initialCam: CameraMode =
  rawCam === 'chase' || rawCam === 'isometric' || rawCam === 'arcade' ? rawCam : 'arcade';

const rootEl = document.getElementById('cyber-game-root') as HTMLElement;
if (isEmbedded) {
  document.body.classList.add('is-embedded');
}

const scoreEl = document.getElementById('hud-score')!;
const highEl = document.getElementById('hud-high')!;
const waveEl = document.getElementById('hud-wave')!;
const stallsEl = document.getElementById('hud-stalls')!;
const livesEl = document.getElementById('hud-lives')!;
const batteryBarEl = document.getElementById('hud-battery-bar')!;
const camLabelEl = document.getElementById('cam-label')!;

const overlayEl = document.getElementById('cyber-overlay')!;
const overlayTitleEl = document.getElementById('overlay-title')!;
const overlaySubEl = document.getElementById('overlay-subtitle')!;
const controlsHintEl = document.getElementById('controls-hint')!;
const startBtn = document.getElementById('btn-start') as HTMLButtonElement;

const hornBtn = document.getElementById('btn-horn') as HTMLButtonElement;
const camBtn = document.getElementById('btn-cam') as HTMLButtonElement;
const muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
const pauseBtn = document.getElementById('btn-pause') as HTMLButtonElement;
const fullscreenBtn = document.getElementById('btn-fullscreen') as HTMLButtonElement;
const embedBtn = document.getElementById('btn-embed') as HTMLButtonElement;

const embedDialog = document.getElementById('embed-dialog') as HTMLDialogElement;
const embedSnippetEl = document.getElementById('embed-snippet') as HTMLTextAreaElement;
const copyEmbedBtn = document.getElementById('btn-copy-embed') as HTMLButtonElement;

function updateMuteIcon(muted: boolean): void {
  muteBtn.textContent = muted ? '🔇' : '🔊';
}
updateMuteIcon(startMuted);

function renderHUD(hud: HUDState): void {
  scoreEl.textContent = hud.score.toLocaleString();
  highEl.textContent = hud.highScore.toLocaleString();
  waveEl.textContent = String(hud.level);
  stallsEl.textContent = `${hud.dockedCount}/5`;
  livesEl.textContent = hud.lives > 0 ? '▲'.repeat(hud.lives) : '—';

  batteryBarEl.style.width = `${hud.batteryPct.toFixed(1)}%`;
  batteryBarEl.classList.toggle('low', hud.batteryPct < 28);

  camLabelEl.textContent = hud.cameraMode.toUpperCase();
  hornBtn.style.opacity = hud.hornReadyPct >= 99 ? '1' : '0.55';

  if (hud.status === 'playing') {
    overlayEl.classList.add('hidden');
    pauseBtn.textContent = '⏸';
  } else {
    overlayEl.classList.remove('hidden');
    if (hud.bannerTitle) {
      overlayTitleEl.textContent = hud.bannerTitle;
    }
    if (hud.bannerSubtitle) {
      overlaySubEl.textContent = hud.bannerSubtitle;
    }

    if (hud.status === 'title') {
      controlsHintEl.style.display = 'grid';
      startBtn.style.display = 'inline-block';
      startBtn.textContent = 'LAUNCH CYBERTRUCK';
    } else if (hud.status === 'paused') {
      controlsHintEl.style.display = 'grid';
      startBtn.style.display = 'inline-block';
      startBtn.textContent = 'RESUME';
      pauseBtn.textContent = '▶';
    } else if (hud.status === 'gameover') {
      controlsHintEl.style.display = 'none';
      startBtn.style.display = 'inline-block';
      startBtn.textContent = 'PLAY AGAIN';
    } else {
      // 'dying' or 'levelclear' brief cinematic banner
      controlsHintEl.style.display = 'none';
      startBtn.style.display = 'none';
    }
  }
}

const game = new CyberHopperGame(rootEl, {
  muted: startMuted,
  cameraMode: initialCam,
  onHUDUpdate: renderHUD,
});

if (autoStart) {
  game.startNewGame();
}

// Primary Overlay Button
startBtn.addEventListener('click', () => {
  if (game.status === 'paused') {
    game.togglePause();
  } else {
    game.startNewGame();
  }
  rootEl.focus();
});

// Toolbar Actions
hornBtn.addEventListener('click', () => {
  game.triggerHorn();
  rootEl.focus();
});

camBtn.addEventListener('click', () => {
  game.cycleCameraMode();
  rootEl.focus();
});

muteBtn.addEventListener('click', () => {
  const nextMuted = !game.audio.muted;
  game.audio.setMuted(nextMuted);
  updateMuteIcon(nextMuted);
  rootEl.focus();
});

pauseBtn.addEventListener('click', () => {
  game.togglePause();
  rootEl.focus();
});

fullscreenBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    rootEl.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
  rootEl.focus();
});

// Keyboard Controls (suppressed while modal dialog is open)
window.addEventListener('keydown', (e) => {
  if (embedDialog.open) return;

  const key = e.key.toLowerCase();
  if (key === 'arrowup' || key === 'w') {
    e.preventDefault();
    game.queueMove('up');
  } else if (key === 'arrowdown' || key === 's') {
    e.preventDefault();
    game.queueMove('down');
  } else if (key === 'arrowleft' || key === 'a') {
    e.preventDefault();
    game.queueMove('left');
  } else if (key === 'arrowright' || key === 'd') {
    e.preventDefault();
    game.queueMove('right');
  } else if (key === ' ' || key === 'h') {
    e.preventDefault();
    if (game.status === 'title' || game.status === 'gameover') {
      game.startNewGame();
    } else {
      game.triggerHorn();
    }
  } else if (key === 'enter') {
    if (game.status === 'title' || game.status === 'gameover') {
      e.preventDefault();
      game.startNewGame();
    } else if (game.status === 'paused') {
      e.preventDefault();
      game.togglePause();
    }
  } else if (key === 'c') {
    game.cycleCameraMode();
  } else if (key === 'p') {
    game.togglePause();
  } else if (key === 'm') {
    const nextMuted = !game.audio.muted;
    game.audio.setMuted(nextMuted);
    updateMuteIcon(nextMuted);
  } else if (key === 'f') {
    if (!document.fullscreenElement) {
      rootEl.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }
});

// Touch D-Pad & Horn
document.querySelectorAll<HTMLButtonElement>('.dpad-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const dir = btn.dataset.dir as 'up' | 'down' | 'left' | 'right';
    if (dir) game.queueMove(dir);
  });
});

const touchHornBtn = document.getElementById('btn-touch-horn');
touchHornBtn?.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  game.triggerHorn();
});

// Canvas Swipe & Tap Controls
let pointerStartX = 0;
let pointerStartY = 0;
let pointerActive = false;

rootEl.addEventListener('pointerdown', (e) => {
  const target = e.target as HTMLElement;
  if (target.closest('button, a, dialog, header, .touch-controls')) return;
  pointerStartX = e.clientX;
  pointerStartY = e.clientY;
  pointerActive = true;
});

rootEl.addEventListener('pointerup', (e) => {
  if (!pointerActive) return;
  pointerActive = false;
  if (game.status !== 'playing') return;

  const dx = e.clientX - pointerStartX;
  const dy = e.clientY - pointerStartY;
  const dist = Math.hypot(dx, dy);

  if (dist < 18) {
    // Quick tap hops forward!
    game.queueMove('up');
  } else if (Math.abs(dx) > Math.abs(dy)) {
    game.queueMove(dx > 0 ? 'right' : 'left');
  } else {
    game.queueMove(dy > 0 ? 'down' : 'up');
  }
});

// --- EMBED MODAL DIALOG (Modern Web Guidance `dialog` compliant) ---
function buildEmbedCode(): string {
  const srcUrl =
    window.location.protocol === 'file:'
      ? 'https://your-website.com/cyber-hopper/index.html?embed=1'
      : (() => {
          const url = new URL(window.location.href);
          url.searchParams.set('embed', '1');
          return url.toString();
        })();
  return `<div style="position:relative;width:100%;max-width:960px;aspect-ratio:16/10;border-radius:12px;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.45);">
  <iframe src="${srcUrl}" title="Cyber Hopper 3D" style="width:100%;height:100%;border:0;" allow="fullscreen; autoplay" loading="lazy"></iframe>
</div>`;
}

embedBtn.addEventListener('click', () => {
  if (game.status === 'playing') {
    game.togglePause();
  }
  embedSnippetEl.value = buildEmbedCode();
  embedDialog.showModal();
});

embedDialog.addEventListener('close', () => {
  embedDialog.returnValue = '';
});

// Progressive enhancement fallback for `<dialog closedby="any">` in browsers without native `closedBy` (e.g. Safari)
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

copyEmbedBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(embedSnippetEl.value);
    copyEmbedBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyEmbedBtn.textContent = 'Copy Snippet';
    }, 1800);
  } catch {
    embedSnippetEl.select();
  }
});

// Expose public embed controller on window
declare global {
  interface Window {
    CyberHopper: {
      game: CyberHopperGame;
    };
  }
}
window.CyberHopper = { game };
