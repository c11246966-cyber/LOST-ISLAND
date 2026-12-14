import {
  ControlMode,
  GameSettings,
  InventoryItem,
  QualityPreset,
  SaveData,
  WorldId,
} from '../types/game';

const STORAGE_KEY = 'lost_world_last_explorer_save_v1';
const IDB_NAME = 'LostWorldDB';
const IDB_STORE = 'saves';
const IDB_KEY = 'primary';

export function createDefaultSettings(): GameSettings {
  return {
    quality: QualityPreset.HIGH,
    cameraSensitivity: 1.0,
    invertY: false,
    masterVolume: 0.75,
    musicVolume: 0.55,
    sfxVolume: 0.85,
    muted: false,
    controlMode: ControlMode.AUTO,
    dynamicWeather: true,
    dayNightCycle: true,
    eightDMode: true,
  };
}

export function createInitialInventory(): InventoryItem[] {
  return [
    {
      id: 'machete',
      name: "Explorer's Machete",
      category: 'weapon',
      description: 'Balanced tempered steel blade built for clearing jungle brush and fending off predators.',
      quantity: 1,
      valueCoins: 0,
      rarity: 'Common',
      equipped: true,
    },
    {
      id: 'hunters_bow',
      name: "Hunter's Recurve Bow",
      category: 'weapon',
      description: 'Silent laminated longbow for precision long-range takedowns.',
      quantity: 1,
      valueCoins: 180,
      rarity: 'Common',
      equipped: true,
    },
    {
      id: 'health_kit',
      name: 'Field Medkit',
      category: 'consumable',
      description: 'Restores 55 Health immediately during combat or exploration.',
      quantity: 2,
      valueCoins: 60,
      rarity: 'Common',
      healAmount: 55,
    },
  ];
}

export function createNewSaveData(preserveSettings?: GameSettings): SaveData {
  return {
    version: 1,
    hasStarted: false,
    currentWorldId: WorldId.MYSTERY_JUNGLE,
    currentLevelId: 1,
    selectedCharacterId: 'elena',
    unlockedCharacterIds: ['elena', 'marcus'],
    equippedMeleeId: 'machete',
    equippedRangedId: 'hunters_bow',
    equippedArmorId: null,
    weaponUpgrades: {
      machete: 1,
      hunters_bow: 1,
    },
    playerPosition: [0, 1.5, 22],
    checkpointPosition: [0, 1.5, 22],
    health: 100,
    maxHealth: 100,
    stamina: 100,
    maxStamina: 100,
    coins: 120,
    diamonds: 5,
    xp: 0,
    explorerLevel: 1,
    ammoArrows: 20,
    ammoBolts: 8,
    inventory: createInitialInventory(),
    completedLevelIds: [],
    unlockedLevelIds: [1],
    unlockedWorldIds: [WorldId.MYSTERY_JUNGLE],
    unlockedAchievements: [],
    stats: {
      coinsCollected: 0,
      enemiesDefeated: 0,
      chestsOpened: 0,
      missionsCompleted: 0,
      puzzlesSolved: 0,
      bossesDefeated: 0,
    },
    dailyReward: {
      lastClaimDate: null,
      streak: 0,
    },
    settings: preserveSettings ?? createDefaultSettings(),
    lastSavedAt: new Date().toISOString(),
  };
}

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIDB(data: SaveData): Promise<void> {
  const db = await openIDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB quota/sandbox issues silently; localStorage remains primary
  } finally {
    db.close();
  }
}

async function readIDB(): Promise<SaveData | null> {
  const db = await openIDB();
  if (!db) return null;
  try {
    return await new Promise<SaveData | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as SaveData) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

function mergeWithDefaults(parsed: Partial<SaveData>): SaveData {
  const base = createNewSaveData();
  return {
    ...base,
    ...parsed,
    settings: {
      ...base.settings,
      ...(parsed.settings || {}),
    },
    stats: {
      ...base.stats,
      ...(parsed.stats || {}),
    },
    dailyReward: {
      ...base.dailyReward,
      ...(parsed.dailyReward || {}),
    },
    weaponUpgrades: {
      ...base.weaponUpgrades,
      ...(parsed.weaponUpgrades || {}),
    },
    inventory: Array.isArray(parsed.inventory) && parsed.inventory.length > 0 ? parsed.inventory : base.inventory,
    unlockedLevelIds:
      Array.isArray(parsed.unlockedLevelIds) && parsed.unlockedLevelIds.length > 0
        ? parsed.unlockedLevelIds
        : [1],
    unlockedWorldIds:
      Array.isArray(parsed.unlockedWorldIds) && parsed.unlockedWorldIds.length > 0
        ? parsed.unlockedWorldIds
        : [WorldId.MYSTERY_JUNGLE],
  };
}

export class SaveManager {
  static loadSync(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return mergeWithDefaults(JSON.parse(raw) as Partial<SaveData>);
      }
    } catch {
      // ignore parse errors
    }
    return createNewSaveData();
  }

  static async loadAsync(): Promise<SaveData> {
    const syncData = this.loadSync();
    if (syncData.hasStarted) return syncData;
    const idbData = await readIDB();
    if (idbData) {
      const merged = mergeWithDefaults(idbData);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    }
    return syncData;
  }

  static save(data: SaveData): SaveData {
    const stamped: SaveData = {
      ...data,
      lastSavedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // ignore storage quota errors
    }
    void writeIDB(stamped);
    return stamped;
  }

  static clear(preserveSettings = true): SaveData {
    const current = this.loadSync();
    const fresh = createNewSaveData(preserveSettings ? current.settings : undefined);
    this.save(fresh);
    return fresh;
  }
}
