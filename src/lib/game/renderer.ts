// ===========================================================================
// TRAP QUEST - Canvas renderer (retro pixel style)
// ===========================================================================
import type { EngineState } from './engine';
import type { LevelData, TrapEntity, BonusEntity } from './types';
import { TILE } from './levels';
import { getSkin } from './skins';

// ---- Color helpers ----
function hsl(h: number, s: number, l: number, a: number = 1): string {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

// ---- Pixel-art helper: draw a rect ----
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
}

// ---- Render the level background ----
function renderBackground(ctx: CanvasRenderingContext2D, s: EngineState, viewW: number, viewH: number) {
  const hue = s.level.bgHue;
  // Vertical gradient sky
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, hsl(hue, 60, 18));
  grad.addColorStop(0.5, hsl(hue, 55, 12));
  grad.addColorStop(1, hsl(hue, 50, 8));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Parallax stars/dots
  ctx.fillStyle = hsl(hue, 70, 80, 0.4);
  const starOffset = s.camX * 0.2;
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 137 - starOffset) % viewW + viewW) % viewW;
    const sy = (i * 53) % viewH;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Distant mountains (parallax)
  ctx.fillStyle = hsl(hue, 40, 10, 0.6);
  const mtnOffset = s.camX * 0.3;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  for (let i = 0; i <= 8; i++) {
    const mx = (i * viewW / 8 - mtnOffset % (viewW / 4)) ;
    const my = viewH * 0.6 + Math.sin(i * 1.7) * 60;
    ctx.lineTo(mx, my);
  }
  ctx.lineTo(viewW, viewH);
  ctx.fill();

  // Pulse overlay on background based on danger / state
  if (s.player.shield > 0) {
    ctx.fillStyle = `rgba(0, 200, 255, ${0.06 + Math.sin(s.bgPulse * 8) * 0.04})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  if (s.player.slowmo > 0) {
    ctx.fillStyle = `rgba(150, 100, 255, ${0.10 + Math.sin(s.bgPulse * 4) * 0.05})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

// ---- Render the tile grid ----
function renderTiles(ctx: CanvasRenderingContext2D, s: EngineState) {
  const lvl = s.level;
  const startX = Math.max(0, Math.floor(s.camX / TILE));
  const endX = Math.min(lvl.widthTiles, Math.ceil((s.camX + ctx.canvas.width) / TILE));
  const startY = Math.max(0, Math.floor(s.camY / TILE));
  const endY = Math.min(lvl.heightTiles, Math.ceil((s.camY + ctx.canvas.height) / TILE));

  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = lvl.tiles[ty][tx];
      if (t === 0) continue;
      const x = tx * TILE - s.camX;
      const y = ty * TILE - s.camY;
      const hue = lvl.bgHue;
      switch (t) {
        case 1: { // solid
          // Dark base
          px(ctx, x, y, TILE, TILE, hsl(hue, 30, 25));
          // Top highlight
          px(ctx, x, y, TILE, 4, hsl(hue, 35, 35));
          // Brick lines
          ctx.fillStyle = hsl(hue, 25, 18);
          ctx.fillRect(x, y + TILE - 2, TILE, 2);
          ctx.fillRect(x + TILE - 2, y, 2, TILE);
          // Texture dots
          ctx.fillStyle = hsl(hue, 30, 30, 0.6);
          ctx.fillRect(x + 4, y + 8, 2, 2);
          ctx.fillRect(x + 14, y + 16, 2, 2);
          break;
        }
        case 2: { // platform
          px(ctx, x, y, TILE, 6, hsl(hue, 50, 50));
          px(ctx, x, y + 6, TILE, 2, hsl(hue, 40, 30));
          break;
        }
        case 4: { // goal - flag/portal
          // Portal frame
          px(ctx, x, y, TILE, TILE, '#1a0d2e');
          // Glowing interior
          const pulse = Math.sin(s.bgPulse * 4) * 0.3 + 0.7;
          const g = ctx.createLinearGradient(x, y, x, y + TILE);
          g.addColorStop(0, `rgba(255, 220, 80, ${pulse})`);
          g.addColorStop(1, `rgba(255, 100, 50, ${pulse * 0.8})`);
          ctx.fillStyle = g;
          ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
          // Sparkles
          ctx.fillStyle = '#fff';
          ctx.fillRect(x + 6 + Math.sin(s.bgPulse * 5) * 3, y + 8, 2, 2);
          ctx.fillRect(x + TILE - 10, y + 14 + Math.cos(s.bgPulse * 4) * 2, 2, 2);
          break;
        }
        case 5: { // checkpoint - flag
          px(ctx, x, y, TILE, TILE, hsl(hue, 30, 25));
          px(ctx, x + 4, y - 2, 2, TILE + 4, '#cccccc');
          const wave = Math.sin(s.bgPulse * 6) * 2;
          ctx.fillStyle = '#33ff66';
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 2);
          ctx.lineTo(x + 18 + wave, y + 6);
          ctx.lineTo(x + 6, y + 10);
          ctx.fill();
          break;
        }
      }
    }
  }
}

