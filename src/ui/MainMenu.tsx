import React from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Calendar,
  Compass,
  Download,
  Globe,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { downloadStandalone8DFile } from '../LostWorld8DEngine';
import { getLevelById } from '../data/levels';
import { WORLDS } from '../data/worlds';
import { useGameStore } from '../store/gameStore';
import { ScreenState } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

export const MainMenu: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const continueGame = useGameStore((s) => s.continueGame);
  const setScreen = useGameStore((s) => s.setScreen);

  const currentWorld = WORLDS[save.currentWorldId];
  const currentLevel = getLevelById(save.currentLevelId);

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#0b0f13]">
      {/* Generated Cinematic Key Art Backdrop with Slow Ken Burns Motion */}
      <div className="fixed inset-0 z-0 overflow-hidden">
        <motion.img
          src="/src/assets/images/hero_lost_world_1797182944732.jpg"
          alt="Lost World: The Last Explorer landscape"
          referrerPolicy="no-referrer"
          initial={{ scale: 1.04 }}
          animate={{ scale: [1.04, 1.11, 1.04] }}
          transition={{ duration: 28, repeat: Infinity, ease: 'easeInOut' }}
          className="w-full h-full object-cover opacity-58 will-change-transform"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090d11] via-[#090d11]/82 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090d11] via-transparent to-[#090d11]/60" />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 min-h-full flex flex-col justify-between max-w-6xl mx-auto px-6 py-6 sm:px-10 sm:py-8">
        {/* Top Bar Contract: Brand — Quiet Navigation — Primary Action */}
        <header className="flex items-center justify-between gap-6 border-b border-white/10 pb-4">
          <span className="font-display text-lg sm:text-xl font-bold tracking-wider text-amber-300 whitespace-nowrap shrink-0">
            LOST WORLD
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-300">
            <button
              onClick={() => setScreen(ScreenState.WORLD_SELECT)}
              className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Worlds
            </button>
            <button
              onClick={() => setScreen(ScreenState.LEVEL_SELECT)}
              className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              105 Missions
            </button>
            <button
              onClick={() => setScreen(ScreenState.CHARACTER_SELECT)}
              className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explorers
            </button>
            <button
              onClick={() => setScreen(ScreenState.SHOP)}
              className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Outfitter Shop
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              onClick={() => setScreen(ScreenState.SETTINGS)}
              className="flex items-center gap-2 rounded-lg border border-stone-700 bg-stone-900/90 px-3.5 py-2 text-xs font-medium text-stone-200 hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4 text-amber-400" />
              <span>Settings</span>
            </button>
          </div>
        </header>

        {/* Hero Title & Primary Expedition Controls */}
        <motion.main
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="my-auto py-8 max-w-2xl"
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-stone-300 mb-3">
            <span className="text-amber-300 font-semibold">8D Spatial Edition</span>
            <span aria-hidden="true">·</span>
            <span>Five Open Realms</span>
            <span aria-hidden="true">·</span>
            <span>105 Missions</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-amber-300">{save.coins} Gold</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-cyan-300">{save.diamonds} Gems</span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-stone-100 leading-[1.08] text-balance">
            LOST WORLD: THE LAST EXPLORER
          </h1>

          <p className="mt-4 text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
            Venture across untamed jungles, sunken deserts, frozen citadels, abyssal ruins, and volcanic fortresses. Uncover ancient relics, solve temple puzzles, and vanquish mythical wardens.
          </p>

          {/* Primary Action Buttons */}
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            {save.hasStarted ? (
              <>
                <button
                  onClick={continueGame}
                  className="flex items-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3.5 text-sm font-bold text-stone-950 shadow-lg hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    Continue: {currentWorld.name} · Lv.{currentLevel.worldLevelNumber}
                  </span>
                </button>
                <button
                  onClick={() => setScreen(ScreenState.NEW_GAME)}
                  className="flex items-center gap-2 rounded-lg border border-stone-600 bg-stone-900/90 px-5 py-3.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>New Game</span>
                </button>
              </>
            ) : (
              <button
                onClick={continueGame}
                className="flex items-center gap-2.5 rounded-lg bg-amber-500 px-7 py-3.5 text-sm font-bold text-stone-950 shadow-lg hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <Compass className="w-5 h-5" />
                <span>Begin Expedition</span>
              </button>
            )}
          </div>

          {/* Secondary Feature Grid */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-xl">
            <button
              onClick={() => setScreen(ScreenState.WORLD_SELECT)}
              className="flex items-center gap-2.5 rounded-lg border border-stone-800 bg-[#11161d]/90 px-4 py-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">Worlds</div>
                <div className="text-[11px] text-stone-400 font-mono-num">{save.unlockedWorldIds.length}/5 Unlocked</div>
              </div>
            </button>

            <button
              onClick={() => setScreen(ScreenState.LEVEL_SELECT)}
              className="flex items-center gap-2.5 rounded-lg border border-stone-800 bg-[#11161d]/90 px-4 py-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">Missions</div>
                <div className="text-[11px] text-stone-400 font-mono-num">{save.completedLevelIds.length}/105 Done</div>
              </div>
            </button>

            <button
              onClick={() => setScreen(ScreenState.CHARACTER_SELECT)}
              className="flex items-center gap-2.5 rounded-lg border border-stone-800 bg-[#11161d]/90 px-4 py-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">Explorers</div>
                <div className="text-[11px] text-stone-400">4 Specialists</div>
              </div>
            </button>

            <button
              onClick={() => setScreen(ScreenState.SHOP)}
              className="flex items-center gap-2.5 rounded-lg border border-stone-800 bg-[#11161d]/90 px-4 py-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">Shop & Upgrades</div>
                <div className="text-[11px] text-stone-400">Gear & Weapons</div>
              </div>
            </button>

            <button
              onClick={() => setScreen(ScreenState.DAILY_REWARDS)}
              className="flex items-center gap-2.5 rounded-lg border border-stone-800 bg-[#11161d]/90 px-4 py-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-rose-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">Daily Rewards</div>
                <div className="text-[11px] text-stone-400 font-mono-num">Day {save.dailyReward.streak || 1} Streak</div>
              </div>
            </button>

            <button
              onClick={() => setScreen(ScreenState.ACHIEVEMENTS)}
              className="flex items-center gap-2.5 rounded-lg border border-stone-800 bg-[#11161d]/90 px-4 py-3 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <Award className="w-4 h-4 text-purple-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-100">Achievements</div>
                <div className="text-[11px] text-stone-400 font-mono-num">{save.unlockedAchievements.length}/8 Earned</div>
              </div>
            </button>
          </div>
        </motion.main>

        {/* Quiet Footer */}
        <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-400">
          <span>Supports Desktop Keyboard/Mouse, Mobile Touch &amp; 8D Binaural Audio</span>
          <button
            onClick={downloadStandalone8DFile}
            className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Complete 8D File (.html)</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
