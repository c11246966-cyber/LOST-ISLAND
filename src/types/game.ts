export enum WorldId {
  MYSTERY_JUNGLE = 'mystery_jungle',
  LOST_DESERT = 'lost_desert',
  FROZEN_KINGDOM = 'frozen_kingdom',
  DEEP_OCEAN = 'deep_ocean',
  DARK_KINGDOM = 'dark_kingdom',
}

export enum MissionType {
  EXPLORATION = 'Exploration',
  TREASURE_HUNT = 'Treasure Hunt',
  SURVIVAL = 'Survival',
  RESCUE = 'Rescue',
  COMBAT = 'Combat',
  PUZZLE = 'Puzzle',
  BOSS_BATTLE = 'Boss Battle',
  SECRET = 'Secret Mission',
}

export enum Difficulty {
  SCOUT = 'Scout',
  ADVENTURER = 'Adventurer',
  VETERAN = 'Veteran',
  MASTER = 'Master',
  APEX = 'Apex',
}

export enum QualityPreset {
  LOW = 'Low',
  MEDIUM = 'Medium',
  HIGH = 'High',
  ULTRA = 'Ultra',
}

export enum ControlMode {
  AUTO = 'Auto',
  PC = 'PC',
  TOUCH = 'Touch',
}

export enum WeatherType {
  CLEAR = 'Clear',
  MIST = 'Mist',
  RAIN = 'Rain & Thunder',
  SANDSTORM = 'Sandstorm',
  BLIZZARD = 'Blizzard',
  ABYSSAL_CURRENT = 'Abyssal Current',
  ASH_STORM = 'Volcanic Ash',
}

export enum ScreenState {
  MAIN_MENU = 'main_menu',
  NEW_GAME = 'new_game',
  CHARACTER_SELECT = 'character_select',
  WORLD_SELECT = 'world_select',
  LEVEL_SELECT = 'level_select',
  PLAYING = 'playing',
  PAUSED = 'paused',
  INVENTORY = 'inventory',
  MAP = 'map',
  MISSIONS = 'missions',
  SHOP = 'shop',
  SETTINGS = 'settings',
  VICTORY = 'victory',
  GAME_OVER = 'game_over',
  ACHIEVEMENTS = 'achievements',
  DAILY_REWARDS = 'daily_rewards',
}

export type WeaponCategory = 'melee' | 'ranged';

export interface WeaponDefinition {
  id: string;
  name: string;
  category: WeaponCategory;
  damage: number;
  range: number;
  cooldown: number;
  staminaCost: number;
  ammoType?: 'arrow' | 'crystal_bolt';
  priceCoins: number;
  priceDiamonds: number;
  description: string;
  color: string;
  accentColor: string;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  title: string;
  description: string;
  speedBonus: number;
  healthBonus: number;
  staminaBonus: number;
  damageBonus: number;
  coatColor: string;
  pantsColor: string;
  accentColor: string;
  hatColor: string;
  unlockCostDiamonds: number;
}

export type ItemCategory = 'weapon' | 'consumable' | 'armor' | 'treasure' | 'relic' | 'skin' | 'ammo';

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  quantity: number;
  valueCoins: number;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  healAmount?: number;
  armorBonus?: number;
  equipped?: boolean;
}

export interface ShopItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  priceCoins: number;
  priceDiamonds: number;
  quantity: number;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  healAmount?: number;
  armorBonus?: number;
  weaponId?: string;
  characterId?: string;
}

export interface ObjectiveTarget {
  id: string;
  label: string;
  type: 'collect_coins' | 'collect_relics' | 'defeat_enemies' | 'defeat_boss' | 'reach_zone' | 'open_chests' | 'solve_puzzle' | 'rescue_npc' | 'survive_time';
  targetCount: number;
  targetZoneName?: string;
  targetPosition?: [number, number, number];
}