// ---- Render traps ----
function renderTraps(ctx: CanvasRenderingContext2D, s: EngineState) {
  for (const tr of s.level.traps) {
    if (tr.x < -1000) continue;
    const x = tr.x - s.camX;
    const y = tr.y - s.camY;
    renderTrap(ctx, tr, x, y, s);
  }
}

function renderTrap(ctx: CanvasRenderingContext2D, tr: TrapEntity, x: number, y: number, s: EngineState) {
  switch (tr.type) {
    case 'spike_up': {
      // Triangular spikes on ground
      ctx.fillStyle = '#ddd';
      const n = 3;
      const w = tr.w / n;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * w, y + tr.h);
        ctx.lineTo(x + i * w + w / 2, y + 2);
        ctx.lineTo(x + (i + 1) * w, y + tr.h);
        ctx.fill();
      }
      // Base
      px(ctx, x, y + tr.h - 3, tr.w, 3, '#888');
      break;
    }
    case 'spike_down': {
      ctx.fillStyle = '#ddd';
      const n = 3;
      const w = tr.w / n;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * w, y);
        ctx.lineTo(x + i * w + w / 2, y + tr.h - 2);
        ctx.lineTo(x + (i + 1) * w, y);
        ctx.fill();
      }
      px(ctx, x, y, tr.w, 3, '#888');
      break;
    }
    case 'spike_hidden': {
      // Show as ground until triggered, then spikes emerge
      const offset = tr.data?.offset ?? 0;
      if (!tr.triggered) {
        // Hidden — looks like normal ground
        px(ctx, x, y, tr.w, tr.h, hsl(s.level.bgHue, 30, 25));
        px(ctx, x, y, tr.w, 4, hsl(s.level.bgHue, 35, 35));
        // Subtle marker (only visible at very close inspection)
        px(ctx, x + tr.w / 2 - 1, y + tr.h - 6, 2, 4, 'rgba(255,0,0,0.3)');
      } else {
        // Spikes emerging
        const emergeY = y + tr.h * (1 - offset);
        ctx.fillStyle = '#ff3344';
        const n = 3;
        const w = tr.w / n;
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * w, y + tr.h);
          ctx.lineTo(x + i * w + w / 2, emergeY + 2);
          ctx.lineTo(x + (i + 1) * w, y + tr.h);
          ctx.fill();
        }
        px(ctx, x, y + tr.h - 3, tr.w, 3, '#661122');
      }
      break;
    }
    case 'spike_moving_h':
    case 'spike_moving_v': {
      // Red spikes (more dangerous looking)
      ctx.fillStyle = '#ff5566';
      const n = 3;
      const w = tr.w / n;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * w, y + tr.h);
        ctx.lineTo(x + i * w + w / 2, y + 2);
        ctx.lineTo(x + (i + 1) * w, y + tr.h);
        ctx.fill();
      }
      px(ctx, x, y + tr.h - 3, tr.w, 3, '#882233');
      // Motion trail
      ctx.fillStyle = 'rgba(255, 100, 100, 0.3)';
      ctx.fillRect(x - (tr.vx ?? 0) * 0.05, y + tr.h - 4, tr.w, 1);
      break;
    }
    case 'saw':
    case 'saw_moving': {
      // Rotating saw
      const cx = x + tr.w / 2;
      const cy = y + tr.h / 2;
      const r = tr.w / 2;
      const rot = (tr.t ?? 0) * 8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      // Saw teeth
      ctx.fillStyle = '#ccc';
      const teeth = 10;
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
        ctx.lineTo(Math.cos(a + 0.15) * r, Math.sin(a + 0.15) * r);
        ctx.lineTo(Math.cos(a + 0.3) * r * 0.7, Math.sin(a + 0.3) * r * 0.7);
        ctx.fill();
      }
      // Hub
      ctx.fillStyle = '#666';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#333';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'arrow': {
      // Arrow shooter (a bow/launcher icon)
      px(ctx, x, y, tr.w, tr.h, '#4a3520');
      px(ctx, x + 4, y + 2, tr.w - 8, tr.h - 4, '#8b5a2b');
      // Bow string
      ctx.strokeStyle = '#ddd';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 2);
      ctx.lineTo(x + tr.w / 2, y + tr.h / 2 + 4);
      ctx.lineTo(x + tr.w - 4, y + 2);
      ctx.stroke();
      break;
    }
    case 'falling_block': {
      // Spiky block falling
      px(ctx, x, y, tr.w, tr.h, '#553333');
      px(ctx, x, y, tr.w, 4, '#774444');
      // Spikes underneath
      ctx.fillStyle = '#ddd';
      const n = 3;
      const w = tr.w / n;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * w, y + tr.h);
        ctx.lineTo(x + i * w + w / 2, y + tr.h + 6);
        ctx.lineTo(x + (i + 1) * w, y + tr.h);
        ctx.fill();
      }
      // Warning indicator before trigger
      if (!tr.triggered) {
        const blink = Math.sin((tr.t ?? 0) * 8) > 0;
        if (blink) {
          ctx.fillStyle = 'rgba(255, 50, 50, 0.4)';
          ctx.fillRect(x, y + tr.h + 8, tr.w, tr.w);
        }
      }
      break;
    }
    case 'fake_platform': {
      // Looks identical to a normal platform
      px(ctx, x, y, tr.w, tr.h, hsl(s.level.bgHue, 50, 50));
      px(ctx, x, y + tr.h - 2, tr.w, 2, hsl(s.level.bgHue, 40, 30));
      // When triggered, blink
      if (tr.triggered) {
        const blink = Math.sin((tr.t ?? 0) * 30) > 0;
        if (blink) {
          ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
          ctx.fillRect(x, y, tr.w, tr.h);
        }
      }
      break;
    }
    case 'lava': {
      // Animated lava
      const t = s.bgPulse;
      const g = ctx.createLinearGradient(x, y, x, y + tr.h);
      g.addColorStop(0, '#ffaa00');
      g.addColorStop(0.5, '#ff5500');
      g.addColorStop(1, '#aa1100');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, tr.w, tr.h);
      // Bubbles
      ctx.fillStyle = '#ffdd66';
      ctx.beginPath();
      ctx.arc(x + tr.w * 0.3, y + tr.h * 0.3 + Math.sin(t * 3) * 2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + tr.w * 0.7, y + tr.h * 0.5 + Math.cos(t * 4) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bouncer': {
      // Walking enemy — purple slime
      px(ctx, x, y + tr.h * 0.4, tr.w, tr.h * 0.6, '#9933cc');
      px(ctx, x + tr.w * 0.1, y + tr.h * 0.3, tr.w * 0.8, tr.h * 0.3, '#aa44dd');
      // Eyes
      px(ctx, x + tr.w * 0.25, y + tr.h * 0.5, 3, 3, '#fff');
      px(ctx, x + tr.w * 0.6, y + tr.h * 0.5, 3, 3, '#fff');
      px(ctx, x + tr.w * 0.27 + ((tr.vx ?? 0) > 0 ? 1 : 0), y + tr.h * 0.5 + 1, 1, 1, '#000');
      px(ctx, x + tr.w * 0.62 + ((tr.vx ?? 0) > 0 ? 1 : 0), y + tr.h * 0.5 + 1, 1, 1, '#000');
      // Frown
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + tr.w * 0.35, y + tr.h * 0.75);
      ctx.lineTo(x + tr.w * 0.5, y + tr.h * 0.7);
      ctx.lineTo(x + tr.w * 0.65, y + tr.h * 0.75);
      ctx.stroke();
      break;
    }
    case 'flyer': {
      // Flying enemy — bat-like
      const flap = Math.sin((tr.t ?? 0) * 12) * 4;
      ctx.fillStyle = '#330044';
      // Body
      ctx.beginPath();
      ctx.arc(x + tr.w / 2, y + tr.h / 2, tr.w / 3, 0, Math.PI * 2);
      ctx.fill();
      // Wings
      ctx.beginPath();
      ctx.moveTo(x + tr.w / 2, y + tr.h / 2);
      ctx.lineTo(x, y + tr.h / 2 - flap);
      ctx.lineTo(x + tr.w * 0.3, y + tr.h / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + tr.w / 2, y + tr.h / 2);
      ctx.lineTo(x + tr.w, y + tr.h / 2 - flap);
      ctx.lineTo(x + tr.w * 0.7, y + tr.h / 2);
      ctx.fill();
      // Eyes
      px(ctx, x + tr.w * 0.4, y + tr.h * 0.4, 2, 2, '#ff0000');
      px(ctx, x + tr.w * 0.55, y + tr.h * 0.4, 2, 2, '#ff0000');
      break;
    }
    case 'laser': {
      const phase = tr.data?.phase ?? 0;
      // Emitters at both ends (always visible)
      px(ctx, x, y - 6, 6, 16, '#440044');
      px(ctx, x + tr.w - 6, y - 6, 6, 16, '#440044');
      if (phase === 1) {
        // Active beam
        const intensity = Math.min(1, (tr.t ?? 0) * 4);
        ctx.fillStyle = `rgba(255, 0, 100, ${0.5 + intensity * 0.5})`;
        ctx.fillRect(x + 6, y - 2, tr.w - 12, 8);
        ctx.fillStyle = `rgba(255, 200, 200, ${intensity})`;
        ctx.fillRect(x + 6, y, tr.w - 12, 4);
      } else if (phase === 2) {
        // WARNING phase — dashed blinking line preview along the future beam path,
        // plus a pulsing orange glow at both emitters. The engine also emits
        // rising orange sparks at the emitter points.
        const blink = Math.sin((tr.t ?? 0) * 22) > 0;
        if (blink) {
          ctx.fillStyle = 'rgba(255, 100, 100, 0.45)';
          const dashLen = 8;
          const gapLen = 6;
          for (let dx = 6; dx < tr.w - 6; dx += dashLen + gapLen) {
            const segW = Math.min(dashLen, tr.w - 6 - dx);
            if (segW > 0) ctx.fillRect(x + dx, y, segW, 2);
          }
        }
        // Pulsing warning glow at emitters
        const glow = 4 + Math.sin((tr.t ?? 0) * 15) * 2;
        ctx.fillStyle = 'rgba(255, 200, 50, 0.7)';
        ctx.beginPath();
        ctx.arc(x + 3, y + 2, glow, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + tr.w - 3, y + 2, glow, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Level-placed laser idle phase — warning blink in the last 0.5s before firing
        const timeToFire = (tr.data?.interval ?? 2) - (tr.t ?? 0);
        if (timeToFire < 0.5 && timeToFire > 0) {
          const blink = Math.sin((tr.t ?? 0) * 30) > 0;
          if (blink) {
            ctx.fillStyle = 'rgba(255, 100, 100, 0.3)';
            ctx.fillRect(x + 6, y, tr.w - 12, 4);
          }
        }
      }
      break;
    }
    case 'crusher': {
      // Big spiky block from ceiling
      px(ctx, x, y, tr.w, tr.h, '#444');
      px(ctx, x, y, tr.w, 4, '#666');
      px(ctx, x + 2, y + 4, tr.w - 4, tr.h - 8, '#555');
      // Spikes on bottom
      ctx.fillStyle = '#ddd';
      const n = 3;
      const w = tr.w / n;
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * w, y + tr.h);
        ctx.lineTo(x + i * w + w / 2, y + tr.h + 6);
        ctx.lineTo(x + (i + 1) * w, y + tr.h);
        ctx.fill();
      }
      // Warning indicator on ground
      const phase = tr.data?.phase ?? 0;
      if (phase === 0) {
        const timeToSmash = (tr.data?.interval ?? 2) - (tr.t ?? 0);
        if (timeToSmash < 0.6 && timeToSmash > 0) {
          const blink = Math.sin((tr.t ?? 0) * 30) > 0;
          if (blink) {
            ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
            ctx.fillRect(x - 2, (tr.pathMaxY ?? y) - 2, tr.w + 4, 4);
          }
        }
      }
      break;
    }
    case 'tnt': {
      // TNT barrel
      px(ctx, x, y, tr.w, tr.h, '#aa2200');
      px(ctx, x, y, tr.w, 4, '#cc3300');
      px(ctx, x + 2, y + 6, tr.w - 4, 2, '#000');
      px(ctx, x + 2, y + 10, tr.w - 4, 2, '#000');
      // "TNT" label
      ctx.fillStyle = '#fff';
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', x + tr.w / 2, y + tr.h - 4);
      // Fuse with blinking spark
      px(ctx, x + tr.w / 2 - 1, y - 4, 2, 4, '#666');
      if (tr.triggered) {
        const spark = Math.sin((tr.t ?? 0) * 30) > 0;
        if (spark) {
          px(ctx, x + tr.w / 2 - 2, y - 6, 4, 4, '#ffcc00');
          px(ctx, x + tr.w / 2 - 1, y - 5, 2, 2, '#fff');
        }
      } else {
        // Subtle indicator
        const blink = Math.sin((tr.t ?? 0) * 4) > 0;
        if (blink) {
          px(ctx, x + tr.w / 2 - 1, y - 6, 2, 2, '#ff6600');
        }
      }
      break;
    }
    case 'ice': {
      // Slippery floor — bluish translucent overlay
      px(ctx, x, y, tr.w, tr.h, 'rgba(150, 220, 255, 0.6)');
      px(ctx, x, y, tr.w, 1, 'rgba(255, 255, 255, 0.8)');
      // Sparkles
      const t = s.bgPulse;
      px(ctx, x + tr.w * 0.3, y + 1 + Math.sin(t * 5) * 0.5, 1, 1, '#fff');
      px(ctx, x + tr.w * 0.7, y + 2 + Math.cos(t * 6) * 0.5, 1, 1, '#fff');
      break;
    }
  }
}

