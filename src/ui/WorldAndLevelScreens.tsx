import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, Play, Shield, Sparkles, Zap } from 'lucide-react';
import { CHARACTERS } from '../data/items';
import { getLevelsForWorld } from '../data/levels';
import { WORLD_LIST, WORLDS } from '../data/worlds';
import { useGameStore } from '../store/gameStore';
import { MissionType, ScreenState, WorldId } from '../types/game';

export const CharacterSelectScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const selectCharacter = useGameStore((s) => s.selectCharacter);
  const unlockCharacter = useGameStore((s) => s.unlockCharacter);
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#0b0f13]/96 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 border-b border-stone-800 pb-4">
          <button
            onClick={() => setScreen(save.hasStarted ? ScreenState.PAUSED : ScreenState.MAIN_MENU)}
            className="flex items-center gap-2 text-sm text-stone-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-300">Explorer Roster</h2>
          <div className="font-mono-num text-xs text-cyan-300">{save.diamonds} Gems</div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          {CHARACTERS.map((ch) => {
            const isUnlocked = save.unlockedCharacterIds.includes(ch.id);
            const isSelected = save.selectedCharacterId === ch.id;
            return (
              <div
                key={ch.id}
                className={`rounded-xl border p-5 transition-colors ${
                  isSelected
                    ? 'border-amber-500 bg-[#151b22]'
                    : 'border-stone-800 bg-[#11161c]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className="w-12 h-12 rounded-lg border border-white/15 flex items-center justify-center font-display text-lg font-bold text-white shrink-0"
                      style={{ backgroundColor: ch.coatColor }}
                    >
                      {ch.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-stone-100">{ch.name}</h3>
                      <div className="text-xs text-amber-400">{ch.title}</div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <Check className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm text-stone-300 leading-relaxed">{ch.description}</p>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-800 pt-3 text-xs font-mono-num">
                  <div className="flex items-center gap-1.5 text-stone-300">
                    <Shield className="w-3.5 h-3.5 text-rose-400" />
                    <span>{100 + ch.healthBonus} HP</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-stone-300">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>{Math.round(ch.speedBonus * 100)}% Spd</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-stone-300">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <span>+{ch.damageBonus} Dmg</span>
                  </div>
                </div>

                <div className="mt-5">
                  {isUnlocked ? (
                    <button
                      onClick={() => selectCharacter(ch.id)}
                      disabled={isSelected}
                      className={`w-full rounded-lg py-2.5 text-xs font-bold transition-colors ${
                        isSelected
                          ? 'bg-stone-800 text-stone-400 cursor-default'
                          : 'bg-amber-500 text-stone-950 hover:bg-amber-400 cursor-pointer'
                      }`}
                    >
                      {isSelected ? 'Selected Explorer' : 'Select Explorer'}
                    </button>
                  ) : (
                    <button
                      onClick={() => unlockCharacter(ch.id)}
                      className="w-full rounded-lg border border-cyan-500/40 bg-cyan-950/60 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-900/70 cursor-pointer"
                    >
                      Unlock for {ch.unlockCostDiamonds} Diamonds
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const WorldSelectScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const setScreen = useGameStore((s) => s.setScreen);
  const launchLevel = useGameStore((s) => s.launchLevel);

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#0b0f13]/96 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between gap-4 border-b border-stone-800 pb-4">
          <button
            onClick={() => setScreen(save.hasStarted ? ScreenState.PAUSED : ScreenState.MAIN_MENU)}
            className="flex items-center gap-2 text-sm text-stone-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-300">Five Open Worlds</h2>
          <button
            onClick={() => setScreen(ScreenState.LEVEL_SELECT)}
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
          >
            Browse All 105 Levels
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {WORLD_LIST.map((w) => {
            const isUnlocked = save.unlockedWorldIds.includes(w.id);
            const worldLevels = getLevelsForWorld(w.id);
            const completedCount = worldLevels.filter((l) => save.completedLevelIds.includes(l.id)).length;
            const firstUnlockedInWorld =
              worldLevels.find((l) => save.unlockedLevelIds.includes(l.id) && !save.completedLevelIds.includes(l.id)) ||
              worldLevels[0];

            return (
              <div
                key={w.id}
                className="group overflow-hidden rounded-xl border border-stone-800 bg-[#11161c] flex flex-col"
              >
                <div className="relative h-48 overflow-hidden bg-stone-900">
                  <img
                    src={w.imagePath}
                    alt={w.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                      isUnlocked ? '' : 'grayscale opacity-50'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#11161c] via-[#11161c]/35 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                    <div>
                      <div className="text-xs text-amber-300 font-medium">
                        World {w.order} · {w.subtitle}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white">{w.name}</h3>
                    </div>
                    <div className="font-mono-num text-xs text-stone-200 bg-black/70 px-2.5 py-1 rounded">
                      {completedCount} / {worldLevels.length}
                    </div>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <p className="text-sm text-stone-300 leading-relaxed">{w.description}</p>
                  <div className="mt-4 pt-3 border-t border-stone-800 flex items-center justify-between gap-3 text-xs text-stone-400">
                    <span>Boss: {w.bossName}</span>
                    {isUnlocked ? (
                      <button
                        onClick={() => launchLevel(firstUnlockedInWorld.id, true)}
                        className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Enter World</span>
                      </button>
                    ) : (
                      <span className="flex items-center gap-1.5 text-stone-500 font-medium">
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          Defeat {w.unlockRequirementWorldId ? WORLDS[w.unlockRequirementWorldId].bossName : 'Previous Boss'}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const LevelSelectScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const setScreen = useGameStore((s) => s.setScreen);
  const launchLevel = useGameStore((s) => s.launchLevel);

  const [selectedWorld, setSelectedWorld] = useState<WorldId>(save.currentWorldId);
  const [missionFilter, setMissionFilter] = useState<string>('ALL');

  const levels = getLevelsForWorld(selectedWorld).filter(
    (l) => missionFilter === 'ALL' || l.missionType === missionFilter
  );

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#0b0f13]/96 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 pb-4">
          <button
            onClick={() => setScreen(save.hasStarted ? ScreenState.PAUSED : ScreenState.MAIN_MENU)}
            className="flex items-center gap-2 text-sm text-stone-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-300">
            Expedition Missions (105 Levels)
          </h2>
          <span className="font-mono-num text-xs text-stone-400">
            Completed: {save.completedLevelIds.length} / 105
          </span>
        </div>

        {/* World Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {WORLD_LIST.map((w) => (
            <button
              key={w.id}
              onClick={() => setSelectedWorld(w.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedWorld === w.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-[#12171e] text-stone-300 border border-stone-800 hover:border-stone-600'
              }`}
            >
              {w.order}. {w.name}
            </button>
          ))}
        </div>

        {/* Mission Type Filter */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {['ALL', ...Object.values(MissionType)].map((mt) => (
            <button
              key={mt}
              onClick={() => setMissionFilter(mt)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                missionFilter === mt
                  ? 'bg-stone-200 text-stone-950'
                  : 'bg-stone-900 text-stone-400 hover:text-stone-200'
              }`}
            >
              {mt === 'ALL' ? 'All Types' : mt}
            </button>
          ))}
        </div>

        {/* Levels Grid */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {levels.map((lvl) => {
            const isCompleted = save.completedLevelIds.includes(lvl.id);
            const isUnlocked = save.unlockedLevelIds.includes(lvl.id);

            return (
              <div
                key={lvl.id}
                className={`rounded-xl border p-4 flex flex-col justify-between ${
                  isUnlocked
                    ? 'border-stone-800 bg-[#11161c]'
                    : 'border-stone-900 bg-[#0d1116] opacity-65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] text-stone-400">
                    <span>
                      Lv.{lvl.worldLevelNumber} · {lvl.missionType} · {lvl.difficulty}
                    </span>
                    {isCompleted && <span className="text-emerald-400 font-semibold">Completed</span>}
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold text-stone-100">{lvl.name}</h3>
                  <p className="mt-1.5 text-xs text-stone-400 leading-relaxed">{lvl.storyDescription}</p>

                  <div className="mt-3 space-y-1 text-[11px] text-stone-300">
                    {lvl.objectives.map((o) => (
                      <div key={o.id}>• {o.label}</div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-stone-800 flex items-center justify-between">
                  <div className="text-[11px] font-mono-num text-amber-300">
                    +{lvl.rewards.coins}g · +{lvl.rewards.diamonds} Gems · +{lvl.rewards.xp} XP
                  </div>
                  {isUnlocked ? (
                    <button
                      onClick={() => launchLevel(lvl.id, true)}
                      className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                    >
                      Play
                    </button>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] text-stone-500">
                      <Lock className="w-3 h-3" /> Locked
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
