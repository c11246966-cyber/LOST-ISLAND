import * as THREE from 'three';
import { WorldId } from '../types/game';

export const isSoftwareGl: boolean = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

export interface TextureSet {
  groundMap: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  goldMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
}

class ProceduralAssetManager {
  private cache = new Map<string, TextureSet>();
  private sharedShadowMap: THREE.CanvasTexture | null = null;
  private sharedGlowSprite: THREE.CanvasTexture | null = null;
  private sharedWaterBump: THREE.CanvasTexture | null = null;

  private makeCanvasTexture(
    size: number,
    drawFn: (ctx: CanvasRenderingContext2D, size: number) => void,
    repeatX = 1,
    repeatY = 1,
    isLinearData = false
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isLinearData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = isSoftwareGl ? 1 : 4;
    tex.needsUpdate = true;
    return tex;
  }

  public getShadowMap(): THREE.CanvasTexture {
    if (this.sharedShadowMap) return this.sharedShadowMap;
    const tex = this.makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
        grad.addColorStop(0, 'rgba(0,0,0,0.68)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
      },
      1,
      1,
      false
    );
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.sharedShadowMap = tex;
    return tex;
  }

  public getGlowSprite(): THREE.CanvasTexture {
    if (this.sharedGlowSprite) return this.sharedGlowSprite;
    const tex = this.makeCanvasTexture(
      64,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const grad = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
        grad.addColorStop(0.75, 'rgba(255,255,255,0.16)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
      },
      1,
      1,
      false
    );
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.sharedGlowSprite = tex;
    return tex;
  }

  private getWaterBump(): THREE.CanvasTexture {
    if (this.sharedWaterBump) return this.sharedWaterBump;
    const tex = this.makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 420; i++) {
          const x = (i * 53) % s;
          const y = (i * 97) % s;
          const rx = 10 + (i % 16);
          const ry = 4 + (i % 7);
          const bright = i % 2 === 0 ? 'rgba(235,235,235,0.22)' : 'rgba(30,30,30,0.22)';
          ctx.fillStyle = bright;
          for (const ox of [-s, 0, s]) {
            for (const oy of [-s, 0, s]) {
              ctx.beginPath();
              ctx.ellipse(x + ox, y + oy, rx, ry, (i % 6) * 0.25, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      },
      14,
      14,
      true
    );
    this.sharedWaterBump = tex;
    return tex;
  }

  public getWorldTextures(worldId: WorldId): TextureSet {
    const existing = this.cache.get(worldId);
    if (existing) return existing;

    const palette: Record<WorldId, { g1: string; g2: string; g3: string; s1: string; s2: string; b1: string; b2: string }> = {
      [WorldId.MYSTERY_JUNGLE]: {
        g1: '#26431f',
        g2: '#355c29',
        g3: '#4a3c29',
        s1: '#575b52',
        s2: '#3c4a38',
        b1: '#4a3222',
        b2: '#322014',
      },
      [WorldId.LOST_DESERT]: {
        g1: '#c78c48',
        g2: '#dca45d',
        g3: '#9e6731',
        s1: '#b88a55',
        s2: '#8a6239',
        b1: '#6e5034',
        b2: '#4d3520',
      },
      [WorldId.FROZEN_KINGDOM]: {
        g1: '#d2e2ee',
        g2: '#eef6fc',
        g3: '#8ba4ba',
        s1: '#64798c',
        s2: '#43586b',
        b1: '#3b4a58',
        b2: '#273440',
      },
      [WorldId.DEEP_OCEAN]: {
        g1: '#1e4a54',
        g2: '#2d6670',
        g3: '#14333b',
        s1: '#355c5e',
        s2: '#224144',
        b1: '#1b474d',
        b2: '#113035',
      },
      [WorldId.DARK_KINGDOM]: {
        g1: '#231c1f',
        g2: '#362724',
        g3: '#141012',
        s1: '#2c2529',
        s2: '#1a1618',
        b1: '#261b1c',
        b2: '#140e0f',
      },
    };

    const p = palette[worldId];

    const groundMap = this.makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = p.g1;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 1800; i++) {
          ctx.fillStyle = i % 3 === 0 ? p.g2 : p.g3;
          ctx.globalAlpha = 0.18 + (i % 5) * 0.055;
          const x = (i * 73) % s;
          const y = (i * 137) % s;
          const r = 2 + (i % 8);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle wind/soil streaks for sand dunes & turf grain
        ctx.globalAlpha = 0.14;
        for (let y = 0; y < s; y += 8) {
          ctx.fillStyle = y % 16 === 0 ? p.g2 : p.g3;
          ctx.fillRect(0, y, s, 2);
        }
        ctx.globalAlpha = 1;
      },
      22,
      22
    );

    const groundBump = this.makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 1400; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#555555';
          ctx.globalAlpha = 0.35;
          const x = (i * 73) % s;
          const y = (i * 137) % s;
          const r = 2 + (i % 6);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
      22,
      22,
      true
    );

    const stoneMap = this.makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = p.s1;
        ctx.fillRect(0, 0, s, s);
        const rows = 4;
        const cols = 4;
        const bw = s / cols;
        const bh = s / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const ox = (r % 2) * (bw * 0.5);
            const bx = (c * bw + ox) % s;
            ctx.fillStyle = (r + c) % 2 === 0 ? p.s1 : p.s2;
            ctx.fillRect(bx, r * bh, bw - 3, bh - 3);
            // Highlight bevel along top/left
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(bx + 2, r * bh + 2, bw - 7, 3);
            ctx.strokeStyle = 'rgba(0,0,0,0.42)';
            ctx.lineWidth = 3;
            ctx.strokeRect(bx, r * bh, bw - 3, bh - 3);
          }
        }
        // Subtle moss / frost / soot weathering speckles
        for (let i = 0; i < 500; i++) {
          ctx.fillStyle = p.g2;
          ctx.globalAlpha = 0.16;
          ctx.fillRect((i * 59) % s, (i * 97) % s, 3, 3);
        }
        ctx.globalAlpha = 1;
      },
      3,
      3
    );

    const stoneBump = this.makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#a0a0a0';
        ctx.fillRect(0, 0, s, s);
        const rows = 4;
        const cols = 4;
        const bw = s / cols;
        const bh = s / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const ox = (r % 2) * (bw * 0.5);
            const bx = (c * bw + ox) % s;
            ctx.fillStyle = (r + c) % 2 === 0 ? '#bcbcbc' : '#969696';
            ctx.fillRect(bx + 2, r * bh + 2, bw - 6, bh - 6);
            ctx.strokeStyle = '#303030';
            ctx.lineWidth = 4;
            ctx.strokeRect(bx, r * bh, bw - 3, bh - 3);
          }
        }
        for (let i = 0; i < 450; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#585858';
          ctx.globalAlpha = 0.28;
          ctx.fillRect((i * 61) % s, (i * 103) % s, 3, 3);
        }
        ctx.globalAlpha = 1;
      },
      3,
      3,
      true
    );

    const barkMap = this.makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = p.b1;
        ctx.fillRect(0, 0, s, s);
        for (let x = 0; x < s; x += 5) {
          ctx.fillStyle = x % 10 === 0 ? p.b2 : p.b1;
          ctx.fillRect(x, 0, 3, s);
        }
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
          ctx.fillRect((i * 29) % s, (i * 47) % s, 2, 7);
        }
      },
      2,
      2
    );

    const barkBump = this.makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let x = 0; x < s; x += 5) {
          ctx.fillStyle = x % 10 === 0 ? '#3a3a3a' : '#c2c2c2';
          ctx.fillRect(x, 0, 3, s);
        }
      },
      2,
      2,
      true
    );

    const goldMap = this.makeCanvasTexture(
      128,
      (ctx, s) => {
        const grad = ctx.createLinearGradient(0, 0, s, s);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f59e0b');
        grad.addColorStop(1, '#92400e');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
        // Ancient engraved bands
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
        ctx.lineWidth = 3;
        for (let y = 16; y < s; y += 32) {
          ctx.strokeRect(6, y, s - 12, 16);
        }
      },
      1,
      1
    );

    const set: TextureSet = {
      groundMap,
      groundBump,
      stoneMap,
      stoneBump,
      barkMap,
      barkBump,
      waterBump: this.getWaterBump(),
      goldMap,
      shadowMap: this.getShadowMap(),
      glowSprite: this.getGlowSprite(),
    };
    this.cache.set(worldId, set);
    return set;
  }
}

export const AssetManager = new ProceduralAssetManager();
