import {
  Difficulty,
  EnemySpawnConfig,
  LevelDefinition,
  MissionType,
  ObjectiveTarget,
  WeatherType,
  WorldId,
} from '../types/game';

interface WorldLevelTemplate {
  worldId: WorldId;
  worldIndex: number;
  weathers: WeatherType[];
  titles: string[];
  stories: string[];
  enemies: {
    scout: EnemySpawnConfig['archetype'];
    scoutName: string;
    heavy: EnemySpawnConfig['archetype'];
    heavyName: string;
    bossName: string;
  };
  zones: Array<{ name: string; pos: [number, number, number] }>;
}

const WORLD_TEMPLATES: WorldLevelTemplate[] = [
  {
    worldId: WorldId.MYSTERY_JUNGLE,
    worldIndex: 0,
    weathers: [WeatherType.CLEAR, WeatherType.MIST, WeatherType.RAIN],
    titles: [
      'Echoes in the Canopy',
      'The Jade Lagoon Trail',
      'Shrine of Three Runes',
      'Panther Territory',
      'Sunken Cavern Relics',
      'Lost Scout of the Rapids',
      'Sun-Crown Courtyard',
      'Monsoon Ambush',
      'Whispering Vine Bridge',
      'Vault of the First Warden',
      'Emerald Idol Hunt',
      'Crystal Hollow Depths',
      'Storm Over the Sanctuary',
      'Shadow of the Jaguar',
      'The Sealed Inner Sanctum',
      'Rescuing the Cartographer',
      'Tides of the Waterfall',
      'Relics of the High Priest',
      'Trial of Stone & Fang',
      'Kukulkan’s Awakening',
      'Secret: Crown of the Canopy',
    ],
    stories: [
      'Touch down in Mystery Jungle. Gather scattered expedition coins, open the base supply chest, and reach the Jade Cascade overlook.',
      'Follow the turquoise stream to recover submerged sun relics while fending off prowling jungle predators.',
      'Ancient stone rune pillars surround the Sun-Crown Temple. Attune all three runes to unlock the courtyard vault.',
      'Black jungle panthers have claimed the western ridge. Clear the threat and secure their hidden cache.',
      'Descend toward Crystal Hollow Cavern where glowing mineral veins conceal forgotten artifacts.',
      'An expedition scout vanished near the waterfall cliffs. Locate them safely and drive back nearby beasts.',
      'Storm the outer steps of the Sun-Crown Temple against awakened Stone Guardians.',
      'Heavy monsoon thunder rolls across the valley. Survive the ambush and gather gold before nightfall.',
      'Cross the river crossings to recover lost expedition chests guarded by venomous spiders.',
      'Break through the inner temple guard and claim the ceremonial Obsidian Relic.',
      'A collector’s trail leads to three hidden emerald idols scattered across the jungle.',
      'Navigate the echoing Crystal Hollow and shatter the guardians guarding its core.',
      'Lightning splits the sky while predators close in. Hold your ground and defeat the pack.',
      'Stalk the alpha shadow panthers deep in the emerald thicket.',
      'Decipher the temple’s triple-pillar seal under fire from ancient sentinels.',
      'Locate stranded archaeologist Dr. Lin near the northern ruins and clear their escape route.',
      'Swim across Jade Cascade Lagoon to salvage sunken golden chests.',
      'Ascend the temple stairs to retrieve the High Priest’s lost relics.',
      'Endure a multi-wave trial combining swift panthers and armored stone sentinels.',
      'Confront Kukulkan Stone Warden atop the Sun-Crown altar to claim the Jungle Star Shard!',
      'Secret Expedition: Uncover every hidden relic and defeat the guardian vanguard in one run.',
    ],
    enemies: {
      scout: 'panther',
      scoutName: 'Jungle Panther',
      heavy: 'stone_guardian',
      heavyName: 'Stone Guardian',
      bossName: 'Kukulkan Stone Warden',
    },
    zones: [
      { name: 'Jade Cascade Lagoon', pos: [42, 0, -14] },
      { name: 'Sun-Crown Temple', pos: [0, 0, -46] },
      { name: 'Crystal Hollow Cavern', pos: [-46, 0, -18] },
    ],
  },
  {
    worldId: WorldId.LOST_DESERT,
    worldIndex: 1,
    weathers: [WeatherType.CLEAR, WeatherType.SANDSTORM, WeatherType.CLEAR],
    titles: [
      'Sands of the Forgotten',
      'Mirage Oasis Supply',
      'Obelisks of Dawn',
      'Scorpion Nest',
      'Buried Caravan Gold',
      'Lost Dune Rider',
      'Steps of Solis Pyramid',
      'Howling Sandstorm',
      'Riddle of the Three Obelisks',
      'Mummy Guarded Vault',
      'Sunstone Scavenger',
      'Canyon of Shifting Gold',
      'Sirocco Ambush',
      'Venom in the Dunes',
      'Tomb of the Vizier',
      'Oasis Rescue',
      'Pyramid Apex Climb',
      'Relics of Pharaoh Ra',
      'Gauntlet of Sand & Stone',
      'Anubis Sand Colossus',
      'Secret: Eye of the Sun',
    ],
    stories: [
      'Cross the caravan ridge and gather ancient gold coins buried along the sunlit dunes.',
      'Reach the Mirage Palm Oasis and secure fresh supplies from the abandoned camp chests.',
      'Activate the solar rune obelisks aligned with the Great Pyramid of Solis.',
      'Armored desert scorpions swarm the southern ridge. Thin their numbers and claim the relic.',
      'Uncover gold caches left behind by a lost desert expedition.',
      'Track down the missing dune rider near the Sunken Obelisk Plaza.',
      'Scale the sandstone terraces of Solis Pyramid while battling undead guardians.',
      'Visibility drops as a fierce sandstorm erupts. Endure the storm and defeat raiders.',
      'Align three desert rune pillars to unseal the buried Pharaoh chamber.',
      'Defeat the risen Sand Mummies patrolling the obelisk plaza.',
      'Collect rare sunstone relics hidden around the oasis and pyramid perimeter.',
      'Brave the deep dune ridges to plunder twin golden chests.',
      'Survive an ambush of scorpions and mummies in the blinding desert haze.',
      'Clear the scorpion brood blocking the western obelisk trail.',
      'Unlock the Vizier’s seal and claim the ceremonial relics.',
      'Escort the stranded cartographer from the eastern dunes back to safety.',
      'Ascend to the pyramid summit and recover the solar idol.',
      'Retrieve three sacred pharaoh artifacts guarded by relentless sentinels.',
      'Overcome the united desert guardians before the final chamber opens.',
      'Defeat the towering Anubis Sand Colossus to claim the Desert Star Shard!',
      'Secret Expedition: Master the shifting sands and claim every hidden desert treasure.',
    ],
    enemies: {
      scout: 'desert_scorpion',
      scoutName: 'Giant Scorpion',
      heavy: 'sand_mummy',
      heavyName: 'Sand Mummy',
      bossName: 'Anubis Sand Colossus',
    },
    zones: [
      { name: 'Mirage Palm Oasis', pos: [44, 0, 4] },
      { name: 'Great Pyramid of Solis', pos: [0, 0, -48] },
      { name: 'Sunken Obelisk Plaza', pos: [-44, 0, -20] },
    ],
  },
  {
    worldId: WorldId.FROZEN_KINGDOM,
    worldIndex: 2,
    weathers: [WeatherType.CLEAR, WeatherType.BLIZZARD, WeatherType.MIST],
    titles: [
      'Frostwatch Crossing',
      'Glacial River Run',
      'Runes Under the Aurora',
      'Wolf Pack Ridge',
      'Sapphire Cavern Hoard',
      'Trapped Mountaineer',
      'Gates of Aurora Citadel',
      'Whiteout Survival',
      'Monoliths of Winter',
      'Ice Golem Vanguard',
      'Frozen Crown Relics',
      'Crystalline Abyss',
      'Blizzard Siege',
      'Silver Fang Hunt',
      'Heart of the Glacier',
      'Rescue at Frost Peak',
      'Frozen Lagoon Salvage',
      'Nordic Warlord Trove',
      'Trial of Permafrost',
      'Frostbite Yeti Sovereign',
      'Secret: Aurora’s Gift',
    ],
    stories: [
      'Step onto the crystalline snowfields and locate ancient coins frozen along the glacial path.',
      'Traverse the frozen river valley to reach Sapphire Ice Cavern.',
      'Attune three frost-covered rune pillars beneath the shimmering northern lights.',
      'Relentless frost wolves stalk the pine ridge. Drive them back.',
      'Raid frozen treasure chests tucked inside Sapphire Ice Cavern.',
      'Rescue a frostbitten mountaineer lost near the western glacier.',
      'Battle towering Ice Golems guarding the Aurora Citadel approach.',
      'A howling blizzard sweeps the peaks. Survive and eliminate all hostiles.',
      'Solve the winter monolith sequence to unlock the citadel inner keep.',
      'Shatter the Ice Golem vanguard patrolling the citadel bridge.',
      'Gather radiant frost relics scattered across the snowy highlands.',
      'Explore the glowing depths of Sapphire Cavern for hidden diamonds.',
      'Hold the Hearth perimeter against waves of winter predators.',
      'Hunt down the alpha frost wolves roaming the southern pass.',
      'Unlock the glacial vault using the three ancient rune seals.',
      'Locate and rescue the missing ranger near the frozen overlook.',
      'Recover sunken Nordic chests along the icy shoreline.',
      'Claim three ancient warlord relics from the citadel courtyard.',
      'Endure the harshest gauntlet of Frost Wolves and Ice Golems.',
      'Vanquish the Frostbite Yeti Sovereign to seize the Glacial Star Shard!',
      'Secret Expedition: Conquer the permafrost peaks and claim the Aurora Relic.',
    ],
    enemies: {
      scout: 'frost_wolf',
      scoutName: 'Frost Wolf',
      heavy: 'ice_golem',
      heavyName: 'Ice Golem',
      bossName: 'Frostbite Yeti Sovereign',
    },
    zones: [
      { name: 'Aurora Citadel', pos: [0, 0, -48] },
      { name: 'Sapphire Ice Cavern', pos: [-45, 0, -14] },
      { name: 'Frostwatch Hearth', pos: [0, 0, 20] },
    ],
  },
  {
    worldId: WorldId.DEEP_OCEAN,
    worldIndex: 3,
    weathers: [WeatherType.ABYSSAL_CURRENT, WeatherType.CLEAR, WeatherType.ABYSSAL_CURRENT],
    titles: [
      'Descent to the Reef',
      'The Sunken Galleon',
      'Coral Pillar Seal',
      'Abyssal Stalkers',
      'Captain’s Dubloons',
      'Marooned Diver',
      'Drowned Archway',
      'Tidal Surge Survival',
      'Triton’s Three Runes',
      'Galleon Hold Raiders',
      'Bioluminescent Pearls',
      'Trench of Echoes',
      'Midnight Current Ambush',
      'Predators of the Deep',
      'Sanctuary of Waves',
      'Salvaging the Submersible',
      'Sunken Armory Vault',
      'Crown of Atlantis',
      'Trial of the Trench',
      'Leviathan Abyssal Kraken',
      'Secret: Heart of the Sea',
    ],
    stories: [
      'Dive into the sunlit ocean trench and gather sunken coins among glowing coral.',
      'Swim east to explore the Sunken Galleon Wreck and inspect its cargo.',
      'Activate three submerged rune pillars swaying in the abyssal current.',
      'Swift Abyssal Stalkers circle the reef. Clear the waters safely.',
      'Open the pirate treasure chests resting near the galleon hull.',
      'Locate a stranded deep-sea diver near the coral arches.',
      'Push through the Drowned Arch Sanctuary against ocean guardians.',
      'Strong currents stir up hostile creatures. Survive and defeat the swarm.',
      'Unseal the sunken temple vault by activating all three coral runes.',
      'Defeat the creatures nesting inside the galleon wreckage.',
      'Harvest luminous abyssal pearls scattered across the ocean floor.',
      'Navigate the deep trench to secure ancient drowned chests.',
      'Repel an ambush of Abyssal Stalkers beneath the turquoise beams.',
      'Clear every predator patrolling the sunken temple perimeter.',
      'Unlock Triton’s sanctuary with the coral rune triad.',
      'Rescue the trapped salvage engineer near the western reef.',
      'Recover rare gilded armaments from the sunken warship.',
      'Collect the royal relics of the drowned kingdom.',
      'Survive the full fury of the abyssal guard.',
      'Defeat the Leviathan Abyssal Kraken to claim the Ocean Star Shard!',
      'Secret Expedition: Uncover the deepest pearl trove in the abyss.',
    ],
    enemies: {
      scout: 'abyssal_stalker',
      scoutName: 'Abyssal Stalker',
      heavy: 'stone_guardian',
      heavyName: 'Coral Colossus',
      bossName: 'Leviathan Abyssal Kraken',
    },
    zones: [
      { name: 'Sunken Galleon Wreck', pos: [40, 0, -12] },
      { name: 'Drowned Arch Sanctuary', pos: [0, 0, -48] },
      { name: 'Diving Bell Anchor', pos: [0, 0, 20] },
    ],
  },
  {
    worldId: WorldId.DARK_KINGDOM,
    worldIndex: 4,
    weathers: [WeatherType.ASH_STORM, WeatherType.CLEAR, WeatherType.ASH_STORM],
    titles: [
      'Ashen Threshold',
      'Molten River Crossing',
      'Obsidian Runes',
      'Magma Imp Swarm',
      'Forged in Cinders',
      'Fallen Sentinel',
      'Gates of Dread Fortress',
      'Eruption Survival',
      'Triad of the Caldera',
      'Basalt Wardens',
      'Ember Crown Relics',
      'Lava Vault Raid',
      'Ash Storm Onslaught',
      'Caldera Stalkers',
      'Seal of the Dark Throne',
      'Rescuing the Oathkeeper',
      'Obsidian Spire Ascent',
      'Relics of Doom',
      'The Final Vanguard',
      'Malakor, Lord of Cinders',
      'Secret: Eternal Explorer',
    ],
    stories: [
      'Enter the volcanic Dark Kingdom and gather ancient coins along the basalt ridge.',
      'Navigate carefully past molten lava channels to reach the eastern chests.',
      'Ignite three obsidian rune pillars around the fortress approach.',
      'Fierce Magma Imps erupt from the craters. Eliminate the swarm.',
      'Plunder iron-bound treasure chests near the cooling lava flows.',
      'Rescue a wounded Oathkeeper sentinel stranded near the caldera.',
      'Storm the obsidian walls of the Dread Fortress.',
      'Volcanic ash rains from above. Outlast the enemy assault.',
      'Break the caldera ward by attuning three obsidian pillars.',
      'Destroy the armored guardians defending the fortress bridge.',
      'Collect glowing ember relics scattered through the volcanic basin.',
      'Raid the hidden basalt vaults for rare diamonds and gold.',
      'Hold the Ashen Bastion against relentless cinder spawns.',
      'Hunt down every magma beast prowling the obsidian spires.',
      'Unlock the Dark Throne chamber through the ancient rune trial.',
      'Escort the captured scout out of the eastern lava fields.',
      'Climb the dread fortress ramparts to claim the war chests.',
      'Recover the final three mythic relics of the fallen realm.',
      'Defeat Malakor’s elite vanguard before the throne room opens.',
      'Face Malakor, Lord of Cinders, in the ultimate battle for the Lost World!',
      'Secret Expedition: Prove your mastery over the Dark Kingdom and claim immortality.',
    ],
    enemies: {
      scout: 'magma_imp',
      scoutName: 'Magma Imp',
      heavy: 'stone_guardian',
      heavyName: 'Obsidian Warden',
      bossName: 'Malakor, Lord of Cinders',
    },
    zones: [
      { name: 'Obsidian Dread Fortress', pos: [0, 0, -50] },
      { name: 'Ashen Bastion', pos: [0, 0, 22] },
    ],
  },
];

