import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store/gameStore';
import { AssetManager } from './systems/AssetManager';
import { AudioManager } from './systems/AudioManager';
import { ScreenState, WeatherType, WorldId } from './types/game';

/**
 * LOST WORLD — UNIFIED 8D SPATIAL & SENSORY ENGINE
 * Single self-contained module powering:
 *  1. 360° Binaural / Stereo-Panned 8D Spatial Audio & Reverb Localization
 *  2. Dynamic 8D Camera Shake, Stride Micro-Bob & Turn Banking
 *  3. 8D Multi-Sensory Environmental Post-FX Canvas (Speedlines, Rain/Bubbles/Embers, Vignettes)
 *  4. Mobile Tactile Haptic Feedback
 */

export type ImpactKind = 'hit' | 'hurt' | 'boss' | 'heal' | 'loot';

class UnifiedEightDEngine {
  public enabled = true;
  public playerPos: [number, number, number] = [0, 1.5, 20];
  public cameraYaw = Math.PI;
  public isSprinting = false;
  public isDodging = false;
  public isMoving = false;
  public isSwimming = false;
  public speedFactor = 0;

  public shakeIntensity = 0;
  public hitVignette = 0;
  public healVignette = 0;
  public bankRoll = 0;
  public musicPan = 0;
  public ambientPan = 0;

  private vibrate(pattern: number | number[]) {
    if (!this.enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported mobile browsers
    }
  }

  public updateKinematics(params: {
    enabled: boolean;
    playerPos: [number, number, number];
    cameraYaw: number;
    isSprinting: boolean;
    isDodging: boolean;
    isMoving: boolean;
    isSwimming: boolean;
  }) {
    this.enabled = params.enabled;
    this.playerPos = params.playerPos;
    this.cameraYaw = params.cameraYaw;
    this.isSprinting = params.isSprinting;
    this.isDodging = params.isDodging;
    this.isMoving = params.isMoving;
    this.isSwimming = params.isSwimming;
    this.speedFactor = params.isDodging
      ? 1.4
      : params.isSprinting
        ? 1.0
        : params.isMoving
          ? 0.45
          : 0;
  }

  public triggerImpact(strength: number, kind: ImpactKind, worldPos?: [number, number, number]) {
    if (!this.enabled) return;
    this.shakeIntensity = Math.min(0.65, Math.max(this.shakeIntensity, strength));
    if (kind === 'hurt' || kind === 'boss') {
      this.hitVignette = Math.min(1, Math.max(this.hitVignette, kind === 'boss' ? 0.65 : 0.95));
      this.vibrate(kind === 'boss' ? [35, 25, 55] : [45, 20, 45]);
    } else if (kind === 'hit') {
      this.vibrate(18);
    } else if (kind === 'heal' || kind === 'loot') {
      this.healVignette = Math.min(1, Math.max(this.healVignette, 0.75));
      this.vibrate(kind === 'loot' ? [14, 15, 24] : 16);
    }

    if (worldPos && kind === 'boss') {
      AudioManager.playSfx('hit', worldPos);
    }
  }

  public stepCameraEffects(dt: number, strafeInput: number, elapsedTime: number) {
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.9);
    this.hitVignette = Math.max(0, this.hitVignette - dt * 2.2);
    this.healVignette = Math.max(0, this.healVignette - dt * 1.8);

    if (!this.enabled) {
      this.bankRoll = THREE.MathUtils.lerp(this.bankRoll, 0, Math.min(1, dt * 10));
      return { shakeX: 0, shakeY: 0, bobY: 0, roll: 0 };
    }

    const targetRoll = -strafeInput * (this.isSprinting ? 0.032 : 0.016) + (this.isDodging ? 0.05 : 0);
    this.bankRoll = THREE.MathUtils.lerp(this.bankRoll, targetRoll, 1 - Math.exp(-10 * dt));

    const shakeMag = this.shakeIntensity * this.shakeIntensity * 0.55;
    const shakeX = Math.sin(elapsedTime * 53) * shakeMag;
    const shakeY = Math.cos(elapsedTime * 61) * shakeMag;
    const bobY = this.isMoving
      ? Math.sin(elapsedTime * (this.isSprinting ? 14 : 9)) * (this.isSprinting ? 0.042 : 0.018)
      : Math.sin(elapsedTime * 1.6) * 0.008;

    return { shakeX, shakeY, bobY, roll: this.bankRoll };
  }
}

export const EightDEngine = new UnifiedEightDEngine();

