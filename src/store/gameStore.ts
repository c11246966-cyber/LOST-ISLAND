import { create } from 'zustand';
import { ACHIEVEMENTS, CHARACTERS, DAILY_REWARDS, SHOP_ITEMS, WEAPONS } from '../data/items';
import { getLevelById, getLevelsForWorld } from '../data/levels';
import { WORLDS } from '../data/worlds';
import { EightDEngine } from '../LostWorld8DEngine';
import { AudioManager } from '../systems/AudioManager';
import { SaveManager } from '../systems/SaveManager';
import {
  ActiveObjectiveProgress,
  ControlMode,
  GameSettings,
  InventoryItem,
  MinimapEntity,
  QualityPreset,
  SaveData,
  ScreenState,
  WeatherType,
  WorldId,
} from '../types/game';

export interface WorldEntityRuntime {
  id: string;
  kind: 'coin' | 'relic' | 'chest' | 'puzzle' | 'rescue_npc' | 'enemy';
  position: [number, number, number];
  collected?: boolean;
  opened?: boolean;
  activated?: boolean;
  rescued?: boolean;
  defeated?: boolean;
  hp?: number;
  maxHp?: number;
  isBoss?: boolean;
  name?: string;
}

export interface CombatDamageEvent {
  id: number;
  text: string;
  position: [number, number, number];
  color: string;
  createdAt: number;
}

export interface ProjectileRuntime {
  id: number;
  origin: [number, number, number];
  direction: [number, number, number];
  speed: number;
  damage: number;
  color: string;
  fromEnemy?: boolean;
  ttl: number;
}

export interface InteractivePrompt {
  id: string;
  label: string;
  kind: 'chest' | 'puzzle' | 'npc' | 'rescue' | 'checkpoint';
}

export interface GameRuntimeStore {
  screen: ScreenState;
  save: SaveData;
  isLoadingWorld: boolean;
  loadingLabel: string;
  timeOfDay: number;
  currentWeather: WeatherType;
  survivalTimer: number;
  activeDialogue: { speaker: string; role: string; lines: string[]; index: number } | null;
  interactivePrompt: InteractivePrompt | null;
  minimapEntities: MinimapEntity[];
  playerYaw: number;
  levelProgress: {
    coins: number;
    relics: number;
    chests: number;
    enemies: number;
    bossDefeated: boolean;
    puzzles: number;
    rescued: boolean;
    reachedZone: boolean;
    survivalSeconds: number;
  };
  activeBoss: { name: string; hp: number; maxHp: number } | null;
  toastMessage: string | null;
  lastRewardSummary: { coins: number; diamonds: number; xp: number; levelName: string; unlockedNext: boolean } | null;
  combatEvents: CombatDamageEvent[];
  projectiles: ProjectileRuntime[];
  sessionKey: number;

  // Actions
  setScreen: (screen: ScreenState) => void;
  initFromStorage: () => Promise<void>;
  startNewGame: () => void;
  continueGame: () => void;
  launchLevel: (levelId: number, resetPos?: boolean) => void;
  selectCharacter: (characterId: string) => void;
  unlockCharacter: (characterId: string) => void;
  updatePlayerPosition: (pos: [number, number, number], yaw: number) => void;
  setHealthAndStamina: (health: number, stamina: number) => void;
  damagePlayer: (amount: number) => void;
  healPlayer: (amount: number) => void;
  useConsumable: (itemId: string) => void;
  collectCoin: (amount?: number) => void;
  collectDiamond: (amount?: number) => void;
  collectRelic: () => void;
  openChest: () => void;
  activatePuzzlePillar: () => void;
  rescueNPC: () => void;
  reachTargetZone: () => void;
  recordEnemyDefeated: (isBoss: boolean, pos: [number, number, number]) => void;
  setActiveBoss: (boss: { name: string; hp: number; maxHp: number } | null) => void;
  setInteractivePrompt: (prompt: InteractivePrompt | null) => void;
  setMinimapEntities: (entities: MinimapEntity[]) => void;
  openNpcDialogue: (speaker: string, role: string, lines: string[]) => void;
  advanceDialogue: () => void;
  saveAtCheckpoint: (pos: [number, number, number], name: string) => void;
  fastTravelTo: (pos: [number, number, number], name: string) => void;
  tickSurvivalAndTime: (dt: number) => void;
  spawnProjectile: (p: Omit<ProjectileRuntime, 'id'>) => void;
  setProjectiles: (list: ProjectileRuntime[]) => void;
  consumeAmmo: (type: 'arrow' | 'crystal_bolt') => boolean;
  pushCombatEvent: (text: string, position: [number, number, number], color?: string) => void;
  buyShopItem: (itemId: string) => boolean;
  upgradeWeapon: (weaponId: string) => boolean;
  equipItem: (itemId: string) => void;
  claimDailyReward: () => boolean;
  updateSettings: (partial: Partial<GameSettings>) => void;
  manualSave: () => void;
  resetSaveData: () => void;
  respawnAtCheckpoint: () => void;
  retryCurrentLevel: () => void;
  showToast: (msg: string) => void;
  getObjectivesProgress: () => ActiveObjectiveProgress[];
}