const MISSION_ROTATION: MissionType[] = [
  MissionType.EXPLORATION,
  MissionType.TREASURE_HUNT,
  MissionType.PUZZLE,
  MissionType.COMBAT,
  MissionType.TREASURE_HUNT,
  MissionType.RESCUE,
  MissionType.COMBAT,
  MissionType.SURVIVAL,
  MissionType.PUZZLE,
  MissionType.COMBAT,
  MissionType.TREASURE_HUNT,
  MissionType.EXPLORATION,
  MissionType.SURVIVAL,
  MissionType.COMBAT,
  MissionType.PUZZLE,
  MissionType.RESCUE,
  MissionType.TREASURE_HUNT,
  MissionType.EXPLORATION,
  MissionType.SURVIVAL,
  MissionType.BOSS_BATTLE,
  MissionType.SECRET,
];

function getDifficulty(worldIdx: number, localNum: number): Difficulty {
  const score = worldIdx * 20 + localNum;
  if (score <= 6) return Difficulty.SCOUT;
  if (score <= 22) return Difficulty.ADVENTURER;
  if (score <= 52) return Difficulty.VETERAN;
  if (score <= 84) return Difficulty.MASTER;
  return Difficulty.APEX;
}

export const LEVELS: LevelDefinition[] = (() => {
  const result: LevelDefinition[] = [];
  let globalId = 1;

  for (const tpl of WORLD_TEMPLATES) {
    for (let i = 0; i < 21; i++) {
      const localNum = i + 1;
      const missionType = MISSION_ROTATION[i];
      const difficulty = getDifficulty(tpl.worldIndex, localNum);
      const scale = 1 + tpl.worldIndex * 0.45 + i * 0.08;
      const targetZone = tpl.zones[i % tpl.zones.length];

      const objectives: ObjectiveTarget[] = [];
      const enemies: EnemySpawnConfig[] = [];
      let collectibleCoins = 8 + (i % 5) * 2;
      let collectibleRelics = 0;
      let chestCount = 1 + (i % 3);
      let puzzlePillars = 0;
      let rescueNPCName: string | undefined;

      if (missionType === MissionType.EXPLORATION) {
        collectibleCoins = localNum === 1 && tpl.worldIndex === 0 ? 5 : 8;
        collectibleRelics = localNum === 1 && tpl.worldIndex === 0 ? 1 : 2;
        objectives.push(
          {
            id: `obj_coins_${globalId}`,
            label: `Collect ${collectibleCoins} Gold Coins`,
            type: 'collect_coins',
            targetCount: collectibleCoins,
          },
          {
            id: `obj_zone_${globalId}`,
            label: `Reach ${targetZone.name}`,
            type: 'reach_zone',
            targetCount: 1,
            targetZoneName: targetZone.name,
            targetPosition: targetZone.pos,
          },
          {
            id: `obj_relic_${globalId}`,
            label: `Find ${collectibleRelics} Ancient Relic${collectibleRelics > 1 ? 's' : ''}`,
            type: 'collect_relics',
            targetCount: collectibleRelics,
          }
        );
        enemies.push({
          archetype: tpl.enemies.scout,
          name: tpl.enemies.scoutName,
          count: localNum === 1 && tpl.worldIndex === 0 ? 2 : 3 + Math.floor(i / 6),
          hp: Math.round(45 * scale),
          damage: Math.round(8 * scale),
          speed: 4.5 + tpl.worldIndex * 0.35,
        });
      } else if (missionType === MissionType.TREASURE_HUNT) {
        collectibleCoins = 10 + (i % 4) * 2;
        collectibleRelics = 2 + (i % 2);
        chestCount = 2 + (i % 2);
        objectives.push(
          {
            id: `obj_chests_${globalId}`,
            label: `Open ${chestCount} Treasure Chests`,
            type: 'open_chests',
            targetCount: chestCount,
          },
          {
            id: `obj_relics_${globalId}`,
            label: `Recover ${collectibleRelics} Ancient Relics`,
            type: 'collect_relics',
            targetCount: collectibleRelics,
          }
        );
        enemies.push({
          archetype: tpl.enemies.scout,
          name: tpl.enemies.scoutName,
          count: 3 + Math.floor(i / 5),
          hp: Math.round(52 * scale),
          damage: Math.round(10 * scale),
          speed: 4.8,
        });
      } else if (missionType === MissionType.PUZZLE) {
        puzzlePillars = 3;
        collectibleRelics = 1;
        objectives.push(
          {
            id: `obj_puzzle_${globalId}`,
            label: 'Activate 3 Temple Rune Pillars',
            type: 'solve_puzzle',
            targetCount: 3,
          },
          {
            id: `obj_relics_${globalId}`,
            label: 'Claim the Unsealed Relic',
            type: 'collect_relics',
            targetCount: 1,
          }
        );
        enemies.push({
          archetype: tpl.enemies.heavy,
          name: tpl.enemies.heavyName,
          count: 2 + Math.floor(i / 7),
          hp: Math.round(80 * scale),
          damage: Math.round(13 * scale),
          speed: 3.6,
        });
      } else if (missionType === MissionType.COMBAT) {
        const scoutCount = 3 + Math.floor(i / 5);
        const heavyCount = 1 + Math.floor(i / 8);
        const total = scoutCount + heavyCount;
        objectives.push({
          id: `obj_defeat_${globalId}`,
          label: `Defeat ${total} Hostile Creatures`,
          type: 'defeat_enemies',
          targetCount: total,
        });
        enemies.push(
          {
            archetype: tpl.enemies.scout,
            name: tpl.enemies.scoutName,
            count: scoutCount,
            hp: Math.round(55 * scale),
            damage: Math.round(10 * scale),
            speed: 5.0,
          },
          {
            archetype: tpl.enemies.heavy,
            name: tpl.enemies.heavyName,
            count: heavyCount,
            hp: Math.round(90 * scale),
            damage: Math.round(14 * scale),
            speed: 3.8,
          }
        );
      } else if (missionType === MissionType.SURVIVAL) {
        const enemyTotal = 4 + Math.floor(i / 4);
        objectives.push(
          {
            id: `obj_survive_${globalId}`,
            label: 'Survive for 45 Seconds',
            type: 'survive_time',
            targetCount: 45,
          },
          {
            id: `obj_defeat_${globalId}`,
            label: `Eliminate ${Math.min(enemyTotal, 4)} Ambushers`,
            type: 'defeat_enemies',
            targetCount: Math.min(enemyTotal, 4),
          }
        );
        enemies.push({
          archetype: tpl.enemies.scout,
          name: tpl.enemies.scoutName,
          count: enemyTotal,
          hp: Math.round(54 * scale),
          damage: Math.round(11 * scale),
          speed: 5.2,
        });
      } else if (missionType === MissionType.RESCUE) {
        rescueNPCName = tpl.worldIndex === 0 ? 'Dr. Lin (Stranded Scout)' : 'Stranded Pathfinder';
        objectives.push(
          {
            id: `obj_rescue_${globalId}`,
            label: `Rescue ${rescueNPCName}`,
            type: 'rescue_npc',
            targetCount: 1,
          },
          {
            id: `obj_defeat_${globalId}`,
            label: 'Clear 3 Captor Beasts',
            type: 'defeat_enemies',
            targetCount: 3,
          }
        );
        enemies.push({
          archetype: tpl.enemies.scout,
          name: tpl.enemies.scoutName,
          count: 3,
          hp: Math.round(55 * scale),
          damage: Math.round(10 * scale),
          speed: 4.8,
        });
      } else if (missionType === MissionType.BOSS_BATTLE) {
        collectibleRelics = 1;
        objectives.push(
          {
            id: `obj_boss_${globalId}`,
            label: `Defeat ${tpl.enemies.bossName}`,
            type: 'defeat_boss',
            targetCount: 1,
          },
          {
            id: `obj_shard_${globalId}`,
            label: 'Claim the World Star Shard',
            type: 'collect_relics',
            targetCount: 1,
          }
        );
        enemies.push(
          {
            archetype: 'world_boss',
            name: tpl.enemies.bossName,
            count: 1,
            hp: Math.round(240 * scale),
            damage: Math.round(20 * scale),
            speed: 4.1,
            isBoss: true,
          },
          {
            archetype: tpl.enemies.scout,
            name: tpl.enemies.scoutName,
            count: 2,
            hp: Math.round(48 * scale),
            damage: Math.round(9 * scale),
            speed: 4.9,
          }
        );
      } else {
        // SECRET MISSION
        collectibleRelics = 3;
        chestCount = 3;
        puzzlePillars = 3;
        objectives.push(
          {
            id: `obj_secret_relics_${globalId}`,
            label: 'Recover 3 Hidden Star Relics',
            type: 'collect_relics',
            targetCount: 3,
          },
          {
            id: `obj_secret_chests_${globalId}`,
            label: 'Open 3 Vault Chests',
            type: 'open_chests',
            targetCount: 3,
          },
          {
            id: `obj_secret_defeat_${globalId}`,
            label: 'Defeat 4 Elite Guardians',
            type: 'defeat_enemies',
            targetCount: 4,
          }
        );
        enemies.push({
          archetype: tpl.enemies.heavy,
          name: tpl.enemies.heavyName,
          count: 4,
          hp: Math.round(95 * scale),
          damage: Math.round(15 * scale),
          speed: 4.2,
        });
      }

      const prevLevelId = globalId === 1 ? null : globalId - 1;
      const rewardCoins = Math.round((85 + localNum * 18) * (1 + tpl.worldIndex * 0.35));
      const rewardDiamonds =
        missionType === MissionType.BOSS_BATTLE
          ? 10 + tpl.worldIndex * 3
          : missionType === MissionType.SECRET
            ? 8 + tpl.worldIndex * 2
            : 1 + Math.floor(localNum / 5);
      const rewardXp = Math.round((110 + localNum * 25) * (1 + tpl.worldIndex * 0.4));

      result.push({
        id: globalId,
        worldId: tpl.worldId,
        worldLevelNumber: localNum,
        name: tpl.titles[i],
        storyDescription: tpl.stories[i],
        missionType,
        difficulty,
        objectives,
        enemies,
        collectibleCoins,
        collectibleRelics,
        chestCount,
        puzzlePillars,
        rescueNPCName,
        weather: tpl.weathers[i % tpl.weathers.length],
        timeOfDayStart: (8 + i * 2) % 24,
        rewards: {
          coins: rewardCoins,
          diamonds: rewardDiamonds,
          xp: rewardXp,
          bonusItemId: i % 4 === 1 ? 'health_kit' : i === 19 ? 'elixir_vitality' : undefined,
        },
        unlockRequirement: {
          previousLevelId: prevLevelId,
          minExplorerLevel: Math.max(1, tpl.worldIndex * 3 + Math.floor(i / 4)),
        },
      });

      globalId++;
    }
  }

  return result;
})();

export function getLevelsForWorld(worldId: WorldId): LevelDefinition[] {
  return LEVELS.filter((l) => l.worldId === worldId);
}

export function getLevelById(levelId: number): LevelDefinition {
  return LEVELS.find((l) => l.id === levelId) || LEVELS[0];
}
