import React, { useState } from 'react';
import {
  Backpack,
  Compass,
  Crosshair,
  Headphones,
  Heart,
  Map as MapIcon,
  Pause,
  ScrollText,
  Sword,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WEAPONS } from '../data/items';
import { getLevelById } from '../data/levels';
import { WORLDS } from '../data/worlds';
import { isControlModeTouch, useGameStore } from '../store/gameStore';
import { InputManager } from '../systems/InputManager';
import { ScreenState } from '../types/game';
import { TouchControls } from './TouchControls';

export const GameplayHUD: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const currentWeather = useGameStore((s) => s.currentWeather);
  const interactivePrompt = useGameStore((s) => s.interactivePrompt);
  const activeBoss = useGameStore((s) => s.activeBoss);
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const minimapEntities = useGameStore((s) => s.minimapEntities);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const isLoadingWorld = useGameStore((s) => s.isLoadingWorld);
  const loadingLabel = useGameStore((s) => s.loadingLabel);
  const setScreen = useGameStore((s) => s.setScreen);
  const advanceDialogue = useGameStore((s) => s.advanceDialogue);
  const useConsumable = useGameStore((s) => s.useConsumable);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const getObjectivesProgress = useGameStore((s) => s.getObjectivesProgress);

  const [showHintBar, setShowHintBar] = useState(true);

  const world = WORLDS[save.currentWorldId];
  const level = getLevelById(save.currentLevelId);
  const objectives = getObjectivesProgress();
  const melee = WEAPONS[save.equippedMeleeId] || WEAPONS.machete;
  const ranged = WEAPONS[save.equippedRangedId] || WEAPONS.hunters_bow;
  const medkits = save.inventory
    .filter((i) => i.category === 'consumable')
    .reduce((acc, i) => acc + i.quantity, 0);

  const hpPct = Math.max(0, Math.min(100, (save.health / save.maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (save.stamina / save.maxStamina) * 100));
  const touchEnabled = isControlModeTouch(save.settings.controlMode);

  const hours = Math.floor(timeOfDay);
  const mins = Math.floor((timeOfDay - hours) * 60);
  const clockLabel = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5 select-none">
      {/* Loading Transition Overlay */}
      {isLoadingWorld && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0f13]">
          <Compass className="w-12 h-12 text-amber-400 animate-spin" />
          <h2 className="mt-4 font-display text-xl sm:text-2xl font-bold text-stone-100">{loadingLabel}</h2>
          <p className="mt-2 text-xs text-stone-400">Initializing 8D spatial world &amp; binaural audio...</p>
        </div>
      )}

      {/* TOP BAR ROW */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Vitals & Currencies */}
        <div className="pointer-events-auto flex flex-col gap-2 rounded-xl border border-stone-700/80 bg-[#0d1217]/90 px-3.5 py-2.5 shadow-xl min-w-[210px] sm:min-w-[250px]">
          <div className="flex items-center justify-between text-xs text-stone-300">
            <span className="font-semibold text-amber-300">{world.name}</span>
            <span className="font-mono-num text-stone-400">Lv.{save.explorerLevel} Explorer</span>
          </div>

          {/* Health */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono-num text-stone-300">
              <span>HP</span>
              <span>
                {Math.ceil(save.health)} / {save.maxHealth}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-stone-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Stamina */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono-num text-stone-400">
              <span>Stamina</span>
              <span>{Math.round(save.stamina)}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-all duration-100"
                style={{ width: `${stamPct}%` }}
              />
            </div>
          </div>

          {/* Currencies */}
          <div className="flex items-center justify-between pt-1 border-t border-stone-800 text-xs font-mono-num">
            <span className="text-amber-300 font-semibold">{save.coins} Gold</span>
            <span className="text-cyan-300 font-semibold">{save.diamonds} Gems</span>
            <span className="text-stone-400">{save.xp} XP</span>
          </div>
        </div>

        {/* Top-Center: Boss Bar & Toast */}
        <div className="flex flex-col items-center gap-2 max-w-md w-full px-2">
          {activeBoss && (
            <div className="w-full rounded-xl border border-red-500/50 bg-[#140d0f]/92 px-4 py-2.5 shadow-xl">
              <div className="flex items-center justify-between text-xs font-semibold text-red-200 mb-1">
                <span className="font-display tracking-wide">{activeBoss.name}</span>
                <span className="font-mono-num">
                  {activeBoss.hp} / {activeBoss.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-stone-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-700 via-red-500 to-amber-500 transition-all duration-150"
                  style={{ width: `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {toastMessage && (
            <div className="rounded-lg border border-amber-500/40 bg-[#12171e]/95 px-4 py-2 text-xs font-medium text-amber-200 shadow-lg text-center">
              {toastMessage}
            </div>
          )}
        </div>

        {/* Top-Right: Minimap & Quick Nav */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => updateSettings({ eightDMode: !save.settings.eightDMode })}
              className={`flex items-center gap-1 px-2.5 py-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                save.settings.eightDMode
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                  : 'border-stone-700 bg-[#0d1217]/90 text-stone-400 hover:text-white'
              }`}
              title="Toggle 8D Spatial Audio & Sensory FX"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>8D</span>
            </button>
            <button
              onClick={() => updateSettings({ muted: !save.settings.muted })}
              className="p-2 rounded-lg border border-stone-700 bg-[#0d1217]/90 text-stone-300 hover:text-white cursor-pointer"
              title="Toggle Mute"
            >
              {save.settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setScreen(ScreenState.MAP)}
              className="p-2 rounded-lg border border-stone-700 bg-[#0d1217]/90 text-stone-300 hover:text-amber-300 cursor-pointer"
              title="World Map (M)"
            >
              <MapIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => setScreen(ScreenState.INVENTORY)}
              className="p-2 rounded-lg border border-stone-700 bg-[#0d1217]/90 text-stone-300 hover:text-amber-300 cursor-pointer"
              title="Inventory (Tab)"
            >
              <Backpack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setScreen(ScreenState.MISSIONS)}
              className="p-2 rounded-lg border border-stone-700 bg-[#0d1217]/90 text-stone-300 hover:text-amber-300 cursor-pointer"
              title="Missions"
            >
              <ScrollText className="w-4 h-4" />
            </button>
            <button
              onClick={() => setScreen(ScreenState.PAUSED)}
              className="p-2 rounded-lg border border-stone-700 bg-[#0d1217]/90 text-stone-300 hover:text-white cursor-pointer"
              title="Pause (Esc)"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Radar Minimap */}
          <div className="hidden sm:flex flex-col items-center rounded-xl border border-stone-700/80 bg-[#0d1217]/90 p-2 shadow-xl">
            <div className="relative w-28 h-28 rounded-full border border-stone-700 bg-[#080c10] overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center opacity-20">
                <div className="w-16 h-16 rounded-full border border-stone-500" />
              </div>
              {minimapEntities.map((m) => {
                const dx = (m.x - save.playerPosition[0]) * 0.95;
                const dz = (m.z - save.playerPosition[2]) * 0.95;
                const dist = Math.hypot(dx, dz);
                const clampedDist = Math.min(48, dist);
                const ang = Math.atan2(dz, dx);
                const px = 56 + Math.cos(ang) * clampedDist;
                const py = 56 + Math.sin(ang) * clampedDist;
                const color =
                  m.kind === 'boss'
                    ? '#ef4444'
                    : m.kind === 'enemy'
                      ? '#f87171'
                      : m.kind === 'chest'
                        ? '#f59e0b'
                        : m.kind === 'relic' || m.kind === 'objective'
                          ? '#38bdf8'
                          : m.kind === 'puzzle'
                            ? '#a855f7'
                            : m.kind === 'checkpoint'
                              ? '#22c55e'
                              : '#fde047';
                return (
                  <div
                    key={m.id}
                    className="absolute rounded-full"
                    style={{
                      width: m.kind === 'boss' || m.kind === 'objective' ? 7 : 4,
                      height: m.kind === 'boss' || m.kind === 'objective' ? 7 : 4,
                      backgroundColor: color,
                      left: px - 2,
                      top: py - 2,
                    }}
                  />
                );
              })}
              {/* Player Center Arrow */}
              <div
                className="absolute left-1/2 top-1/2 w-2.5 h-2.5 -ml-1.25 -mt-1.25 bg-white rotate-45 border border-amber-400"
                style={{ transform: `rotate(${-playerYaw}rad)` }}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[10px] text-stone-400 font-mono-num">
              <span>{clockLabel}</span>
              <span>·</span>
              <span>{currentWeather}</span>
            </div>
          </div>
        </div>
      </div>

      {/* LEFT-MID OBJECTIVES PANEL */}
      <div className="pointer-events-auto max-w-xs rounded-xl border border-stone-700/75 bg-[#0d1217]/88 px-3.5 py-2.5 shadow-lg self-start my-auto hidden md:block">
        <div className="text-[11px] font-semibold text-amber-400">
          Level {level.worldLevelNumber} · {level.name}
        </div>
        <div className="mt-2 space-y-1.5">
          {objectives.map((obj) => (
            <div
              key={obj.id}
              className={`flex items-center justify-between gap-3 text-xs ${
                obj.completed ? 'text-emerald-400 line-through' : 'text-stone-200'
              }`}
            >
              <span className="truncate">{obj.label}</span>
              <span className="font-mono-num shrink-0">
                {obj.current}/{obj.target}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* NPC DIALOGUE MODAL */}
      {activeDialogue && (
        <div className="pointer-events-auto fixed inset-x-4 bottom-24 z-30 mx-auto max-w-xl rounded-xl border border-amber-500/40 bg-[#0d1217]/95 p-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-display text-base font-bold text-amber-300">{activeDialogue.speaker}</div>
              <div className="text-xs text-stone-400">{activeDialogue.role}</div>
            </div>
            <span className="text-xs font-mono-num text-stone-500">
              {activeDialogue.index + 1} / {activeDialogue.lines.length}
            </span>
          </div>
          <p className="mt-3 text-sm text-stone-100 leading-relaxed">
            {activeDialogue.lines[activeDialogue.index]}
          </p>
          <div className="mt-4 flex justify-end">
            <button
              onClick={advanceDialogue}
              className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-500 cursor-pointer"
            >
              {activeDialogue.index + 1 >= activeDialogue.lines.length ? 'Close' : 'Continue'}
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM ACTION BAR (PC) + CONTEXTUAL INTERACT */}
      {!touchEnabled && (
        <div className="flex flex-col items-center gap-2">
          {interactivePrompt && (
            <button
              onClick={() => {
                InputManager.state.interact = true;
              }}
              className="pointer-events-auto rounded-lg border border-amber-400/70 bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 shadow-xl hover:bg-amber-400 cursor-pointer"
            >
              [E] {interactivePrompt.label}
            </button>
          )}

          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-xl border border-stone-700/80 bg-[#0d1217]/90 px-4 py-2 shadow-xl">
            <div className="flex items-center gap-2 text-xs">
              <Sword className="w-4 h-4 text-amber-400" />
              <span className="text-stone-200 font-medium">{melee.name}</span>
              <span className="text-stone-500 font-mono-num">[F / Click]</span>
            </div>
            <span className="text-stone-700">|</span>
            <div className="flex items-center gap-2 text-xs">
              <Crosshair className="w-4 h-4 text-cyan-400" />
              <span className="text-stone-200 font-medium">{ranged.name}</span>
              <span className="font-mono-num text-cyan-300">
                ({ranged.ammoType === 'arrow' ? save.ammoArrows : save.ammoBolts})
              </span>
              <span className="text-stone-500 font-mono-num">[R / Right-Click]</span>
            </div>
            <span className="text-stone-700">|</span>
            <button
              onClick={() => useConsumable('health_kit')}
              className="flex items-center gap-1.5 rounded-md border border-stone-700 bg-stone-800/80 px-2.5 py-1 text-xs text-rose-300 hover:bg-stone-700 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>Medkit ({medkits}) [H]</span>
            </button>
            <button
              onClick={() => setShowHintBar((v) => !v)}
              className="text-[11px] text-stone-400 hover:text-stone-200 cursor-pointer"
            >
              {showHintBar ? 'Hide Keys' : 'Keys'}
            </button>
          </div>

          {showHintBar && (
            <div className="text-[11px] text-stone-400 bg-[#0d1217]/80 px-3 py-1 rounded-md border border-stone-800/80">
              WASD Move · Space Jump · Shift Sprint · Q Dodge · C Crouch · Drag/Dbl-Click Camera · E Interact · M Map · Tab Bag
            </div>
          )}
        </div>
      )}

      {/* MOBILE / ANDROID TOUCH CONTROLS */}
      {touchEnabled && <TouchControls />}
    </div>
  );
};