let eventCounter = 1;
let toastTimer: number | null = null;

function computeExplorerLevel(xp: number): number {
  return Math.max(1, Math.floor(1 + Math.sqrt(xp / 120)));
}

function checkAchievements(save: SaveData): { nextSave: SaveData; newlyUnlocked: string[] } {
  const newlyUnlocked: string[] = [];
  let bonusCoins = 0;
  let bonusDiamonds = 0;
  let bonusXp = 0;

  for (const ach of ACHIEVEMENTS) {
    if (save.unlockedAchievements.includes(ach.id)) continue;
    let val = 0;
    if (ach.metric === 'coins_collected') val = save.stats.coinsCollected;
    else if (ach.metric === 'enemies_defeated') val = save.stats.enemiesDefeated;
    else if (ach.metric === 'chests_opened') val = save.stats.chestsOpened;
    else if (ach.metric === 'missions_completed') val = save.stats.missionsCompleted;
    else if (ach.metric === 'puzzles_solved') val = save.stats.puzzlesSolved;
    else if (ach.metric === 'bosses_defeated') val = save.stats.bossesDefeated;
    else if (ach.metric === 'worlds_unlocked') val = save.unlockedWorldIds.length;

    if (val >= ach.target) {
      newlyUnlocked.push(ach.id);
      bonusCoins += ach.rewardCoins;
      bonusDiamonds += ach.rewardDiamonds;
      bonusXp += ach.rewardXp;
    }
  }

  if (newlyUnlocked.length === 0) return { nextSave: save, newlyUnlocked };
  const nextXp = save.xp + bonusXp;
  return {
    newlyUnlocked,
    nextSave: {
      ...save,
      coins: save.coins + bonusCoins,
      diamonds: save.diamonds + bonusDiamonds,
      xp: nextXp,
      explorerLevel: computeExplorerLevel(nextXp),
      unlockedAchievements: [...save.unlockedAchievements, ...newlyUnlocked],
    },
  };
}

function evaluateLevelCompletion(state: GameRuntimeStore): boolean {
  const level = getLevelById(state.save.currentLevelId);
  const p = state.levelProgress;
  return level.objectives.every((obj) => {
    switch (obj.type) {
      case 'collect_coins':
        return p.coins >= obj.targetCount;
      case 'collect_relics':
        return p.relics >= obj.targetCount;
      case 'open_chests':
        return p.chests >= obj.targetCount;
      case 'defeat_enemies':
        return p.enemies >= obj.targetCount;
      case 'defeat_boss':
        return p.bossDefeated;
      case 'solve_puzzle':
        return p.puzzles >= obj.targetCount;
      case 'rescue_npc':
        return p.rescued;
      case 'reach_zone':
        return p.reachedZone;
      case 'survive_time':
        return p.survivalSeconds >= obj.targetCount;
      default:
        return false;
    }
  });
}

