import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getLevelById } from '../data/levels';
import { WORLDS } from '../data/worlds';
import { useGameStore } from '../store/gameStore';
import { groundHeightAt } from '../systems/TerrainMath';
import { MinimapEntity, ScreenState } from '../types/game';

interface WorldInteractablesProps {
  playerWorldPosRef: React.MutableRefObject<THREE.Vector3>;
  interactTriggerRef: React.MutableRefObject<number>;
  enemyPositionsRef: React.MutableRefObject<Array<{ id: string; x: number; z: number; isBoss: boolean }>>;
}

export const WorldInteractables: React.FC<WorldInteractablesProps> = ({
  playerWorldPosRef,
  interactTriggerRef,
  enemyPositionsRef,
}) => {
  const save = useGameStore((s) => s.save);
  const sessionKey = useGameStore((s) => s.sessionKey);

  const world = WORLDS[save.currentWorldId];
  const level = getLevelById(save.currentLevelId);

  // Deterministic spawn layout for coins, relics, chests, rune pillars, and rescue NPC
  const itemsState = useMemo(() => {
    const coins: Array<{ id: string; pos: [number, number, number]; collected: boolean }> = [];
    for (let i = 0; i < level.collectibleCoins; i++) {
      const a = (i / Math.max(1, level.collectibleCoins)) * Math.PI * 1.7 + 0.3;
      const r = 10 + (i % 4) * 8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 12;
      const y = groundHeightAt(world.id, x, z) + 0.85;
      coins.push({ id: `coin_${level.id}_${i}`, pos: [x, y, z], collected: false });
    }

    const relics: Array<{ id: string; pos: [number, number, number]; collected: boolean }> = [];
    const relicSpots: Array<[number, number]> = [
      [0, -48],
      [42, -14],
      [-46, -18],
      [18, -32],
    ];
    for (let i = 0; i < level.collectibleRelics; i++) {
      const [rx, rz] = relicSpots[i % relicSpots.length];
      const ry = groundHeightAt(world.id, rx, rz) + (rx === 0 && rz === -48 ? 6.4 : 1.2);
      relics.push({ id: `relic_${level.id}_${i}`, pos: [rx, ry, rz], collected: false });
    }

    const chests: Array<{ id: string; pos: [number, number, number]; opened: boolean }> = [];
    const chestSpots: Array<[number, number]> = [
      [8, 12],
      [36, -10],
      [-36, -14],
      [12, -40],
    ];
    for (let i = 0; i < level.chestCount; i++) {
      const [cx, cz] = chestSpots[i % chestSpots.length];
      const cy = groundHeightAt(world.id, cx, cz);
      chests.push({ id: `chest_${level.id}_${i}`, pos: [cx, cy, cz], opened: false });
    }

    const pillars: Array<{ id: string; pos: [number, number, number]; activated: boolean }> = [];
    const pillarSpots: Array<[number, number]> = [
      [-14, -34],
      [14, -34],
      [0, -28],
    ];
    for (let i = 0; i < level.puzzlePillars; i++) {
      const [px, pz] = pillarSpots[i % pillarSpots.length];
      const py = groundHeightAt(world.id, px, pz);
      pillars.push({ id: `pillar_${level.id}_${i}`, pos: [px, py, pz], activated: false });
    }

    const rescueNpc = level.rescueNPCName
      ? {
          id: `rescue_${level.id}`,
          name: level.rescueNPCName,
          pos: [28, groundHeightAt(world.id, 28, -22), -22] as [number, number, number],
          rescued: false,
        }
      : null;

    const targetZoneObj = level.objectives.find((o) => o.type === 'reach_zone' && o.targetPosition);
    const targetZone = targetZoneObj?.targetPosition
      ? {
          name: targetZoneObj.targetZoneName || 'Destination',
          pos: [
            targetZoneObj.targetPosition[0],
            groundHeightAt(world.id, targetZoneObj.targetPosition[0], targetZoneObj.targetPosition[2]),
            targetZoneObj.targetPosition[2],
          ] as [number, number, number],
          reached: false,
        }
      : null;

    const guideNpcPos: [number, number, number] = [
      world.npc.position[0],
      groundHeightAt(world.id, world.npc.position[0], world.npc.position[2]),
      world.npc.position[2],
    ];

    return { coins, relics, chests, pillars, rescueNpc, targetZone, guideNpcPos };
  }, [sessionKey, level.id, world.id]);

  const coinRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const relicRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const chestLidRefs = useRef<Record<string, THREE.Group | null>>({});
  const pillarOrbRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const rescueRef = useRef<THREE.Group>(null);
  const zoneBeaconRef = useRef<THREE.Mesh>(null);

  const lastHandledInteractRef = useRef(0);
  const minimapTimerRef = useRef(0);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();
    const store = useGameStore.getState();
    if (store.screen !== ScreenState.PLAYING) return;

    const pPos = playerWorldPosRef.current;
    const triggeredInteract = interactTriggerRef.current > lastHandledInteractRef.current;
    if (triggeredInteract) lastHandledInteractRef.current = interactTriggerRef.current;

    let closestPrompt: { id: string; label: string; kind: 'chest' | 'puzzle' | 'npc' | 'rescue' | 'checkpoint' } | null = null;
    let closestDist = 4.2;

    // 1. Spin & Pickup Coins
    for (const c of itemsState.coins) {
      const m = coinRefs.current[c.id];
      if (c.collected) {
        if (m) m.visible = false;
        continue;
      }
      if (m) {
        m.rotation.y = t * 2.5;
        m.position.y = c.pos[1] + Math.sin(t * 3 + c.pos[0]) * 0.14;
      }
      const d = Math.hypot(pPos.x - c.pos[0], pPos.z - c.pos[2]);
      if (d < 2.1 && Math.abs(pPos.y - c.pos[1]) < 2.8) {
        c.collected = true;
        if (m) m.visible = false;
        store.collectCoin(12);
      }
    }

    // 2. Spin & Pickup Ancient Relics
    for (const r of itemsState.relics) {
      const m = relicRefs.current[r.id];
      if (r.collected) {
        if (m) m.visible = false;
        continue;
      }
      if (m) {
        m.rotation.y = t * 1.8;
        m.position.y = r.pos[1] + Math.sin(t * 2.5) * 0.2;
      }
      const d = Math.hypot(pPos.x - r.pos[0], pPos.z - r.pos[2]);
      if (d < 2.6 && Math.abs(pPos.y - r.pos[1]) < 3.6) {
        r.collected = true;
        if (m) m.visible = false;
        store.collectRelic();
      }
    }

    // 3. Treasure Chests
    for (const ch of itemsState.chests) {
      const lid = chestLidRefs.current[ch.id];
      if (ch.opened) {
        if (lid) lid.rotation.x = THREE.MathUtils.lerp(lid.rotation.x, -1.25, 1 - Math.exp(-8 * dt));
        continue;
      }
      const d = Math.hypot(pPos.x - ch.pos[0], pPos.z - ch.pos[2]);
      if (d < closestDist) {
        closestDist = d;
        closestPrompt = { id: ch.id, label: 'Open Treasure Chest', kind: 'chest' };
        if (triggeredInteract) {
          ch.opened = true;
          store.openChest();
        }
      }
    }

    // 4. Environmental Rune Pillars
    for (const pl of itemsState.pillars) {
      const orb = pillarOrbRefs.current[pl.id];
      if (orb) {
        orb.rotation.y = t * 2;
        const mat = orb.material as THREE.MeshStandardMaterial;
        mat.color.set(pl.activated ? '#22d3ee' : '#f59e0b');
        mat.emissive.set(pl.activated ? '#06b6d4' : '#d97706');
      }
      if (pl.activated) continue;
      const d = Math.hypot(pPos.x - pl.pos[0], pPos.z - pl.pos[2]);
      if (d < closestDist) {
        closestDist = d;
        closestPrompt = { id: pl.id, label: 'Attune Temple Rune Pillar', kind: 'puzzle' };
        if (triggeredInteract) {
          pl.activated = true;
          store.activatePuzzlePillar();
        }
      }
    }

    // 5. Rescue NPC
    if (itemsState.rescueNpc && !itemsState.rescueNpc.rescued) {
      const d = Math.hypot(pPos.x - itemsState.rescueNpc.pos[0], pPos.z - itemsState.rescueNpc.pos[2]);
      if (d < closestDist) {
        closestDist = d;
        closestPrompt = {
          id: itemsState.rescueNpc.id,
          label: `Rescue ${itemsState.rescueNpc.name}`,
          kind: 'rescue',
        };
        if (triggeredInteract) {
          itemsState.rescueNpc.rescued = true;
          if (rescueRef.current) rescueRef.current.visible = false;
          store.rescueNPC();
        }
      }
    }

    // 6. World Guide NPC
    {
      const d = Math.hypot(pPos.x - itemsState.guideNpcPos[0], pPos.z - itemsState.guideNpcPos[2]);
      if (d < closestDist) {
        closestDist = d;
        closestPrompt = {
          id: 'guide_npc',
          label: `Speak with ${world.npc.name}`,
          kind: 'npc',
        };
        if (triggeredInteract) {
          store.openNpcDialogue(world.npc.name, world.npc.role, world.npc.greetings);
        }
      }
    }

    // 7. Base Camp Checkpoint
    {
      const d = Math.hypot(pPos.x, pPos.z - 20);
      if (d < closestDist) {
        closestDist = d;
        closestPrompt = {
          id: 'camp_checkpoint',
          label: 'Rest & Save Checkpoint',
          kind: 'checkpoint',
        };
        if (triggeredInteract) {
          store.saveAtCheckpoint([0, groundHeightAt(world.id, 0, 20) + 0.5, 20], world.landmarks[0].name);
        }
      }
    }

    // 8. Target Zone Arrival
    if (itemsState.targetZone && !itemsState.targetZone.reached) {
      if (zoneBeaconRef.current) {
        zoneBeaconRef.current.rotation.y = t * 1.2;
      }
      const d = Math.hypot(pPos.x - itemsState.targetZone.pos[0], pPos.z - itemsState.targetZone.pos[2]);
      if (d < 8.5) {
        itemsState.targetZone.reached = true;
        if (zoneBeaconRef.current) zoneBeaconRef.current.visible = false;
        store.reachTargetZone();
      }
    }

    if (closestPrompt?.id !== store.interactivePrompt?.id) {
      store.setInteractivePrompt(closestPrompt);
    }

    // 9. Update Minimap Entities at 8Hz
    minimapTimerRef.current += dt;
    if (minimapTimerRef.current >= 0.12) {
      minimapTimerRef.current = 0;
      const markers: MinimapEntity[] = [];
      itemsState.coins.forEach((c) => {
        if (!c.collected) markers.push({ id: c.id, kind: 'coin', x: c.pos[0], z: c.pos[2] });
      });
      itemsState.relics.forEach((r) => {
        if (!r.collected) markers.push({ id: r.id, kind: 'relic', x: r.pos[0], z: r.pos[2] });
      });
      itemsState.chests.forEach((ch) => {
        if (!ch.opened) markers.push({ id: ch.id, kind: 'chest', x: ch.pos[0], z: ch.pos[2] });
      });
      itemsState.pillars.forEach((pl) => {
        if (!pl.activated) markers.push({ id: pl.id, kind: 'puzzle', x: pl.pos[0], z: pl.pos[2] });
      });
      if (itemsState.targetZone && !itemsState.targetZone.reached) {
        markers.push({
          id: 'target_zone',
          kind: 'objective',
          x: itemsState.targetZone.pos[0],
          z: itemsState.targetZone.pos[2],
          label: itemsState.targetZone.name,
        });
      }
      if (itemsState.rescueNpc && !itemsState.rescueNpc.rescued) {
        markers.push({
          id: itemsState.rescueNpc.id,
          kind: 'npc',
          x: itemsState.rescueNpc.pos[0],
          z: itemsState.rescueNpc.pos[2],
        });
      }
      enemyPositionsRef.current.forEach((e) => {
        markers.push({ id: e.id, kind: e.isBoss ? 'boss' : 'enemy', x: e.x, z: e.z });
      });
      markers.push({ id: 'camp', kind: 'checkpoint', x: 0, z: 20 });
      store.setMinimapEntities(markers);
    }
  });

  return (
    <group>
      {/* Collectible Gold Coins */}
      {itemsState.coins.map((c) => (
        <mesh
          key={c.id}
          ref={(el) => {
            coinRefs.current[c.id] = el;
          }}
          position={c.pos}
          castShadow
        >
          <cylinderGeometry args={[0.38, 0.38, 0.1, 14]} />
          <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.45} metalness={0.88} roughness={0.22} />
        </mesh>
      ))}

      {/* Collectible Ancient Relics */}
      {itemsState.relics.map((r) => (
        <mesh
          key={r.id}
          ref={(el) => {
            relicRefs.current[r.id] = el;
          }}
          position={r.pos}
          castShadow
        >
          <octahedronGeometry args={[0.55, 0]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.2} metalness={0.4} roughness={0.15} />
        </mesh>
      ))}

      {/* Interactive 3-Part Treasure Chests */}
      {itemsState.chests.map((ch) => (
        <group key={ch.id} position={ch.pos}>
          {/* Chest Base */}
          <mesh position={[0, 0.35, 0]} castShadow>
            <boxGeometry args={[1.25, 0.7, 0.85]} />
            <meshStandardMaterial color="#6b3f1d" roughness={0.8} />
          </mesh>
          {/* Gold Trim */}
          <mesh position={[0, 0.35, 0.44]}>
            <boxGeometry args={[0.25, 0.3, 0.05]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Hinged Lid */}
          <group
            ref={(el) => {
              chestLidRefs.current[ch.id] = el;
            }}
            position={[0, 0.7, -0.42]}
          >
            <mesh position={[0, 0.16, 0.42]} castShadow>
              <boxGeometry args={[1.28, 0.34, 0.88]} />
              <meshStandardMaterial color="#7c4a21" roughness={0.75} />
            </mesh>
          </group>
          <pointLight position={[0, 1.3, 0]} color="#fbbf24" intensity={2.2} distance={8} />
        </group>
      ))}

      {/* Environmental Temple Rune Pillars */}
      {itemsState.pillars.map((pl) => (
        <group key={pl.id} position={pl.pos}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.58, 3.0, 6]} />
            <meshStandardMaterial color="#475569" roughness={0.85} />
          </mesh>
          <mesh
            ref={(el) => {
              pillarOrbRefs.current[pl.id] = el;
            }}
            position={[0, 3.4, 0]}
          >
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.5} />
          </mesh>
        </group>
      ))}

      {/* World Chronicler / Guide NPC */}
      <group position={itemsState.guideNpcPos}>
        <mesh position={[0, 0.85, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.38, 1.4, 10]} />
          <meshStandardMaterial color="#1e3a5f" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.75, 0]} castShadow>
          <sphereGeometry args={[0.2, 12, 12]} />
          <meshStandardMaterial color="#e0ac8b" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.35, 0]}>
          <octahedronGeometry args={[0.14, 0]} />
          <meshBasicMaterial color="#fbbf24" />
        </mesh>
      </group>

      {/* Rescue Mission Stranded NPC */}
      {itemsState.rescueNpc && (
        <group ref={rescueRef} position={itemsState.rescueNpc.pos}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.34, 1.4, 10]} />
            <meshStandardMaterial color="#0f766e" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.72, 0]} castShadow>
            <sphereGeometry args={[0.19, 12, 12]} />
            <meshStandardMaterial color="#e0ac8b" roughness={0.7} />
          </mesh>
          <mesh position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 2.6, 8]} />
            <meshBasicMaterial color="#34d399" transparent opacity={0.75} />
          </mesh>
        </group>
      )}

      {/* Exploration Target Zone Beacon */}
      {itemsState.targetZone && (
        <mesh ref={zoneBeaconRef} position={[itemsState.targetZone.pos[0], itemsState.targetZone.pos[1] + 4, itemsState.targetZone.pos[2]]}>
          <cylinderGeometry args={[2.2, 2.2, 8, 16, 1, true]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
};