// ---- Render bonuses ----
function renderBonuses(ctx: CanvasRenderingContext2D, s: EngineState) {
  for (const b of s.level.bonuses) {
    if (b.collected) continue;
    b.t = (b.t ?? 0) + 0.016;
    const x = b.x - s.camX;
    const y = b.y - s.camY + Math.sin((b.t ?? 0) * 3) * 2;
    renderBonus(ctx, b, x, y);
  }
}

function renderBonus(ctx: CanvasRenderingContext2D, b: BonusEntity, x: number, y: number) {
  switch (b.type) {
    case 'coin': {
      // Coin: yellow circle with shine
      ctx.fillStyle = '#ffcc33';
      ctx.beginPath();
      ctx.arc(x + b.w / 2, y + b.h / 2, b.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe680';
      ctx.beginPath();
      ctx.arc(x + b.w / 2 - 2, y + b.h / 2 - 2, b.w / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#aa7700';
      ctx.fillRect(x + b.w / 2 - 1, y + b.h / 2 - 3, 2, 6);
      break;
    }
    case 'gem': {
      // Diamond shape
      ctx.fillStyle = '#33ffcc';
      ctx.beginPath();
      ctx.moveTo(x + b.w / 2, y);
      ctx.lineTo(x + b.w, y + b.h / 2);
      ctx.lineTo(x + b.w / 2, y + b.h);
      ctx.lineTo(x, y + b.h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#aaffee';
      ctx.beginPath();
      ctx.moveTo(x + b.w / 2, y);
      ctx.lineTo(x + b.w * 0.75, y + b.h / 2);
      ctx.lineTo(x + b.w / 2, y + b.h / 2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'heart': {
      ctx.fillStyle = '#ff3366';
      ctx.beginPath();
      ctx.arc(x + b.w * 0.3, y + b.h * 0.35, b.w * 0.3, 0, Math.PI * 2);
      ctx.arc(x + b.w * 0.7, y + b.h * 0.35, b.w * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + b.w * 0.05, y + b.h * 0.45);
      ctx.lineTo(x + b.w * 0.5, y + b.h);
      ctx.lineTo(x + b.w * 0.95, y + b.h * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff88aa';
      ctx.beginPath();
      ctx.arc(x + b.w * 0.3, y + b.h * 0.3, b.w * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shield': {
      // Shield shape
      ctx.fillStyle = '#00aaff';
      ctx.beginPath();
      ctx.moveTo(x + b.w / 2, y);
      ctx.lineTo(x + b.w, y + b.h * 0.2);
      ctx.lineTo(x + b.w, y + b.h * 0.6);
      ctx.lineTo(x + b.w / 2, y + b.h);
      ctx.lineTo(x, y + b.h * 0.6);
      ctx.lineTo(x, y + b.h * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#88ddff';
      ctx.fillRect(x + b.w * 0.4, y + b.h * 0.3, b.w * 0.2, b.h * 0.5);
      ctx.fillRect(x + b.w * 0.25, y + b.h * 0.45, b.w * 0.5, b.h * 0.15);
      break;
    }
    case 'slowmo': {
      // Clock icon
      ctx.fillStyle = '#9966ff';
      ctx.beginPath();
      ctx.arc(x + b.w / 2, y + b.h / 2, b.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + b.w / 2 - 1, y + b.h * 0.2, 2, b.h * 0.35);
      ctx.fillRect(x + b.w / 2, y + b.h / 2 - 1, b.w * 0.3, 2);
      break;
    }
    case 'doublejump': {
      // Up arrows
      ctx.fillStyle = '#66ff99';
      ctx.beginPath();
      ctx.moveTo(x + b.w / 2, y);
      ctx.lineTo(x + b.w, y + b.h / 2);
      ctx.lineTo(x + b.w * 0.7, y + b.h / 2);
      ctx.lineTo(x + b.w * 0.7, y + b.h);
      ctx.lineTo(x + b.w * 0.3, y + b.h);
      ctx.lineTo(x + b.w * 0.3, y + b.h / 2);
      ctx.lineTo(x, y + b.h / 2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'speed': {
      // Lightning bolt
      ctx.fillStyle = '#ffaa33';
      ctx.beginPath();
      ctx.moveTo(x + b.w * 0.6, y);
      ctx.lineTo(x + b.w * 0.2, y + b.h * 0.5);
      ctx.lineTo(x + b.w * 0.45, y + b.h * 0.5);
      ctx.lineTo(x + b.w * 0.3, y + b.h);
      ctx.lineTo(x + b.w * 0.8, y + b.h * 0.4);
      ctx.lineTo(x + b.w * 0.55, y + b.h * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'magnet': {
      // Horseshoe magnet
      ctx.strokeStyle = '#ff3399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + b.w / 2, y + b.h / 2, b.w * 0.35, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#ff3399';
      ctx.fillRect(x + b.w * 0.15, y + b.h * 0.45, 3, b.h * 0.4);
      ctx.fillRect(x + b.w * 0.7, y + b.h * 0.45, 3, b.h * 0.4);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + b.w * 0.13, y + b.h * 0.8, 5, 3);
      ctx.fillRect(x + b.w * 0.68, y + b.h * 0.8, 5, 3);
      break;
    }
    case 'key': {
      ctx.fillStyle = '#ffdd33';
      ctx.beginPath();
      ctx.arc(x + b.w * 0.3, y + b.h / 2, b.w * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + b.w * 0.4, y + b.h * 0.4, b.w * 0.6, b.h * 0.2);
      ctx.fillRect(x + b.w * 0.8, y + b.h * 0.4, b.h * 0.15, b.h * 0.4);
      ctx.fillStyle = '#aa8800';
      ctx.beginPath();
      ctx.arc(x + b.w * 0.3, y + b.h / 2, b.w * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

// ---- Render player ----
function renderPlayer(ctx: CanvasRenderingContext2D, s: EngineState, _playerColor: string) {
  const p = s.player;
  const skin = getSkin(s.skinId);
  const playerColor = skin.color;
  const hatColor = skin.hatColor;
  const x = p.x - s.camX;
  const y = p.y - s.camY;

  if (!p.alive) {
    // Death animation: spin and fade
    const t = Math.min(1, p.deathT / 0.8);
    ctx.save();
    ctx.translate(x + p.w / 2, y + p.h / 2);
    ctx.rotate(t * Math.PI * 4);
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = playerColor;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
    return;
  }

  // Flicker when invincible
  if (p.invincible > 0 && Math.floor(p.invincible * 20) % 2 === 0) {
    return;
  }

  // Shield aura
  if (p.shield > 0) {
    ctx.fillStyle = `rgba(0, 200, 255, ${0.2 + Math.sin(s.bgPulse * 8) * 0.1})`;
    ctx.beginPath();
    ctx.arc(x + p.w / 2, y + p.h / 2, p.w * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed boost trail
  if (p.speedBoost > 0 && Math.abs(p.vx) > 50) {
    ctx.fillStyle = 'rgba(255, 170, 51, 0.4)';
    for (let i = 1; i <= 3; i++) {
      ctx.fillRect(x - p.vx * 0.012 * i, y + 2, p.w, p.h - 4);
    }
  }
  // Magnet aura
  if (p.magnet > 0) {
    ctx.strokeStyle = `rgba(255, 102, 255, ${0.4 + Math.sin(s.bgPulse * 6) * 0.2})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + p.w / 2, y + p.h / 2, p.w * 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body
  px(ctx, x + 2, y + 10, p.w - 4, p.h - 10, playerColor);
  // Head
  px(ctx, x + 3, y, p.w - 6, 10, '#ffcc99');
  // Hat / hair (skin-colored)
  px(ctx, x + 2, y - 1, p.w - 4, 3, hatColor);
  // Eye
  px(ctx, p.facing > 0 ? x + p.w - 6 : x + 4, y + 4, 2, 2, '#000');
  // Legs
  const walking = Math.abs(p.vx) > 30 && p.onGround;
  const legPhase = Math.floor((s.bgPulse * 10) % 2);
  if (walking) {
    if (legPhase === 0) {
      px(ctx, x + 3, y + p.h - 4, 5, 4, '#222');
      px(ctx, x + p.w - 8, y + p.h - 2, 5, 2, '#222');
    } else {
      px(ctx, x + 3, y + p.h - 2, 5, 2, '#222');
      px(ctx, x + p.w - 8, y + p.h - 4, 5, 4, '#222');
    }
  } else {
    px(ctx, x + 3, y + p.h - 4, 5, 4, '#222');
    px(ctx, x + p.w - 8, y + p.h - 4, 5, 4, '#222');
  }
  // Belt
  px(ctx, x + 2, y + 14, p.w - 4, 2, hatColor);

  // Permanent double-jump indicator (skin ability)
  if (skin.permanentDoubleJump) {
    px(ctx, x + p.w - 3, y + 2, 2, 2, '#66ff99');
  }
}

// ---- Render particles ----
function renderParticles(ctx: CanvasRenderingContext2D, s: EngineState) {
  for (const p of s.particles) {
    const x = p.x - s.camX;
    const y = p.y - s.camY;
    const a = p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = p.color;
    ctx.fillRect(x, y, p.size, p.size);
  }
  // Boss projectiles (red, larger)
  for (const p of s.bossProjectiles) {
    const x = p.x - s.camX;
    const y = p.y - s.camY;
    const a = p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = a * 0.7;
    ctx.beginPath();
    ctx.arc(x, y, p.size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- Render hunter (Jäger) ----
function renderHunter(ctx: CanvasRenderingContext2D, s: EngineState) {
  if (!s.hunter) return;
  const h = s.hunter;
  const x = h.x - s.camX;
  const y = h.y - s.camY;

  // Pulsing dark-red aura when active
  if (h.active) {
    const pulse = 0.3 + Math.sin(h.t * 12) * 0.15;
    ctx.fillStyle = `rgba(255, 0, 0, ${pulse})`;
    ctx.beginPath();
    ctx.arc(x + h.w / 2, y + h.h / 2, h.w * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body — dark hooded figure
  px(ctx, x + 2, y + 4, h.w - 4, h.h - 4, '#220000');
  // Hood
  px(ctx, x + 1, y, h.w - 2, 6, '#440000');
  px(ctx, x, y + 2, 2, 4, '#440000');
  px(ctx, x + h.w - 2, y + 2, 2, 4, '#440000');
  // Glowing red eyes
  px(ctx, x + 4, y + 4, 2, 2, '#ff0000');
  px(ctx, x + h.w - 6, y + 4, 2, 2, '#ff0000');
  // Skull face below hood
  px(ctx, x + 4, y + 7, h.w - 8, 4, '#cccccc');
  // Teeth
  px(ctx, x + 5, y + 8, 1, 2, '#000');
  px(ctx, x + 7, y + 8, 1, 2, '#000');
  px(ctx, x + 9, y + 8, 1, 2, '#000');
  px(ctx, x + 11, y + 8, 1, 2, '#000');
  px(ctx, x + 13, y + 8, 1, 2, '#000');
  px(ctx, x + 15, y + 8, 1, 2, '#000');
  // Legs
  px(ctx, x + 3, y + h.h - 3, 4, 3, '#220000');
  px(ctx, x + h.w - 7, y + h.h - 3, 4, 3, '#220000');
  // Scythe (glowing red)
  ctx.strokeStyle = '#ff3333';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + h.w - 2, y - 2);
  ctx.lineTo(x + h.w + 2, y - 6);
  ctx.stroke();
  ctx.fillStyle = '#ff3333';
  ctx.beginPath();
  ctx.arc(x + h.w + 1, y - 6, 3, Math.PI, Math.PI * 1.5);
  ctx.stroke();
}

// ---- Render boss ----
function renderBoss(ctx: CanvasRenderingContext2D, s: EngineState) {
  if (!s.boss) return;
  const b = s.boss;
  const x = b.x - s.camX;
  const y = b.y - s.camY;

  // Enraged aura
  if (b.enraged) {
    const pulse = 0.3 + Math.sin(b.t * 16) * 0.2;
    ctx.fillStyle = `rgba(255, 0, 0, ${pulse})`;
    ctx.beginPath();
    ctx.arc(x + b.w / 2, y + b.h / 2, b.w, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boss body — large menacing creature
  const tier = b.tier;
  const bodyHue = 0 + tier * 20;
  ctx.fillStyle = `hsl(${bodyHue}, 70%, 30%)`;
  ctx.fillRect(x, y, b.w, b.h);
  ctx.fillStyle = `hsl(${bodyHue}, 70%, 45%)`;
  ctx.fillRect(x + 4, y + 4, b.w - 8, b.h / 2);
  // Spikes on top
  ctx.fillStyle = '#ddd';
  const nSpikes = 4;
  for (let i = 0; i < nSpikes; i++) {
    const sx = x + (i + 0.5) * (b.w / nSpikes);
    ctx.beginPath();
    ctx.moveTo(sx - 3, y);
    ctx.lineTo(sx, y - 6);
    ctx.lineTo(sx + 3, y);
    ctx.fill();
  }
  // Eyes (glowing red, more for higher tiers)
  const nEyes = Math.min(4, 1 + Math.floor(tier / 2));
  ctx.fillStyle = '#ff0000';
  for (let i = 0; i < nEyes; i++) {
    const ex = x + (i + 0.5) * (b.w / nEyes);
    ctx.beginPath();
    ctx.arc(ex, y + b.h / 3, 3, 0, Math.PI * 2);
    ctx.fill();
    // Pupil
    ctx.fillStyle = '#fff';
    ctx.fillRect(ex - 1, y + b.h / 3 - 1, 2, 2);
    ctx.fillStyle = '#ff0000';
  }
  // Mouth with teeth
  ctx.fillStyle = '#000';
  ctx.fillRect(x + 4, y + b.h * 0.6, b.w - 8, b.h * 0.25);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 6 + i * (b.w - 12) / 5, y + b.h * 0.6);
    ctx.lineTo(x + 6 + i * (b.w - 12) / 5 + 2, y + b.h * 0.6 + 4);
    ctx.lineTo(x + 6 + i * (b.w - 12) / 5 + 4, y + b.h * 0.6);
    ctx.fill();
  }
  // Tier badge (number)
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 10px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`T${tier}`, x + b.w / 2, y - 14);

  // HP bar above boss
  const barW = b.w;
  const barH = 4;
  const barY = y - 6;
  ctx.fillStyle = '#000';
  ctx.fillRect(x, barY, barW, barH);
  ctx.fillStyle = b.enraged ? '#ff3300' : '#ff6600';
  ctx.fillRect(x, barY, barW * (b.hp / b.maxHp), barH);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, barY, barW, barH);
}

// ---- Render HUD inside canvas (NO lives, with hunter countdown + boss info) ----
function renderHUD(ctx: CanvasRenderingContext2D, s: EngineState, viewW: number, timeLeft: number) {
  ctx.save();
  // Top bar background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, viewW, 36);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 36);
  ctx.lineTo(viewW, 36);
  ctx.stroke();

  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textBaseline = 'middle';

  // Level
  ctx.fillStyle = s.level.isBossLevel ? '#ff6644' : '#ffe066';
  ctx.textAlign = 'left';
  const bossTag = s.level.isBossLevel ? ` [BOSS T${s.level.bossTier ?? 1}]` : '';
  ctx.fillText(`LV ${String(s.level.index + 1).padStart(2, '0')}/99${bossTag}`, 8, 18);

  // Score
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(`SCORE ${s.score}`, viewW / 2, 18);

  // Coins collected (drawn coin icon + count, since the 🪙 emoji isn't
  // reliably rendered by canvas text).
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffcc33';
  const coinCount = s.coinsThisLevel;
  // Draw a small coin icon (circle with $-shaped notch) just left of the number.
  const coinText = `${coinCount}`;
  const coinTextW = ctx.measureText(coinText).width;
  const coinIconX = viewW - 8 - coinTextW - 14;
  const coinIconY = 18;
  ctx.fillStyle = '#ffcc33';
  ctx.beginPath();
  ctx.arc(coinIconX, coinIconY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe680';
  ctx.beginPath();
  ctx.arc(coinIconX - 2, coinIconY - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#aa7700';
  ctx.fillRect(coinIconX - 1, coinIconY - 4, 2, 8);
  // Draw the count itself
  ctx.fillStyle = '#ffcc33';
  ctx.fillText(coinText, viewW - 8, 18);

  // Time bar (yellow → orange → red as time runs out)
  const timePct = Math.max(0, Math.min(1, timeLeft / s.level.timeLimit));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(0, 36, viewW, 4);
  ctx.fillStyle = timePct > 0.3 ? '#33ff66' : timePct > 0.15 ? '#ffaa33' : '#ff3344';
  ctx.fillRect(0, 36, viewW * timePct, 4);

  // Hunter warning countdown
  if (s.hunterWarning > 0) {
    const sec = Math.ceil(s.hunterWarning);
    const blink = Math.floor(s.hunterWarning * 4) % 2 === 0;
    if (blink) {
      ctx.fillStyle = 'rgba(80, 0, 0, 0.7)';
      ctx.fillRect(0, 44, viewW, 22);
      ctx.fillStyle = '#ff3344';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`⚠ JÄGER ERSCHEINT IN ${sec} SEKUNDE${sec === 1 ? '' : 'N'}! ⚠`, viewW / 2, 55);
    }
  }

  // Hunter active warning
  if (s.hunter && s.hunter.active) {
    ctx.fillStyle = '#ff0000';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    const pulse = 0.5 + Math.sin(s.hunter.t * 12) * 0.5;
    ctx.globalAlpha = 0.6 + pulse * 0.4;
    ctx.fillText('🔴 JÄGER IST UNTERWEGS — LAUF! 🔴', viewW / 2, 48);
    ctx.globalAlpha = 1;
  }

  // Power-up indicators (right side under HUD)
  let py = 70;
  if (s.player.shield > 0) {
    ctx.fillStyle = '#00ccff';
    ctx.textAlign = 'right';
    ctx.fillText(`🛡 ${s.player.shield.toFixed(1)}s`, viewW - 8, py);
    py += 16;
  }
  if (s.player.slowmo > 0) {
    ctx.fillStyle = '#9966ff';
    ctx.textAlign = 'right';
    ctx.fillText(`◐ ${s.player.slowmo.toFixed(1)}s`, viewW - 8, py);
    py += 16;
  }
  if (s.player.speedBoost > 0) {
    ctx.fillStyle = '#ffaa33';
    ctx.textAlign = 'right';
    ctx.fillText(`⚡ ${s.player.speedBoost.toFixed(1)}s`, viewW - 8, py);
    py += 16;
  }
  if (s.player.magnet > 0) {
    ctx.fillStyle = '#ff66ff';
    ctx.textAlign = 'right';
    ctx.fillText(`🧲 ${s.player.magnet.toFixed(1)}s`, viewW - 8, py);
    py += 16;
  }
  if (s.player.maxJumps === 2) {
    ctx.fillStyle = '#66ff99';
    ctx.textAlign = 'right';
    ctx.fillText('⇧⇧ Double Jump', viewW - 8, py);
    py += 16;
  }

  ctx.restore();
}

// ---- Master render function ----
export function render(
  ctx: CanvasRenderingContext2D,
  s: EngineState,
  viewW: number,
  viewH: number,
  playerColor: string,
  timeLeft: number,
  showHitboxes: boolean,
) {
  // Camera shake offset
  let shakeX = 0, shakeY = 0;
  if (s.shake > 0) {
    shakeX = (Math.random() - 0.5) * s.shake;
    shakeY = (Math.random() - 0.5) * s.shake;
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);

  renderBackground(ctx, s, viewW, viewH);
  renderTiles(ctx, s);
  renderTraps(ctx, s);
  renderBonuses(ctx, s);
  if (s.boss) renderBoss(ctx, s);
  renderPlayer(ctx, s, playerColor);
  if (s.hunter) renderHunter(ctx, s);
  renderParticles(ctx, s);

  ctx.restore();

  // Flash overlay
  if (s.flash.t > 0) {
    ctx.fillStyle = s.flash.color;
    ctx.globalAlpha = Math.min(0.7, s.flash.t * 3);
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.globalAlpha = 1;
  }

  // Hitbox debug
  if (showHitboxes) {
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 1;
    const p = s.player;
    ctx.strokeRect(p.x - s.camX, p.y - s.camY, p.w, p.h);
    for (const tr of s.level.traps) {
      if (tr.x < -1000) continue;
      ctx.strokeStyle = '#f0f';
      ctx.strokeRect(tr.x - s.camX, tr.y - s.camY, tr.w, tr.h);
    }
  }

  renderHUD(ctx, s, viewW, timeLeft);
}