function completeCurrentLevel(state: GameRuntimeStore): Partial<GameRuntimeStore> {
  const level = getLevelById(state.save.currentLevelId);
  const alreadyDone = state.save.completedLevelIds.includes(level.id);
  const rewardCoins = alreadyDone ? Math.round(level.rewards.coins * 0.35) : level.rewards.coins;
  const rewardDiamonds = alreadyDone ? 1 : level.rewards.diamonds;
  const rewardXp = alreadyDone ? Math.round(level.rewards.xp * 0.4) : level.rewards.xp;

  const nextCompleted = alreadyDone ? state.save.completedLevelIds : [...state.save.completedLevelIds, level.id];
  const nextLevelId = level.id < 105 ? level.id + 1 : level.id;
  const nextUnlockedLevels = state.save.unlockedLevelIds.includes(nextLevelId)
    ? state.save.unlockedLevelIds
    : [...state.save.unlockedLevelIds, nextLevelId];

  // Unlock next world when boss (level 20 of world) or secret (21) is beaten, OR when >= 5 levels of current world complete?
  // Prompt: "Make World 1 playable first. Other worlds should have their level data, unlock rules and planned content ready..."
  // Let's unlock the next world automatically when the World Boss (worldLevelNumber === 20) is defeated OR when level 21 unlocks!
  const nextLevelDef = getLevelById(nextLevelId);
  const nextUnlockedWorlds = [...state.save.unlockedWorldIds];
  if (level.worldLevelNumber >= 20 && !nextUnlockedWorlds.includes(nextLevelDef.worldId)) {
    nextUnlockedWorlds.push(nextLevelDef.worldId);
  }
  // Also unlock World 2 after completing World 1's 20th level (Boss), AND if any level in a world is unlocked, ensure that world is unlocked
  const worldLevels = getLevelsForWorld(level.worldId);
  const worldBossId = worldLevels[19]?.id;
  if (worldBossId && nextCompleted.includes(worldBossId)) {
    const worldOrder = WORLDS[level.worldId].order;
    const nextWorldEntry = Object.values(WORLDS).find((w) => w.order === worldOrder + 1);
    if (nextWorldEntry && !nextUnlockedWorlds.includes(nextWorldEntry.id)) {
      nextUnlockedWorlds.push(nextWorldEntry.id);
      const firstOfNext = getLevelsForWorld(nextWorldEntry.id)[0];
      if (firstOfNext && !nextUnlockedLevels.includes(firstOfNext.id)) {
        nextUnlockedLevels.push(firstOfNext.id);
      }
    }
  }

  let nextInventory = [...state.save.inventory];
  if (!alreadyDone && level.rewards.bonusItemId) {
    const shopDef = SHOP_ITEMS.find((s) => s.id === level.rewards.bonusItemId);
    if (shopDef) {
      const existingIdx = nextInventory.findIndex((i) => i.id === shopDef.id);
      if (existingIdx >= 0) {
        nextInventory[existingIdx] = {
          ...nextInventory[existingIdx],
          quantity: nextInventory[existingIdx].quantity + shopDef.quantity,
        };
      } else {
        nextInventory.push({
          id: shopDef.id,
          name: shopDef.name,
          category: shopDef.category,
          description: shopDef.description,
          quantity: shopDef.quantity,
          valueCoins: shopDef.priceCoins,
          rarity: shopDef.rarity,
          healAmount: shopDef.healAmount,
          armorBonus: shopDef.armorBonus,
        });
      }
    }
  }

  const nextXp = state.save.xp + rewardXp;
  let updatedSave: SaveData = {
    ...state.save,
    coins: state.save.coins + rewardCoins,
    diamonds: state.save.diamonds + rewardDiamonds,
    xp: nextXp,
    explorerLevel: computeExplorerLevel(nextXp),
    inventory: nextInventory,
    completedLevelIds: nextCompleted,
    unlockedLevelIds: nextUnlockedLevels,
    unlockedWorldIds: nextUnlockedWorlds,
    stats: {
      ...state.save.stats,
      missionsCompleted: alreadyDone ? state.save.stats.missionsCompleted : state.save.stats.missionsCompleted + 1,
    },
  };

  const ach = checkAchievements(updatedSave);
  updatedSave = SaveManager.save(ach.nextSave);
  AudioManager.playSfx('victory');

  return {
    save: updatedSave,
    screen: ScreenState.VICTORY,
    lastRewardSummary: {
      coins: rewardCoins,
      diamonds: rewardDiamonds,
      xp: rewardXp,
      levelName: level.name,
      unlockedNext: !alreadyDone && nextLevelId !== level.id,
    },
  };
}

