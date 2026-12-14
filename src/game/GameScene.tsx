import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { EightDCameraAndWorldFX, EightDSensoryOverlay } from '../LostWorld8DEngine';
import { getQualitySettings, useGameStore } from '../store/gameStore';
import { isSoftwareGl } from '../systems/AssetManager';
import { ScreenState } from '../types/game';
import { EnemyManager } from './EnemyManager';
import { PlayerController } from './PlayerController';
import { WorldInteractables } from './WorldInteractables';
import { WorldTerrain } from './WorldTerrain';

export const GameScene: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const quality = useGameStore((s) => s.save.settings.quality);
  const combatEvents = useGameStore((s) => s.combatEvents);
  const sessionKey = useGameStore((s) => s.sessionKey);

  const [contextLost, setContextLost] = useState(false);

  const playerWorldPosRef = useRef(new THREE.Vector3(0, 1.5, 20));
  const playerAttackPulseRef = useRef({ time: 0, damage: 24, range: 3.4 });
  const interactTriggerRef = useRef(0);
  const enemyPositionsRef = useRef<Array<{ id: string; x: number; z: number; isBoss: boolean }>>([]);

  const qualityCfg = getQualitySettings(quality);
  const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qualityCfg.dpr);
  const isPhysicsPaused = screen !== ScreenState.PLAYING;

  useEffect(() => {
    return () => {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0b0f13]">
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 text-stone-200 p-6 text-center">
          <div>
            <h2 className="font-display text-2xl text-amber-400">Restoring Graphics Context</h2>
            <p className="mt-2 text-sm text-stone-400">Rebuilding 8D spatial shaders. Please wait...</p>
          </div>
        </div>
      )}

      <Canvas
        shadows={qualityCfg.shadows && !isSoftwareGl}
        dpr={dpr}
        camera={{ fov: 60, near: 0.2, far: 320, position: [0, 6, 28] }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          canvas.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <Suspense fallback={null}>
          <Physics key={sessionKey} gravity={[0, -20, 0]} paused={isPhysicsPaused}>
            <WorldTerrain />
            <EightDCameraAndWorldFX playerWorldPosRef={playerWorldPosRef} />
            <WorldInteractables
              playerWorldPosRef={playerWorldPosRef}
              interactTriggerRef={interactTriggerRef}
              enemyPositionsRef={enemyPositionsRef}
            />
            <EnemyManager
              playerWorldPosRef={playerWorldPosRef}
              playerAttackPulseRef={playerAttackPulseRef}
              enemyPositionsRef={enemyPositionsRef}
            />
            <PlayerController
              playerWorldPosRef={playerWorldPosRef}
              playerAttackPulseRef={playerAttackPulseRef}
              interactTriggerRef={interactTriggerRef}
            />
          </Physics>

          {/* Floating Combat Damage / Gold Feedback */}
          {combatEvents.map((ev) => (
            <Html key={ev.id} position={[ev.position[0], ev.position[1] + 0.6, ev.position[2]]} center>
              <div
                className="pointer-events-none select-none font-mono-num text-sm font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                style={{ color: ev.color }}
              >
                {ev.text}
              </div>
            </Html>
          ))}
        </Suspense>
      </Canvas>

      {/* 8D Multi-Sensory Speedlines, Environmental Lens FX & Vignettes */}
      <EightDSensoryOverlay />
    </div>
  );
};
