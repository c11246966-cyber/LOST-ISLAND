import React from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  MapPin,
  RotateCcw,
  Save,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { downloadStandalone8DFile } from '../LostWorld8DEngine';
import { ACHIEVEMENTS, DAILY_REWARDS, SHOP_ITEMS, WEAPONS } from '../data/items';
import { getLevelById } from '../data/levels';
import { WORLDS } from '../data/worlds';
import { useGameStore } from '../store/gameStore';
import { ControlMode, QualityPreset, ScreenState } from '../types/game';

const ModalShell: React.FC<{
  title: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, onBack, rightSlot, children }) => (
  <div className="fixed inset-0 z-30 overflow-y-auto bg-[#0b0f13]/96 p-4 sm:p-8">
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 border-b border-stone-800 pb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-stone-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-300">{title}</h2>
        <div className="min-w-[80px] flex justify-end">{rightSlot}</div>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  </div>
);

export const InventoryScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const equipItem = useGameStore((s) => s.equipItem);
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <ModalShell
      title="Explorer Inventory"
      onBack={() => setScreen(save.hasStarted ? ScreenState.PLAYING : ScreenState.MAIN_MENU)}
      rightSlot={
        <span className="font-mono-num text-xs text-amber-300">
          {save.coins}g · {save.diamonds} Gems
        </span>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-stone-800 bg-[#11161c] p-4">
          <div className="text-xs text-stone-400">Equipped Melee</div>
          <div className="mt-1 font-display font-bold text-amber-300">
            {WEAPONS[save.equippedMeleeId]?.name} (Tier {save.weaponUpgrades[save.equippedMeleeId] || 1})
          </div>
        </div>
        <div className="rounded-xl border border-stone-800 bg-[#11161c] p-4">
          <div className="text-xs text-stone-400">Equipped Ranged</div>
          <div className="mt-1 font-display font-bold text-cyan-300">
            {WEAPONS[save.equippedRangedId]?.name} (Tier {save.weaponUpgrades[save.equippedRangedId] || 1})
          </div>
          <div className="mt-1 text-xs font-mono-num text-stone-400">
            Arrows: {save.ammoArrows} · Bolts: {save.ammoBolts}
          </div>
        </div>
        <div className="rounded-xl border border-stone-800 bg-[#11161c] p-4">
          <div className="text-xs text-stone-400">Equipped Armor</div>
          <div className="mt-1 font-display font-bold text-emerald-300">
            {save.inventory.find((i) => i.id === save.equippedArmorId)?.name || 'Standard Explorer Gear'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {save.inventory.map((item) => {
          const isEquipped =
            item.id === save.equippedMeleeId ||
            item.id === save.equippedRangedId ||
            item.id === save.equippedArmorId;

          return (
            <div
              key={item.id}
              className={`rounded-xl border p-4 flex flex-col justify-between ${
                isEquipped ? 'border-amber-500 bg-[#151b22]' : 'border-stone-800 bg-[#11161c]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-[11px] text-stone-400">
                  <span>
                    {item.category} · {item.rarity}
                  </span>
                  <span className="font-mono-num text-stone-200">x{item.quantity}</span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-stone-100">{item.name}</h3>
                <p className="mt-1.5 text-xs text-stone-400 leading-relaxed">{item.description}</p>
              </div>

              {(item.category === 'weapon' || item.category === 'armor' || item.category === 'consumable') && (
                <button
                  onClick={() => equipItem(item.id)}
                  disabled={isEquipped}
                  className={`mt-4 w-full rounded-lg py-2 text-xs font-bold ${
                    isEquipped
                      ? 'bg-stone-800 text-stone-400 cursor-default'
                      : 'bg-amber-500 text-stone-950 hover:bg-amber-400 cursor-pointer'
                  }`}
                >
                  {isEquipped
                    ? 'Equipped'
                    : item.category === 'consumable'
                      ? 'Use Now'
                      : 'Equip'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

export const WorldMapScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const minimapEntities = useGameStore((s) => s.minimapEntities);
  const fastTravelTo = useGameStore((s) => s.fastTravelTo);
  const setScreen = useGameStore((s) => s.setScreen);

  const world = WORLDS[save.currentWorldId];

  return (
    <ModalShell
      title={`${world.name} · Tactical Map`}
      onBack={() => setScreen(ScreenState.PLAYING)}
      rightSlot={<span className="text-xs text-stone-400">Click landmark to Fast Travel</span>}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 relative aspect-square max-h-[540px] w-full rounded-xl border border-stone-700 bg-[#0d1419] overflow-hidden">
          {/* Coordinate Grid */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />

          {/* Landmarks */}
          {world.landmarks.map((lm) => {
            const leftPct = ((lm.position[0] + 85) / 170) * 100;
            const topPct = ((lm.position[2] + 85) / 170) * 100;
            return (
              <button
                key={lm.id}
                onClick={() => fastTravelTo([lm.position[0], 2, lm.position[2] + 4], lm.name)}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              >
                <MapPin className="w-5 h-5 text-amber-400 group-hover:scale-125 transition-transform" />
                <span className="mt-1 rounded bg-black/85 px-2 py-0.5 text-[10px] font-semibold text-stone-100 whitespace-nowrap">
                  {lm.name}
                </span>
              </button>
            );
          })}

          {/* Dynamic Entities */}
          {minimapEntities.map((m) => {
            const leftPct = ((m.x + 85) / 170) * 100;
            const topPct = ((m.z + 85) / 170) * 100;
            const color =
              m.kind === 'boss' || m.kind === 'enemy'
                ? '#ef4444'
                : m.kind === 'chest'
                  ? '#f59e0b'
                  : m.kind === 'relic' || m.kind === 'objective'
                    ? '#38bdf8'
                    : '#fde047';
            return (
              <div
                key={m.id}
                className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ left: `${leftPct}%`, top: `${topPct}%`, backgroundColor: color }}
              />
            );
          })}

          {/* Player Marker */}
          <div
            className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-emerald-400 shadow-lg"
            style={{
              left: `${((save.playerPosition[0] + 85) / 170) * 100}%`,
              top: `${((save.playerPosition[2] + 85) / 170) * 100}%`,
            }}
          />
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-base font-bold text-stone-100">Fast Travel Landmarks</h3>
          {world.landmarks.map((lm) => (
            <div key={lm.id} className="rounded-xl border border-stone-800 bg-[#11161c] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-amber-300">{lm.name}</span>
                <button
                  onClick={() => fastTravelTo([lm.position[0], 2, lm.position[2] + 4], lm.name)}
                  className="rounded bg-amber-500/20 border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
                >
                  Travel
                </button>
              </div>
              <p className="mt-1 text-xs text-stone-400">{lm.description}</p>
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

export const MissionScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const getObjectivesProgress = useGameStore((s) => s.getObjectivesProgress);
  const setScreen = useGameStore((s) => s.setScreen);

  const level = getLevelById(save.currentLevelId);
  const world = WORLDS[level.worldId];
  const objectives = getObjectivesProgress();

  return (
    <ModalShell
      title="Current Expedition Mission"
      onBack={() => setScreen(ScreenState.PLAYING)}
      rightSlot={
        <button
          onClick={() => setScreen(ScreenState.LEVEL_SELECT)}
          className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
        >
          Switch Level
        </button>
      }
    >
      <div className="rounded-xl border border-stone-800 bg-[#11161c] p-6">
        <div className="text-xs text-amber-400 font-medium">
          {world.name} · Level {level.worldLevelNumber} · {level.missionType} · {level.difficulty}
        </div>
        <h3 className="mt-1 font-display text-2xl font-bold text-white">{level.name}</h3>
        <p className="mt-3 text-sm text-stone-300 leading-relaxed">{level.storyDescription}</p>

        <div className="mt-6 space-y-2.5">
          <h4 className="text-xs font-semibold text-stone-400">Mission Objectives</h4>
          {objectives.map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between rounded-lg border border-stone-800 bg-[#0d1217] px-4 py-3 text-sm"
            >
              <span className={o.completed ? 'text-emerald-400' : 'text-stone-100'}>{o.label}</span>
              <span className="font-mono-num text-xs text-amber-300">
                {o.current} / {o.target}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="font-mono-num text-amber-300">
            Completion Rewards: +{level.rewards.coins} Gold · +{level.rewards.diamonds} Gems · +{level.rewards.xp} XP
          </div>
          <button
            onClick={() => setScreen(ScreenState.PLAYING)}
            className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
          >
            Resume Mission
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const ShopScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const buyShopItem = useGameStore((s) => s.buyShopItem);
  const upgradeWeapon = useGameStore((s) => s.upgradeWeapon);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const setScreen = useGameStore((s) => s.setScreen);

  const ownedWeapons = Object.values(WEAPONS).filter((w) =>
    save.inventory.some((i) => i.id === w.id)
  );

  return (
    <ModalShell
      title="Expedition Outfitter & Forge"
      onBack={() => setScreen(save.hasStarted ? ScreenState.PAUSED : ScreenState.MAIN_MENU)}
      rightSlot={
        <div className="font-mono-num text-xs">
          <span className="text-amber-300">{save.coins} Gold</span>
          <span className="mx-2 text-stone-600">|</span>
          <span className="text-cyan-300">{save.diamonds} Gems</span>
        </div>
      }
    >
      {toastMessage && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          {toastMessage}
        </div>
      )}

      {/* Weapon Upgrades Section */}
      <h3 className="font-display text-lg font-bold text-stone-100 mb-3">Weapon Forge Upgrades</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {ownedWeapons.map((w) => {
          const tier = save.weaponUpgrades[w.id] || 1;
          const cost = tier * 180;
          const boostedDmg = Math.round(w.damage * (1 + (tier - 1) * 0.22));
          return (
            <div key={w.id} className="rounded-xl border border-stone-800 bg-[#11161c] p-4 flex flex-col justify-between">
              <div>
                <div className="flex justify-between text-xs text-stone-400">
                  <span>{w.category}</span>
                  <span className="font-mono-num text-amber-300">Tier {tier}/5</span>
                </div>
                <h4 className="mt-1 font-display font-bold text-stone-100">{w.name}</h4>
                <div className="mt-2 text-xs font-mono-num text-emerald-300">Damage: {boostedDmg}</div>
              </div>
              <button
                onClick={() => upgradeWeapon(w.id)}
                disabled={tier >= 5}
                className={`mt-4 w-full rounded-lg py-2 text-xs font-bold ${
                  tier >= 5
                    ? 'bg-stone-800 text-stone-500'
                    : 'bg-amber-500 text-stone-950 hover:bg-amber-400 cursor-pointer'
                }`}
              >
                {tier >= 5 ? 'Max Tier Reached' : `Upgrade (${cost} Gold)`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Shop Catalog */}
      <h3 className="font-display text-lg font-bold text-stone-100 mb-3 flex items-center gap-2">
        <ShoppingBag className="w-4 h-4 text-amber-400" />
        <span>Supplies & Armaments</span>
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SHOP_ITEMS.map((item) => {
          const alreadyOwnedWeapon =
            item.category === 'weapon' && save.inventory.some((i) => i.id === item.id);
          return (
            <div key={item.id} className="rounded-xl border border-stone-800 bg-[#11161c] p-4 flex flex-col justify-between">
              <div>
                <div className="flex justify-between text-[11px] text-stone-400">
                  <span>{item.category}</span>
                  <span>{item.rarity}</span>
                </div>
                <h4 className="mt-1 font-display font-bold text-stone-100">{item.name}</h4>
                <p className="mt-1.5 text-xs text-stone-400 leading-relaxed">{item.description}</p>
              </div>
              <button
                onClick={() => buyShopItem(item.id)}
                disabled={alreadyOwnedWeapon}
                className={`mt-4 w-full rounded-lg py-2 text-xs font-bold font-mono-num ${
                  alreadyOwnedWeapon
                    ? 'bg-stone-800 text-stone-400'
                    : 'bg-stone-100 text-stone-950 hover:bg-amber-400 cursor-pointer'
                }`}
              >
                {alreadyOwnedWeapon
                  ? 'Owned'
                  : `Buy · ${item.priceCoins}g${item.priceDiamonds > 0 ? ` + ${item.priceDiamonds} Gems` : ''}`}
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

export const SettingsScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const manualSave = useGameStore((s) => s.manualSave);
  const resetSaveData = useGameStore((s) => s.resetSaveData);
  const setScreen = useGameStore((s) => s.setScreen);
  const toastMessage = useGameStore((s) => s.toastMessage);

  const s = save.settings;

  return (
    <ModalShell
      title="Game Settings"
      onBack={() => setScreen(save.hasStarted ? ScreenState.PAUSED : ScreenState.MAIN_MENU)}
    >
      {toastMessage && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          {toastMessage}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-stone-800 bg-[#11161c] p-5 space-y-4">
          <h3 className="font-display font-bold text-stone-100">Graphics & Environment</h3>

          <div>
            <div className="text-xs text-stone-400 mb-2">Graphics Quality</div>
            <div className="grid grid-cols-4 gap-2">
              {Object.values(QualityPreset).map((q) => (
                <button
                  key={q}
                  onClick={() => updateSettings({ quality: q })}
                  className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    s.quality === q ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between text-sm text-stone-300 cursor-pointer">
            <span>Dynamic Weather</span>
            <input
              type="checkbox"
              checked={s.dynamicWeather}
              onChange={(e) => updateSettings({ dynamicWeather: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between text-sm text-stone-300 cursor-pointer">
            <span>Day / Night Cycle</span>
            <input
              type="checkbox"
              checked={s.dayNightCycle}
              onChange={(e) => updateSettings({ dayNightCycle: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between text-sm text-stone-300 cursor-pointer">
            <span>8D Spatial Immersion (Audio + FX)</span>
            <input
              type="checkbox"
              checked={s.eightDMode ?? true}
              onChange={(e) => updateSettings({ eightDMode: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          <div>
            <div className="text-xs text-stone-400 mb-2">Input Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {Object.values(ControlMode).map((m) => (
                <button
                  key={m}
                  onClick={() => updateSettings({ controlMode: m })}
                  className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    s.controlMode === m ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-stone-800 bg-[#11161c] p-5 space-y-4">
          <h3 className="font-display font-bold text-stone-100">Camera & Audio</h3>

          <div>
            <div className="flex justify-between text-xs text-stone-300 mb-1">
              <span>Camera Sensitivity</span>
              <span className="font-mono-num">{s.cameraSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.2"
              step="0.1"
              value={s.cameraSensitivity}
              onChange={(e) => updateSettings({ cameraSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>

          <label className="flex items-center justify-between text-sm text-stone-300 cursor-pointer">
            <span>Invert Camera Y-Axis</span>
            <input
              type="checkbox"
              checked={s.invertY}
              onChange={(e) => updateSettings({ invertY: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          <div>
            <div className="flex justify-between text-xs text-stone-300 mb-1">
              <span>Master Volume</span>
              <span className="font-mono-num">{Math.round(s.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={s.masterVolume}
              onChange={(e) => updateSettings({ masterVolume: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-stone-300 mb-1">
              <span>Music & Ambience</span>
              <span className="font-mono-num">{Math.round(s.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={s.musicVolume}
              onChange={(e) => updateSettings({ musicVolume: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>

          <label className="flex items-center justify-between text-sm text-stone-300 cursor-pointer">
            <span>Mute All Audio</span>
            <input
              type="checkbox"
              checked={s.muted}
              onChange={(e) => updateSettings({ muted: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-800 bg-[#11161c] p-5">
        <div className="text-xs text-stone-400">
          Last saved: <span className="font-mono-num text-stone-200">{new Date(save.lastSavedAt).toLocaleTimeString()}</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={downloadStandalone8DFile}
            className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download 8D Single File (.html)
          </button>
          <button
            onClick={manualSave}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Now
          </button>
          <button
            onClick={resetSaveData}
            className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/60 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset All Progress
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const DailyRewardsScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const claimDailyReward = useGameStore((s) => s.claimDailyReward);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const setScreen = useGameStore((s) => s.setScreen);

  const today = new Date().toISOString().slice(0, 10);
  const canClaim = save.dailyReward.lastClaimDate !== today;

  return (
    <ModalShell
      title="Daily Expedition Supply Drops"
      onBack={() => setScreen(ScreenState.MAIN_MENU)}
      rightSlot={
        <span className="font-mono-num text-xs text-amber-300">Streak: {save.dailyReward.streak}/7</span>
      }
    >
      {toastMessage && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          {toastMessage}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {DAILY_REWARDS.map((r) => {
          const claimed = r.day <= save.dailyReward.streak;
          const isNext = r.day === (save.dailyReward.streak % 7) + 1 && canClaim;
          return (
            <div
              key={r.day}
              className={`rounded-xl border p-4 text-center ${
                isNext
                  ? 'border-amber-400 bg-amber-500/15'
                  : claimed
                    ? 'border-emerald-500/40 bg-[#111a16]'
                    : 'border-stone-800 bg-[#11161c]'
              }`}
            >
              <div className="text-xs font-bold text-stone-400">Day {r.day}</div>
              <div className="mt-2 font-display text-sm font-bold text-stone-100">{r.label}</div>
              <div className="mt-2 font-mono-num text-xs text-amber-300">+{r.coins}g</div>
              <div className="font-mono-num text-xs text-cyan-300">+{r.diamonds} Gems</div>
              <div className="mt-3 text-[11px] font-semibold">
                {claimed ? (
                  <span className="text-emerald-400">Claimed</span>
                ) : isNext ? (
                  <span className="text-amber-300">Ready</span>
                ) : (
                  <span className="text-stone-500">Locked</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex justify-center">
        <button
          onClick={claimDailyReward}
          disabled={!canClaim}
          className={`rounded-lg px-8 py-3 text-sm font-bold ${
            canClaim
              ? 'bg-amber-500 text-stone-950 hover:bg-amber-400 cursor-pointer'
              : 'bg-stone-800 text-stone-400 cursor-default'
          }`}
        >
          {canClaim ? "Claim Today's Supply Drop" : 'Already Claimed Today'}
        </button>
      </div>
    </ModalShell>
  );
};

export const AchievementsScreen: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <ModalShell
      title="Explorer Achievements"
      onBack={() => setScreen(ScreenState.MAIN_MENU)}
      rightSlot={
        <span className="font-mono-num text-xs text-amber-300">
          {save.unlockedAchievements.length} / {ACHIEVEMENTS.length}
        </span>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = save.unlockedAchievements.includes(ach.id);
          return (
            <div
              key={ach.id}
              className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                unlocked ? 'border-amber-500/50 bg-[#151b22]' : 'border-stone-800 bg-[#11161c]'
              }`}
            >
              <div className="flex items-start gap-3">
                <Award className={`w-5 h-5 mt-0.5 shrink-0 ${unlocked ? 'text-amber-400' : 'text-stone-600'}`} />
                <div>
                  <h3 className="font-display font-bold text-stone-100">{ach.name}</h3>
                  <p className="mt-1 text-xs text-stone-400">{ach.description}</p>
                  <div className="mt-2 font-mono-num text-[11px] text-amber-300">
                    +{ach.rewardCoins}g · +{ach.rewardDiamonds} Gems · +{ach.rewardXp} XP
                  </div>
                </div>
              </div>
              {unlocked && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

export const OverlayResultModals: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const save = useGameStore((s) => s.save);
  const lastRewardSummary = useGameStore((s) => s.lastRewardSummary);
  const setScreen = useGameStore((s) => s.setScreen);
  const manualSave = useGameStore((s) => s.manualSave);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const launchLevel = useGameStore((s) => s.launchLevel);
  const respawnAtCheckpoint = useGameStore((s) => s.respawnAtCheckpoint);
  const retryCurrentLevel = useGameStore((s) => s.retryCurrentLevel);

  if (screen === ScreenState.NEW_GAME) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
        <div className="max-w-md w-full rounded-xl border border-stone-700 bg-[#12171e] p-6 shadow-2xl">
          <h2 className="font-display text-xl font-bold text-amber-300">Start New Expedition?</h2>
          <p className="mt-2 text-sm text-stone-300">
            Starting a new game resets your current coins, inventory, and unlocked levels while preserving your graphics and audio settings.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              onClick={() => setScreen(ScreenState.MAIN_MENU)}
              className="rounded-lg border border-stone-700 px-4 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={startNewGame}
              className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              Start Fresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === ScreenState.PAUSED) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
        <div className="max-w-sm w-full rounded-xl border border-stone-700 bg-[#12171e] p-6 shadow-2xl space-y-2.5">
          <h2 className="font-display text-2xl font-bold text-amber-300 text-center mb-4">Expedition Paused</h2>
          <button
            onClick={() => setScreen(ScreenState.PLAYING)}
            className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
          >
            Resume Game
          </button>
          <button
            onClick={() => {
              manualSave();
            }}
            className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
          >
            Save Progress
          </button>
          <button
            onClick={() => setScreen(ScreenState.INVENTORY)}
            className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
          >
            Inventory
          </button>
          <button
            onClick={() => setScreen(ScreenState.SHOP)}
            className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
          >
            Outfitter Shop
          </button>
          <button
            onClick={() => setScreen(ScreenState.WORLD_SELECT)}
            className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
          >
            World Selection
          </button>
          <button
            onClick={() => setScreen(ScreenState.SETTINGS)}
            className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
          >
            Settings
          </button>
          <button
            onClick={() => setScreen(ScreenState.MAIN_MENU)}
            className="w-full rounded-lg border border-red-900/60 bg-red-950/35 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-950/60 cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    );
  }

  if (screen === ScreenState.VICTORY && lastRewardSummary) {
    const nextId = Math.min(105, save.currentLevelId + 1);
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
        <div className="max-w-md w-full rounded-xl border border-amber-500/50 bg-[#12171e] p-6 text-center shadow-2xl">
          <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
          <h2 className="mt-3 font-display text-2xl font-bold text-amber-300">Mission Accomplished</h2>
          <p className="mt-1 text-sm text-stone-300">{lastRewardSummary.levelName}</p>

          <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-stone-800 bg-[#0d1217] p-4 font-mono-num">
            <div>
              <div className="text-xs text-stone-400">Gold</div>
              <div className="text-base font-bold text-amber-300">+{lastRewardSummary.coins}</div>
            </div>
            <div>
              <div className="text-xs text-stone-400">Diamonds</div>
              <div className="text-base font-bold text-cyan-300">+{lastRewardSummary.diamonds}</div>
            </div>
            <div>
              <div className="text-xs text-stone-400">XP</div>
              <div className="text-base font-bold text-emerald-300">+{lastRewardSummary.xp}</div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            {save.currentLevelId < 105 && (
              <button
                onClick={() => launchLevel(nextId, true)}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-amber-500 py-3 text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Next Mission (Level {nextId})</span>
              </button>
            )}
            <button
              onClick={() => setScreen(ScreenState.LEVEL_SELECT)}
              className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
            >
              Mission Select
            </button>
            <button
              onClick={() => setScreen(ScreenState.MAIN_MENU)}
              className="w-full rounded-lg border border-stone-800 py-2.5 text-xs font-medium text-stone-400 hover:text-white cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === ScreenState.GAME_OVER) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-4">
        <div className="max-w-md w-full rounded-xl border border-red-500/40 bg-[#140e10] p-6 text-center shadow-2xl">
          <h2 className="font-display text-3xl font-bold text-red-400">Explorer Fallen</h2>
          <p className="mt-2 text-sm text-stone-300">
            Your expedition encountered fatal peril, but your discovered coins, XP, and items remain safe.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              onClick={respawnAtCheckpoint}
              className="w-full rounded-lg bg-amber-500 py-3 text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              Respawn at Checkpoint
            </button>
            <button
              onClick={retryCurrentLevel}
              className="w-full rounded-lg border border-stone-700 bg-stone-900 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800 cursor-pointer"
            >
              Restart Mission
            </button>
            <button
              onClick={() => setScreen(ScreenState.MAIN_MENU)}
              className="w-full rounded-lg border border-stone-800 py-2.5 text-xs font-medium text-stone-400 hover:text-white cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