export const useGameStore = create<GameRuntimeStore>((set, get) => {
  const initialSave = SaveManager.loadSync();
  AudioManager.setVolumes(
    initialSave.settings.masterVolume,
    initialSave.settings.musicVolume,
    initialSave.settings.sfxVolume,
    initialSave.settings.muted
  );
  AudioManager.setEightDEnabled(initialSave.settings.eightDMode ?? true);

  return {
    screen: ScreenState.MAIN_MENU,
    save: initialSave,
    isLoadingWorld: false,
    loadingLabel: 'Preparing Mystery Jungle...',
    timeOfDay: 10,
    currentWeather: WeatherType.MIST,
    survivalTimer: 0,
    activeDialogue: null,
    interactivePrompt: null,
    minimapEntities: [],
    playerYaw: Math.PI,
    levelProgress: {
      coins: 0,
      relics: 0,
      chests: 0,
      enemies: 0,
      bossDefeated: false,
      puzzles: 0,
      rescued: false,
      reachedZone: false,
      survivalSeconds: 0,
    },
    activeBoss: null,
    toastMessage: null,
    lastRewardSummary: null,
    combatEvents: [],
    projectiles: [],
    sessionKey: 1,

    setScreen: (screen) => {
      AudioManager.playSfx('click');
      if (screen !== ScreenState.PLAYING) {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      }
      set({ screen });
    },

    initFromStorage: async () => {
      const loaded = await SaveManager.loadAsync();
      AudioManager.setVolumes(
        loaded.settings.masterVolume,
        loaded.settings.musicVolume,
        loaded.settings.sfxVolume,
        loaded.settings.muted
      );
      AudioManager.setEightDEnabled(loaded.settings.eightDMode ?? true);
      set({ save: loaded });
    },

    startNewGame: () => {
      AudioManager.unlock();
      AudioManager.playSfx('click');
      const fresh = SaveManager.clear(true);
      fresh.hasStarted = true;
      SaveManager.save(fresh);
      set({ save: fresh });
      get().launchLevel(1, true);
    },

    continueGame: () => {
      AudioManager.unlock();
      AudioManager.playSfx('click');
      const { save } = get();
      if (!save.hasStarted) {
        get().startNewGame();
        return;
      }
      get().launchLevel(save.currentLevelId, false);
    },

    launchLevel: (levelId, resetPos = true) => {
      AudioManager.unlock();
      const level = getLevelById(levelId);
      const world = WORLDS[level.worldId];
      const char = CHARACTERS.find((c) => c.id === get().save.selectedCharacterId) || CHARACTERS[0];
      const maxHealth = 100 + char.healthBonus;
      const maxStamina = 100 + char.staminaBonus;

      const campPos: [number, number, number] = [0, 1.5, 20];
      const currentSave = get().save;
      const spawnPos: [number, number, number] =
        !resetPos && currentSave.currentWorldId === level.worldId
          ? currentSave.playerPosition
          : campPos;

      const nextSave = SaveManager.save({
        ...currentSave,
        hasStarted: true,
        currentWorldId: level.worldId,
        currentLevelId: level.id,
        playerPosition: spawnPos,
        checkpointPosition: campPos,
        maxHealth,
        health: maxHealth,
        maxStamina,
        stamina: maxStamina,
      });

      const hasBoss = level.enemies.some((e) => e.isBoss);
      AudioManager.startWorldSoundscape(level.worldId, level.weather, hasBoss);

      set((state) => ({
        save: nextSave,
        isLoadingWorld: true,
        loadingLabel: `Entering ${world.name} · Level ${level.worldLevelNumber}: ${level.name}`,
        screen: ScreenState.PLAYING,
        timeOfDay: level.timeOfDayStart,
        currentWeather: nextSave.settings.dynamicWeather ? level.weather : WeatherType.CLEAR,
        survivalTimer: 0,
        activeDialogue: null,
        interactivePrompt: null,
        activeBoss: null,
        combatEvents: [],
        projectiles: [],
        lastRewardSummary: null,
        sessionKey: state.sessionKey + 1,
        levelProgress: {
          coins: 0,
          relics: 0,
          chests: 0,
          enemies: 0,
          bossDefeated: false,
          puzzles: 0,
          rescued: false,
          reachedZone: false,
          survivalSeconds: 0,
        },
      }));

      window.setTimeout(() => {
        set({ isLoadingWorld: false });
      }, 550);
    },

    selectCharacter: (characterId) => {
      AudioManager.playSfx('click');
      const { save } = get();
      if (!save.unlockedCharacterIds.includes(characterId)) return;
      const char = CHARACTERS.find((c) => c.id === characterId) || CHARACTERS[0];
      const nextSave = SaveManager.save({
        ...save,
        selectedCharacterId: characterId,
        maxHealth: 100 + char.healthBonus,
        health: Math.min(save.health, 100 + char.healthBonus),
        maxStamina: 100 + char.staminaBonus,
      });
      set({ save: nextSave });
      get().showToast(`Explorer switched to ${char.name}`);
    },

    unlockCharacter: (characterId) => {
      const char = CHARACTERS.find((c) => c.id === characterId);
      const { save } = get();
      if (!char || save.unlockedCharacterIds.includes(characterId)) return;
      if (save.diamonds < char.unlockCostDiamonds) {
        get().showToast(`Need ${char.unlockCostDiamonds} Diamonds to unlock ${char.name}`);
        return;
      }
      AudioManager.playSfx('diamond');
      const nextSave = SaveManager.save({
        ...save,
        diamonds: save.diamonds - char.unlockCostDiamonds,
        unlockedCharacterIds: [...save.unlockedCharacterIds, characterId],
        selectedCharacterId: characterId,
      });
      set({ save: nextSave });
      get().showToast(`Unlocked ${char.name}!`);
    },

    updatePlayerPosition: (pos, yaw) => {
      set((state) => ({
        playerYaw: yaw,
        save: { ...state.save, playerPosition: pos },
      }));
    },

    setHealthAndStamina: (health, stamina) => {
      set((state) => ({
        save: {
          ...state.save,
          health: Math.max(0, Math.min(state.save.maxHealth, health)),
          stamina: Math.max(0, Math.min(state.save.maxStamina, stamina)),
        },
      }));
    },

    damagePlayer: (amount) => {
      const state = get();
      if (state.screen !== ScreenState.PLAYING) return;
      const armor = state.save.inventory.find((i) => i.id === state.save.equippedArmorId);
      const mitigation = armor?.armorBonus ?? 0;
      const finalDmg = Math.max(1, Math.round(amount * (1 - mitigation)));
      const nextHp = Math.max(0, state.save.health - finalDmg);
      AudioManager.playSfx('hurt');
      EightDEngine.triggerImpact(Math.min(0.65, 0.25 + finalDmg * 0.012), 'hurt');
      state.pushCombatEvent(`-${finalDmg}`, state.save.playerPosition, '#ef4444');

      if (nextHp <= 0) {
        AudioManager.playSfx('gameover');
        const saved = SaveManager.save({ ...state.save, health: 0 });
        set({ save: saved, screen: ScreenState.GAME_OVER });
      } else {
        set({ save: { ...state.save, health: nextHp } });
      }
    },

    healPlayer: (amount) => {
      const { save } = get();
      const nextHp = Math.min(save.maxHealth, save.health + amount);
      set({ save: { ...save, health: nextHp } });
    },

    useConsumable: (itemId) => {
      const { save } = get();
      const idx = save.inventory.findIndex((i) => i.id === itemId && i.category === 'consumable' && i.quantity > 0);
      if (idx < 0) {
        get().showToast('No medkits left in inventory');
        return;
      }
      const item = save.inventory[idx];
      if (save.health >= save.maxHealth) {
        get().showToast('Health is already full');
        return;
      }
      AudioManager.playSfx('puzzle');
      EightDEngine.triggerImpact(0.15, 'heal');
      const nextInv = [...save.inventory];
      if (item.quantity <= 1) nextInv.splice(idx, 1);
      else nextInv[idx] = { ...item, quantity: item.quantity - 1 };

      const healed = Math.min(save.maxHealth, save.health + (item.healAmount || 50));
      const nextSave = SaveManager.save({
        ...save,
        health: healed,
        inventory: nextInv,
      });
      set({ save: nextSave });
      get().showToast(`Used ${item.name} (+${item.healAmount || 50} HP)`);
    },

    collectCoin: (amount = 10) => {
      AudioManager.playSfx('coin');
      set((state) => {
        const nextXp = state.save.xp + 5;
        let nextSave: SaveData = {
          ...state.save,
          coins: state.save.coins + amount,
          xp: nextXp,
          explorerLevel: computeExplorerLevel(nextXp),
          stats: { ...state.save.stats, coinsCollected: state.save.stats.coinsCollected + 1 },
        };
        nextSave = checkAchievements(nextSave).nextSave;
        const nextProgress = { ...state.levelProgress, coins: state.levelProgress.coins + 1 };
        const nextState = { ...state, save: nextSave, levelProgress: nextProgress };
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
    },

    collectDiamond: (amount = 2) => {
      AudioManager.playSfx('diamond');
      EightDEngine.triggerImpact(0.22, 'loot');
      set((state) => {
        const nextXp = state.save.xp + 25;
        const nextSave = SaveManager.save({
          ...state.save,
          diamonds: state.save.diamonds + amount,
          xp: nextXp,
          explorerLevel: computeExplorerLevel(nextXp),
        });
        return { save: nextSave };
      });
      get().showToast(`+${amount} Diamonds discovered`);
    },

    collectRelic: () => {
      AudioManager.playSfx('diamond');
      EightDEngine.triggerImpact(0.25, 'loot');
      set((state) => {
        const nextXp = state.save.xp + 35;
        const relicItem: InventoryItem = {
          id: `relic_${state.save.currentWorldId}_${Date.now()}`,
          name: `${WORLDS[state.save.currentWorldId].name} Relic`,
          category: 'relic',
          description: 'Ancient artifact recovered during expedition.',
          quantity: 1,
          valueCoins: 75,
          rarity: 'Rare',
        };
        const nextSave = SaveManager.save({
          ...state.save,
          xp: nextXp,
          explorerLevel: computeExplorerLevel(nextXp),
          inventory: [...state.save.inventory, relicItem],
        });
        const nextProgress = { ...state.levelProgress, relics: state.levelProgress.relics + 1 };
        const nextState = { ...state, save: nextSave, levelProgress: nextProgress };
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
      get().showToast('Ancient Relic recovered!');
    },

    openChest: () => {
      AudioManager.playSfx('chest');
      set((state) => {
        const bonusCoins = 35 + Math.floor(Math.random() * 25);
        const bonusDiamonds = Math.random() < 0.65 ? 1 : 2;
        const nextXp = state.save.xp + 30;
        let nextSave: SaveData = {
          ...state.save,
          coins: state.save.coins + bonusCoins,
          diamonds: state.save.diamonds + bonusDiamonds,
          xp: nextXp,
          explorerLevel: computeExplorerLevel(nextXp),
          stats: { ...state.save.stats, chestsOpened: state.save.stats.chestsOpened + 1 },
        };
        nextSave = SaveManager.save(checkAchievements(nextSave).nextSave);
        const nextProgress = { ...state.levelProgress, chests: state.levelProgress.chests + 1 };
        const nextState = { ...state, save: nextSave, levelProgress: nextProgress };
        get().showToast(`Chest opened: +${bonusCoins} Gold, +${bonusDiamonds} Diamond${bonusDiamonds > 1 ? 's' : ''}`);
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
    },

    activatePuzzlePillar: () => {
      AudioManager.playSfx('puzzle');
      set((state) => {
        const nextPuzzles = state.levelProgress.puzzles + 1;
        let nextSave = state.save;
        if (nextPuzzles >= 3) {
          nextSave = {
            ...nextSave,
            stats: { ...nextSave.stats, puzzlesSolved: nextSave.stats.puzzlesSolved + 1 },
          };
          nextSave = SaveManager.save(checkAchievements(nextSave).nextSave);
        }
        const nextProgress = { ...state.levelProgress, puzzles: nextPuzzles };
        const nextState = { ...state, save: nextSave, levelProgress: nextProgress };
        get().showToast(`Temple Rune Pillar attuned (${nextPuzzles}/3)`);
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
    },

    rescueNPC: () => {
      AudioManager.playSfx('victory');
      set((state) => {
        const nextProgress = { ...state.levelProgress, rescued: true };
        const nextState = { ...state, levelProgress: nextProgress };
        get().showToast('Stranded explorer rescued!');
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
    },

    reachTargetZone: () => {
      set((state) => {
        if (state.levelProgress.reachedZone) return state;
        AudioManager.playSfx('puzzle');
        const nextProgress = { ...state.levelProgress, reachedZone: true };
        const nextState = { ...state, levelProgress: nextProgress };
        get().showToast('Landmark destination reached!');
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
    },

    recordEnemyDefeated: (isBoss, pos) => {
      AudioManager.playSfx(isBoss ? 'victory' : 'hit');
      set((state) => {
        const coinGain = isBoss ? 120 : 18;
        const xpGain = isBoss ? 200 : 30;
        const nextXp = state.save.xp + xpGain;
        let nextSave: SaveData = {
          ...state.save,
          coins: state.save.coins + coinGain,
          xp: nextXp,
          explorerLevel: computeExplorerLevel(nextXp),
          stats: {
            ...state.save.stats,
            enemiesDefeated: state.save.stats.enemiesDefeated + 1,
            bossesDefeated: isBoss ? state.save.stats.bossesDefeated + 1 : state.save.stats.bossesDefeated,
          },
        };
        nextSave = SaveManager.save(checkAchievements(nextSave).nextSave);
        const nextProgress = {
          ...state.levelProgress,
          enemies: state.levelProgress.enemies + 1,
          bossDefeated: state.levelProgress.bossDefeated || isBoss,
        };
        const nextState = {
          ...state,
          save: nextSave,
          levelProgress: nextProgress,
          activeBoss: isBoss ? null : state.activeBoss,
        };
        state.pushCombatEvent(`+${coinGain}g`, pos, '#fbbf24');
        if (evaluateLevelCompletion(nextState)) {
          return { ...nextState, ...completeCurrentLevel(nextState) };
        }
        return nextState;
      });
    },

    setActiveBoss: (boss) => set({ activeBoss: boss }),
    setInteractivePrompt: (prompt) => set({ interactivePrompt: prompt }),
    setMinimapEntities: (entities) => set({ minimapEntities: entities }),

    openNpcDialogue: (speaker, role, lines) => {
      AudioManager.playSfx('click');
      set({ activeDialogue: { speaker, role, lines, index: 0 } });
    },

    advanceDialogue: () => {
      AudioManager.playSfx('click');
      set((state) => {
        if (!state.activeDialogue) return state;
        const nextIdx = state.activeDialogue.index + 1;
        if (nextIdx >= state.activeDialogue.lines.length) {
          return { activeDialogue: null };
        }
        return { activeDialogue: { ...state.activeDialogue, index: nextIdx } };
      });
    },

    saveAtCheckpoint: (pos, name) => {
      AudioManager.playSfx('puzzle');
      set((state) => {
        const nextSave = SaveManager.save({
          ...state.save,
          checkpointPosition: pos,
          playerPosition: pos,
          health: state.save.maxHealth,
          stamina: state.save.maxStamina,
        });
        return { save: nextSave };
      });
      get().showToast(`Checkpoint saved at ${name} · Health restored`);
    },

    fastTravelTo: (pos, name) => {
      AudioManager.playSfx('puzzle');
      set((state) => {
        const nextSave = SaveManager.save({
          ...state.save,
          playerPosition: pos,
          checkpointPosition: pos,
        });
        return {
          save: nextSave,
          screen: ScreenState.PLAYING,
          sessionKey: state.sessionKey + 1,
        };
      });
      get().showToast(`Fast traveled to ${name}`);
    },

    tickSurvivalAndTime: (dt) => {
      const state = get();
      if (state.screen !== ScreenState.PLAYING) return;
      const now = performance.now();
      const filteredEvents = state.combatEvents.filter((e) => now - e.createdAt < 900);

      let nextTime = state.timeOfDay;
      if (state.save.settings.dayNightCycle) {
        nextTime = (state.timeOfDay + dt * 0.08) % 24;
      }

      const level = getLevelById(state.save.currentLevelId);
      const hasSurvivalObj = level.objectives.some((o) => o.type === 'survive_time');
      let nextSurvival = state.levelProgress.survivalSeconds;
      if (hasSurvivalObj) {
        nextSurvival += dt;
      }

      if (hasSurvivalObj) {
        const nextProgress = { ...state.levelProgress, survivalSeconds: nextSurvival };
        const nextState = {
          ...state,
          timeOfDay: nextTime,
          combatEvents: filteredEvents,
          levelProgress: nextProgress,
        };
        if (evaluateLevelCompletion(nextState)) {
          set({ ...nextState, ...completeCurrentLevel(nextState) });
          return;
        }
        set({ timeOfDay: nextTime, combatEvents: filteredEvents, levelProgress: nextProgress });
      } else if (filteredEvents.length !== state.combatEvents.length || state.save.settings.dayNightCycle) {
        set({ timeOfDay: nextTime, combatEvents: filteredEvents });
      }
    },

    spawnProjectile: (p) => {
      set((state) => ({
        projectiles: [...state.projectiles, { ...p, id: eventCounter++ }],
      }));
    },

    setProjectiles: (list) => set({ projectiles: list }),

    consumeAmmo: (type) => {
      const { save } = get();
      if (type === 'arrow') {
        if (save.ammoArrows <= 0) {
          get().showToast('Out of Arrows! Buy more in the Shop.');
          return false;
        }
        set({ save: { ...save, ammoArrows: save.ammoArrows - 1 } });
        return true;
      } else {
        if (save.ammoBolts <= 0) {
          get().showToast('Out of Crystal Bolts! Buy more in the Shop.');
          return false;
        }
        set({ save: { ...save, ammoBolts: save.ammoBolts - 1 } });
        return true;
      }
    },

    pushCombatEvent: (text, position, color = '#ffffff') => {
      set((state) => ({
        combatEvents: [
          ...state.combatEvents.slice(-10),
          { id: eventCounter++, text, position, color, createdAt: performance.now() },
        ],
      }));
    },

    buyShopItem: (itemId) => {
      const def = SHOP_ITEMS.find((s) => s.id === itemId);
      const { save } = get();
      if (!def) return false;
      if (save.coins < def.priceCoins || save.diamonds < def.priceDiamonds) {
        get().showToast('Insufficient Coins or Diamonds');
        return false;
      }
      if (def.category === 'weapon' && save.inventory.some((i) => i.id === def.id)) {
        get().showToast('You already own this weapon');
        return false;
      }

      AudioManager.playSfx('coin');
      let nextArrows = save.ammoArrows;
      let nextBolts = save.ammoBolts;
      const nextInventory = [...save.inventory];

      if (def.id === 'arrows_bundle') {
        nextArrows += def.quantity;
      } else if (def.id === 'bolts_bundle') {
        nextBolts += def.quantity;
      } else {
        const existingIdx = nextInventory.findIndex((i) => i.id === def.id);
        if (existingIdx >= 0) {
          nextInventory[existingIdx] = {
            ...nextInventory[existingIdx],
            quantity: nextInventory[existingIdx].quantity + def.quantity,
          };
        } else {
          nextInventory.push({
            id: def.id,
            name: def.name,
            category: def.category,
            description: def.description,
            quantity: def.quantity,
            valueCoins: def.priceCoins,
            rarity: def.rarity,
            healAmount: def.healAmount,
            armorBonus: def.armorBonus,
          });
        }
      }

      const nextUpgrades = { ...save.weaponUpgrades };
      if (def.weaponId && !nextUpgrades[def.weaponId]) {
        nextUpgrades[def.weaponId] = 1;
      }

      const nextSave = SaveManager.save({
        ...save,
        coins: save.coins - def.priceCoins,
        diamonds: save.diamonds - def.priceDiamonds,
        ammoArrows: nextArrows,
        ammoBolts: nextBolts,
        inventory: nextInventory,
        weaponUpgrades: nextUpgrades,
      });

      set({ save: nextSave });
      get().showToast(`Purchased ${def.name}`);
      return true;
    },

    upgradeWeapon: (weaponId) => {
      const weapon = WEAPONS[weaponId];
      const { save } = get();
      if (!weapon) return false;
      const currentTier = save.weaponUpgrades[weaponId] || 1;
      if (currentTier >= 5) {
        get().showToast(`${weapon.name} is already Max Tier`);
        return false;
      }
      const costCoins = currentTier * 180;
      if (save.coins < costCoins) {
        get().showToast(`Need ${costCoins} Coins to upgrade`);
        return false;
      }
      AudioManager.playSfx('puzzle');
      const nextSave = SaveManager.save({
        ...save,
        coins: save.coins - costCoins,
        weaponUpgrades: { ...save.weaponUpgrades, [weaponId]: currentTier + 1 },
      });
      set({ save: nextSave });
      get().showToast(`${weapon.name} upgraded to Tier ${currentTier + 1}!`);
      return true;
    },

    equipItem: (itemId) => {
      const { save } = get();
      const item = save.inventory.find((i) => i.id === itemId);
      if (!item) return;
      AudioManager.playSfx('click');

      let equippedMeleeId = save.equippedMeleeId;
      let equippedRangedId = save.equippedRangedId;
      let equippedArmorId = save.equippedArmorId;

      if (item.category === 'weapon' && WEAPONS[item.id]) {
        if (WEAPONS[item.id].category === 'melee') equippedMeleeId = item.id;
        else equippedRangedId = item.id;
      } else if (item.category === 'armor') {
        equippedArmorId = item.id;
      } else if (item.category === 'consumable') {
        get().useConsumable(item.id);
        return;
      }

      const nextSave = SaveManager.save({
        ...save,
        equippedMeleeId,
        equippedRangedId,
        equippedArmorId,
      });
      set({ save: nextSave });
      get().showToast(`Equipped ${item.name}`);
    },

    claimDailyReward: () => {
      const { save } = get();
      const today = new Date().toISOString().slice(0, 10);
      if (save.dailyReward.lastClaimDate === today) {
        get().showToast("Today's expedition reward already claimed");
        return false;
      }
      const nextStreak = (save.dailyReward.streak % 7) + 1;
      const reward = DAILY_REWARDS[nextStreak - 1];
      AudioManager.playSfx('chest');
      const nextSave = SaveManager.save({
        ...save,
        coins: save.coins + reward.coins,
        diamonds: save.diamonds + reward.diamonds,
        dailyReward: {
          lastClaimDate: today,
          streak: nextStreak,
        },
      });
      set({ save: nextSave });
      get().showToast(`Day ${nextStreak} Reward: +${reward.coins} Gold & +${reward.diamonds} Diamonds!`);
      return true;
    },

    updateSettings: (partial) => {
      const { save } = get();
      const nextSettings: GameSettings = { ...save.settings, ...partial };
      AudioManager.setVolumes(
        nextSettings.masterVolume,
        nextSettings.musicVolume,
        nextSettings.sfxVolume,
        nextSettings.muted
      );
      AudioManager.setEightDEnabled(nextSettings.eightDMode ?? true);
      const nextSave = SaveManager.save({ ...save, settings: nextSettings });
      set({
        save: nextSave,
        currentWeather: nextSettings.dynamicWeather
          ? getLevelById(nextSave.currentLevelId).weather
          : WeatherType.CLEAR,
      });
    },

    manualSave: () => {
      AudioManager.playSfx('puzzle');
      const saved = SaveManager.save(get().save);
      set({ save: saved });
      get().showToast('Expedition progress saved');
    },

    resetSaveData: () => {
      const fresh = SaveManager.clear(true);
      set({ save: fresh, screen: ScreenState.MAIN_MENU });
      get().showToast('Save data reset');
    },

    respawnAtCheckpoint: () => {
      const { save } = get();
      AudioManager.playSfx('click');
      const nextSave = SaveManager.save({
        ...save,
        health: save.maxHealth,
        stamina: save.maxStamina,
        playerPosition: save.checkpointPosition,
      });
      set((state) => ({
        save: nextSave,
        screen: ScreenState.PLAYING,
        sessionKey: state.sessionKey + 1,
      }));
    },

    retryCurrentLevel: () => {
      get().launchLevel(get().save.currentLevelId, true);
    },

    showToast: (msg) => {
      if (toastTimer !== null) clearTimeout(toastTimer);
      set({ toastMessage: msg });
      toastTimer = window.setTimeout(() => {
        set({ toastMessage: null });
      }, 3200);
    },

    getObjectivesProgress: () => {
      const level = getLevelById(get().save.currentLevelId);
      const p = get().levelProgress;
      return level.objectives.map((obj) => {
        let current = 0;
        switch (obj.type) {
          case 'collect_coins':
            current = Math.min(obj.targetCount, p.coins);
            break;
          case 'collect_relics':
            current = Math.min(obj.targetCount, p.relics);
            break;
          case 'open_chests':
            current = Math.min(obj.targetCount, p.chests);
            break;
          case 'defeat_enemies':
            current = Math.min(obj.targetCount, p.enemies);
            break;
          case 'defeat_boss':
            current = p.bossDefeated ? 1 : 0;
            break;
          case 'solve_puzzle':
            current = Math.min(obj.targetCount, p.puzzles);
            break;
          case 'rescue_npc':
            current = p.rescued ? 1 : 0;
            break;
          case 'reach_zone':
            current = p.reachedZone ? 1 : 0;
            break;
          case 'survive_time':
            current = Math.min(obj.targetCount, Math.floor(p.survivalSeconds));
            break;
        }
        return {
          id: obj.id,
          label: obj.label,
          current,
          target: obj.targetCount,
          completed: current >= obj.targetCount,
        };
      });
    },
  };
});

export function getQualitySettings(quality: QualityPreset) {
  switch (quality) {
    case QualityPreset.LOW:
      return { dpr: 1, shadows: false, treeCount: 45, particleCount: 60, segments: 48 };
    case QualityPreset.MEDIUM:
      return { dpr: 1.25, shadows: true, treeCount: 70, particleCount: 120, segments: 64 };
    case QualityPreset.HIGH:
      return { dpr: 1.5, shadows: true, treeCount: 100, particleCount: 180, segments: 80 };
    case QualityPreset.ULTRA:
      return { dpr: 2, shadows: true, treeCount: 130, particleCount: 260, segments: 96 };
  }
}

export function isControlModeTouch(mode: ControlMode): boolean {
  if (mode === ControlMode.TOUCH) return true;
  if (mode === ControlMode.PC) return false;
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820;
}