export interface EnemySpawnConfig {
  archetype: 'panther' | 'stone_guardian' | 'jungle_spider' | 'desert_scorpion' | 'sand_mummy' | 'frost_wolf' | 'ice_golem' | 'abyssal_stalker' | 'magma_imp' | 'world_boss';
  name: string;
  count: number;
  hp: number;
  damage: number;
  speed: number;
  isBoss?: boolean;
}

export interface LevelDefinition {
  id: number;
  worldId: WorldId;
  worldLevelNumber: number;
  name: string;
  storyDescription: string;
  missionType: MissionType;
  difficulty: Difficulty;
  objectives: ObjectiveTarget[];
  enemies: EnemySpawnConfig[];
  collectibleCoins: number;
  collectibleRelics: number;
  chestCount: number;
  puzzlePillars: number;
  rescueNPCName?: string;
  weather: WeatherType;
  timeOfDayStart: number; // 0..24
  rewards: {
    coins: number;
    diamonds: number;
    xp: number;
    bonusItemId?: string;
  };
  unlockRequirement: {
    previousLevelId: number | null;
    minExplorerLevel: number;
  };
}

export interface LandmarkDefinition {
  id: string;
  name: string;
  kind: 'temple' | 'waterfall' | 'cave' | 'pyramid' | 'oasis' | 'citadel' | 'ice_cave' | 'sunken_ship' | 'ruins' | 'fortress' | 'checkpoint';
  position: [number, number, number];
  radius: number;
  description: string;
  fastTravel: boolean;
}

export interface WorldDefinition {
  id: WorldId;
  order: number;
  name: string;
  subtitle: string;
  description: string;
  imagePath: string;
  skyColor: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  hemiSkyColor: string;
  hemiGroundColor: string;
  terrainPrimaryColor: string;
  terrainSecondaryColor: string;
  waterColor: string;
  waterLevel: number;
  isUnderwater?: boolean;
  hasLava?: boolean;
  defaultWeather: WeatherType;
  landmarks: LandmarkDefinition[];
  npc: {
    name: string;
    role: string;
    position: [number, number, number];
    greetings: string[];
  };
  bossName: string;
  unlockRequirementWorldId: WorldId | null;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
  metric: 'coins_collected' | 'enemies_defeated' | 'chests_opened' | 'missions_completed' | 'worlds_unlocked' | 'puzzles_solved' | 'bosses_defeated';
  target: number;
}

export interface GameSettings {
  quality: QualityPreset;
  cameraSensitivity: number;
  invertY: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  controlMode: ControlMode;
  dynamicWeather: boolean;
  dayNightCycle: boolean;
  eightDMode: boolean;
}

export interface SaveData {
  version: number;
  hasStarted: boolean;
  currentWorldId: WorldId;
  currentLevelId: number;
  selectedCharacterId: string;
  unlockedCharacterIds: string[];
  equippedMeleeId: string;
  equippedRangedId: string;
  equippedArmorId: string | null;
  weaponUpgrades: Record<string, number>;
  playerPosition: [number, number, number];
  checkpointPosition: [number, number, number];
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  coins: number;
  diamonds: number;
  xp: number;
  explorerLevel: number;
  ammoArrows: number;
  ammoBolts: number;
  inventory: InventoryItem[];
  completedLevelIds: number[];
  unlockedLevelIds: number[];
  unlockedWorldIds: WorldId[];
  unlockedAchievements: string[];
  stats: {
    coinsCollected: number;
    enemiesDefeated: number;
    chestsOpened: number;
    missionsCompleted: number;
    puzzlesSolved: number;
    bossesDefeated: number;
  };
  dailyReward: {
    lastClaimDate: string | null;
    streak: number;
  };
  settings: GameSettings;
  lastSavedAt: string;
}

export interface MinimapEntity {
  id: string;
  kind: 'enemy' | 'boss' | 'coin' | 'relic' | 'chest' | 'npc' | 'checkpoint' | 'puzzle' | 'objective';
  x: number;
  z: number;
  label?: string;
}

export interface ActiveObjectiveProgress {
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
}