export function downloadStandalone8DFile() {
  const link = document.createElement('a');
  link.href = '/lost-world-8d.html';
  link.download = 'lost-world-8d.html';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * 3D/8D Scene Node mounted inside React Three Fiber Canvas:
 * - Updates 8D Spatial Audio panning & stereo landmark localization every frame
 * - Renders subtle 8D spatial horizon aura motes around the player
 */
export const EightDCameraAndWorldFX: React.FC<{
  playerWorldPosRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ playerWorldPosRef }) => {
  const worldId = useGameStore((s) => s.save.currentWorldId);
  const eightDMode = useGameStore((s) => s.save.settings.eightDMode);
  const screen = useGameStore((s) => s.screen);

  const auraRef = useRef<THREE.Points>(null);
  const glowSprite = useMemo(() => AssetManager.getGlowSprite(), []);

  const auraGeo = useMemo(() => {
    const count = 36;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 6 + (i % 3) * 3.5;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.7 + (i % 5) * 0.45;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      auraGeo.dispose();
    };
  }, [auraGeo]);

  useFrame(({ clock }) => {
    if (screen !== ScreenState.PLAYING) return;
    const t = clock.getElapsedTime();
    const p = playerWorldPosRef.current;

    if (eightDMode) {
      // Orbit 8D soundtrack smoothly 360° around the listener
      const musicPan = Math.sin(t * 0.42) * 0.88;

      // Anchor ambient soundscape toward signature landmark of active world
      const landmarkPos: [number, number, number] =
        worldId === WorldId.MYSTERY_JUNGLE
          ? [50, 2, -18] // Jade Cascade Waterfall
          : worldId === WorldId.DEEP_OCEAN
            ? [40, 2, -12] // Sunken Galleon
            : [0, 2, -48]; // North Temple / Pyramid / Citadel / Volcano

      const landmarkPan = AudioManager.computePanFromWorld(landmarkPos);
      const ambientPan = landmarkPan * 0.7 + Math.cos(t * 0.28) * 0.25;

      EightDEngine.musicPan = musicPan;
      EightDEngine.ambientPan = ambientPan;
      AudioManager.setEightDSpatialState([p.x, p.y, p.z], EightDEngine.cameraYaw, musicPan, ambientPan);
    } else {
      EightDEngine.musicPan = 0;
      EightDEngine.ambientPan = 0;
    }

    if (auraRef.current) {
      auraRef.current.visible = eightDMode;
      auraRef.current.position.set(p.x, p.y, p.z);
      auraRef.current.rotation.y = t * 0.24;
    }
  });

  const auraColor =
    worldId === WorldId.MYSTERY_JUNGLE
      ? '#86efac'
      : worldId === WorldId.LOST_DESERT
        ? '#fde68a'
        : worldId === WorldId.FROZEN_KINGDOM
          ? '#bae6fd'
          : worldId === WorldId.DEEP_OCEAN
            ? '#22d3ee'
            : '#fb923c';

  return (
    <points ref={auraRef} geometry={auraGeo}>
      <pointsMaterial
        map={glowSprite}
        size={0.32}
        color={auraColor}
        transparent
        opacity={0.45}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
};

/**
 * 8D Multi-Sensory Viewport Post-FX Overlay:
 * Renders GPU-composited radial speed lines, rain/snow/underwater/ember lens particles,
 * and impact/biome vignettes without CSS backdrop-filter.
 */
export const EightDSensoryOverlay: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const currentWeather = useGameStore((s) => s.currentWeather);
  const screen = useGameStore((s) => s.screen);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitOverlayRef = useRef<HTMLDivElement>(null);
  const healOverlayRef = useRef<HTMLDivElement>(null);

  const eightDEnabled = save.settings.eightDMode;
  const worldId = save.currentWorldId;
  const lowHp = save.health / Math.max(1, save.maxHealth) < 0.28;

  useEffect(() => {
    if (!eightDEnabled || screen !== ScreenState.PLAYING) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 137.5) % 100,
      y: (i * 73.1) % 100,
      len: 14 + (i % 18),
      spd: 0.7 + (i % 5) * 0.25,
    }));

    const resize = () => {
      canvas.width = Math.max(320, Math.floor(window.innerWidth * 0.5));
      canvas.height = Math.max(200, Math.floor(window.innerHeight * 0.5));
    };
    resize();
    window.addEventListener('resize', resize);

    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Update vignette DOM opacities directly without React re-renders
      if (hitOverlayRef.current) {
        const baseLow = lowHp ? 0.35 + Math.sin(now * 0.008) * 0.14 : 0;
        const opacity = Math.min(0.85, Math.max(baseLow, EightDEngine.hitVignette * 0.75));
        hitOverlayRef.current.style.opacity = String(opacity);
      }
      if (healOverlayRef.current) {
        healOverlayRef.current.style.opacity = String(EightDEngine.healVignette * 0.45);
      }

      // 1. 8D Sprint / Dodge Radial Speed Lines
      const speedF = EightDEngine.speedFactor;
      if (speedF > 0.75) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const maxR = Math.hypot(cx, cy);
        const alpha = Math.min(0.45, (speedF - 0.7) * 0.55);
        ctx.strokeStyle = EightDEngine.isDodging
          ? `rgba(56, 189, 248, ${alpha})`
          : `rgba(254, 243, 199, ${alpha * 0.85})`;
        ctx.lineWidth = EightDEngine.isDodging ? 2.2 : 1.4;
        const lines = 22;
        for (let i = 0; i < lines; i++) {
          const ang = (i / lines) * Math.PI * 2 + Math.sin(now * 0.012 + i) * 0.05;
          const inner = maxR * (0.58 + ((now * 0.002 + i * 0.37) % 0.18));
          const outer = maxR * 0.99;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
          ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
          ctx.stroke();
        }
      }

      // 2. Lens Weather / Underwater / Volcanic Particles on Viewport Edges
      const isRain = currentWeather === WeatherType.RAIN;
      const isOcean = worldId === WorldId.DEEP_OCEAN || EightDEngine.isSwimming;
      const isLava = worldId === WorldId.DARK_KINGDOM;
      const isFrost = worldId === WorldId.FROZEN_KINGDOM || currentWeather === WeatherType.BLIZZARD;

      if (isRain || isOcean || isLava || isFrost) {
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          if (isOcean || isLava) {
            d.y -= dt * 28 * d.spd;
            if (d.y < -5) d.y = 105;
          } else {
            d.y += dt * (isRain ? 78 : 22) * d.spd;
            d.x += dt * (isRain ? 10 : 6);
            if (d.y > 105) {
              d.y = -5;
              d.x = (d.x + 37) % 100;
            }
          }

          const px = (d.x / 100) * w;
          const py = (d.y / 100) * h;

          if (isRain) {
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + 3, py + d.len);
            ctx.stroke();
          } else if (isOcean) {
            ctx.strokeStyle = 'rgba(103, 232, 249, 0.25)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(px, py, 1.5 + (i % 3), 0, Math.PI * 2);
            ctx.stroke();
          } else if (isLava) {
            ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
            ctx.beginPath();
            ctx.arc(px, py, 1.4 + (i % 2), 0, Math.PI * 2);
            ctx.fill();
          } else if (isFrost) {
            ctx.fillStyle = 'rgba(224, 242, 254, 0.26)';
            ctx.beginPath();
            ctx.arc(px, py, 1.3 + (i % 2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [eightDEnabled, screen, currentWeather, worldId, lowHp]);

  if (!eightDEnabled || screen !== ScreenState.PLAYING) return null;

  const biomeTint =
    worldId === WorldId.DEEP_OCEAN
      ? 'radial-gradient(circle at 50% 50%, transparent 56%, rgba(8, 145, 178, 0.32) 100%)'
      : worldId === WorldId.DARK_KINGDOM
        ? 'radial-gradient(circle at 50% 50%, transparent 58%, rgba(194, 65, 12, 0.28) 100%)'
        : worldId === WorldId.FROZEN_KINGDOM
          ? 'radial-gradient(circle at 50% 50%, transparent 60%, rgba(186, 230, 253, 0.24) 100%)'
          : worldId === WorldId.LOST_DESERT
            ? 'radial-gradient(circle at 50% 50%, transparent 62%, rgba(217, 119, 6, 0.16) 100%)'
            : 'radial-gradient(circle at 50% 50%, transparent 64%, rgba(6, 78, 59, 0.16) 100%)';

  return (
    <div className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
      {/* Subtle 8D Biome Lens Depth Gradient */}
      <div className="absolute inset-0" style={{ background: biomeTint }} />

      {/* 8D Speedlines & Environmental Lens Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* 8D Damage / Low-HP Pulse Vignette */}
      <div
        ref={hitOverlayRef}
        className="absolute inset-0 opacity-0 transition-opacity duration-75"
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 50%, rgba(220, 38, 38, 0.72) 100%)',
        }}
      />

      {/* 8D Loot / Heal Aura Flash */}
      <div
        ref={healOverlayRef}
        className="absolute inset-0 opacity-0 transition-opacity duration-150"
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 55%, rgba(251, 191, 36, 0.5) 100%)',
        }}
      />
    </div>
  );
};
