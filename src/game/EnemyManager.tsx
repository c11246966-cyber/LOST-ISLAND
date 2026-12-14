import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { EightDEngine } from '../LostWorld8DEngine';
import { getLevelById } from '../data/levels';
import { useGameStore } from '../store/gameStore';
import { AssetManager } from '../systems/AssetManager';
import { AudioManager } from '../systems/AudioManager';
import { groundHeightAt } from '../systems/TerrainMath';
import { EnemySpawnConfig, ScreenState } from '../types/game';

interface RuntimeEnemy {
  id: string;
  archetype: EnemySpawnConfig['archetype'];
  name: string;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  position: THREE.Vector3;
  home: THREE.Vector3;
  patrolAngle: number;
  yaw: number;
  attackCooldown: number;
  bossSpecialCooldown: number;
  attackAnimTimer: number;
  shockwaveTimer: number;
  animSpeed: number;
  hitFlash: number;
  dead: boolean;
  deathTimer: number;
}

const EnemyCreatureMesh: React.FC<{
  enemy: RuntimeEnemy;
  groupRef: (el: THREE.Group | null) => void;
}> = ({ enemy, groupRef }) => {
  const isQuadruped =
    enemy.archetype === 'panther' ||
    enemy.archetype === 'frost_wolf' ||
    enemy.archetype === 'abyssal_stalker';
  const isArachnid =
    enemy.archetype === 'jungle_spider' || enemy.archetype === 'desert_scorpion';
  const isBoss = enemy.isBoss;

  const shadowMap = useMemo(() => AssetManager.getShadowMap(), []);

  const palette = useMemo(() => {
    switch (enemy.archetype) {
      case 'panther':
        return { main: '#1a1b22', accent: '#f59e0b', eyes: '#fbbf24' };
      case 'frost_wolf':
        return { main: '#cbd5e1', accent: '#38bdf8', eyes: '#38bdf8' };
      case 'jungle_spider':
        return { main: '#2e1f27', accent: '#84cc16', eyes: '#a3e635' };
      case 'desert_scorpion':
        return { main: '#9a5824', accent: '#f59e0b', eyes: '#ef4444' };
      case 'sand_mummy':
        return { main: '#c7aa79', accent: '#fbbf24', eyes: '#f59e0b' };
      case 'ice_golem':
        return { main: '#60a5fa', accent: '#e0f2fe', eyes: '#ffffff' };
      case 'abyssal_stalker':
        return { main: '#0e7490', accent: '#22d3ee', eyes: '#67e8f9' };
      case 'magma_imp':
        return { main: '#3b1518', accent: '#f97316', eyes: '#fb923c' };
      case 'world_boss':
        return { main: '#2b242a', accent: '#ef4444', eyes: '#fbbf24' };
      default:
        return { main: '#475548', accent: '#10b981', eyes: '#34d399' };
    }
  }, [enemy.archetype]);

  const scale = isBoss ? 2.1 : isArachnid ? 1.15 : 1.0;

  // Rig refs for per-frame skeletal animation
  const bodyRootRef = useRef<THREE.Group>(null);
  const qHeadRef = useRef<THREE.Group>(null);
  const qTailRef = useRef<THREE.Mesh>(null);
  const qLegRefs = useRef<Array<THREE.Group | null>>([]);

  const aTailRef = useRef<THREE.Group>(null);
  const aLegRefs = useRef<Array<THREE.Group | null>>([]);

  const gLegLeftRef = useRef<THREE.Group>(null);
  const gLegRightRef = useRef<THREE.Group>(null);
  const gArmLeftRef = useRef<THREE.Group>(null);
  const gArmRightRef = useRef<THREE.Group>(null);
  const gCoreRef = useRef<THREE.Mesh>(null);
  const gHeadRef = useRef<THREE.Group>(null);
  const shockwaveRingRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (enemy.dead) return;
    const t = clock.getElapsedTime();
    const moveFactor = Math.min(1.4, enemy.animSpeed / Math.max(1, enemy.speed));
    const atkP = enemy.attackAnimTimer > 0 ? 1 - enemy.attackAnimTimer / 0.45 : 0;
    const lunge = atkP > 0 ? Math.sin(atkP * Math.PI) : 0;

    if (bodyRootRef.current) {
      const strideBob = Math.abs(Math.sin(t * (4 + moveFactor * 7))) * 0.06 * moveFactor;
      bodyRootRef.current.position.y = strideBob;
      bodyRootRef.current.position.z = lunge * 0.35;
      const hitSquash = enemy.hitFlash > 0 ? 1.07 : 1;
      bodyRootRef.current.scale.set(hitSquash, 1 / hitSquash, hitSquash);
    }

    if (isQuadruped) {
      const freq = 5 + moveFactor * 8;
      const amp = 0.15 + moveFactor * 0.55;
      const s = Math.sin(t * freq) * amp;
      if (qLegRefs.current[0]) qLegRefs.current[0]!.rotation.x = s;
      if (qLegRefs.current[1]) qLegRefs.current[1]!.rotation.x = -s;
      if (qLegRefs.current[2]) qLegRefs.current[2]!.rotation.x = -s;
      if (qLegRefs.current[3]) qLegRefs.current[3]!.rotation.x = s;
      if (qTailRef.current) {
        qTailRef.current.rotation.z = Math.sin(t * 5.5) * 0.32;
        qTailRef.current.rotation.x = 0.55 + Math.cos(t * 4) * 0.12;
      }
      if (qHeadRef.current) {
        qHeadRef.current.rotation.x = lunge * 0.45 + Math.sin(t * 2.5) * 0.05;
      }
    } else if (isArachnid) {
      const freq = 7 + moveFactor * 10;
      for (let i = 0; i < 6; i++) {
        const leg = aLegRefs.current[i];
        if (!leg) continue;
        const parity = i % 2 === 0 ? 1 : -1;
        const sideSign = i < 3 ? 1 : -1;
        leg.rotation.y = Math.sin(t * freq) * (0.12 + moveFactor * 0.32) * parity;
        leg.rotation.z = sideSign * (0.6 + Math.cos(t * freq) * 0.14 * parity * moveFactor);
      }
      if (aTailRef.current) {
        aTailRef.current.rotation.x = -0.35 + Math.sin(t * 3.5) * 0.12 + lunge * 1.15;
      }
    } else {
      // Golem / Guardian / Boss
      const freq = 3.5 + moveFactor * 4.5;
      const swing = Math.sin(t * freq) * (0.08 + moveFactor * 0.45);
      if (gLegLeftRef.current) gLegLeftRef.current.rotation.x = swing;
      if (gLegRightRef.current) gLegRightRef.current.rotation.x = -swing;

      if (gArmLeftRef.current && gArmRightRef.current) {
        if (atkP > 0) {
          // Overhead dual-arm slam
          const smash = atkP < 0.45 ? -2.2 * (atkP / 0.45) : -2.2 + ((atkP - 0.45) / 0.55) * 2.9;
          gArmLeftRef.current.rotation.x = smash;
          gArmRightRef.current.rotation.x = smash;
        } else {
          gArmLeftRef.current.rotation.x = -swing * 0.75;
          gArmRightRef.current.rotation.x = swing * 0.75;
        }
      }

      if (gCoreRef.current) {
        gCoreRef.current.rotation.y = t * (enemy.hitFlash > 0 ? 6 : 2.2);
        gCoreRef.current.rotation.x = Math.sin(t * 1.5) * 0.35;
      }

      if (gHeadRef.current) {
        gHeadRef.current.rotation.y = Math.sin(t * 1.3) * 0.12;
      }

      if (shockwaveRingRef.current) {
        const showWave = enemy.shockwaveTimer > 0;
        shockwaveRingRef.current.visible = showWave;
        if (showWave) {
          const wp = 1 - enemy.shockwaveTimer / 0.65;
          const ringScale = 0.6 + wp * 3.6;
          shockwaveRingRef.current.scale.set(ringScale, ringScale, 1);
          (shockwaveRingRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - wp));
        }
      }
    }
  });

  return (
    <group ref={groupRef} position={[enemy.position.x, enemy.position.y, enemy.position.z]} scale={scale}>
      {/* Soft Ground Contact Shadow */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[isBoss ? 2.4 : 1.5, isBoss ? 2.4 : 1.5]} />
        <meshBasicMaterial map={shadowMap} transparent opacity={0.68} depthWrite={false} />
      </mesh>

      {/* Boss Expanding Shockwave Ring */}
      {isBoss && (
        <mesh ref={shockwaveRingRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.75, 1.15, 28]} />
          <meshBasicMaterial color={palette.accent} transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}

      <group ref={bodyRootRef}>
        {isQuadruped ? (
          <group>
            {/* Torso */}
            <mesh position={[0, 0.62, 0]} castShadow>
              <boxGeometry args={[0.52, 0.44, 1.15]} />
              <meshStandardMaterial color={palette.main} roughness={0.75} />
            </mesh>
            {/* Articulated Head + Glowing Eyes */}
            <group ref={qHeadRef} position={[0, 0.78, 0.56]}>
              <mesh position={[0, 0, 0.12]} castShadow>
                <boxGeometry args={[0.38, 0.34, 0.42]} />
                <meshStandardMaterial color={palette.main} roughness={0.7} />
              </mesh>
              <mesh position={[-0.1, 0.06, 0.33]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color={palette.eyes} />
              </mesh>
              <mesh position={[0.1, 0.06, 0.33]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color={palette.eyes} />
              </mesh>
            </group>
            {/* Tail */}
            <mesh ref={qTailRef} position={[0, 0.68, -0.62]} rotation={[0.55, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.06, 0.64, 8]} />
              <meshStandardMaterial color={palette.main} roughness={0.8} />
            </mesh>
            {/* 4 Hip-Pivoted Legs */}
            {[
              [-0.2, 0.52, 0.38],
              [0.2, 0.52, 0.38],
              [-0.2, 0.52, -0.38],
              [0.2, 0.52, -0.38],
            ].map((lp, idx) => (
              <group
                key={idx}
                ref={(el) => {
                  qLegRefs.current[idx] = el;
                }}
                position={lp as [number, number, number]}
              >
                <mesh position={[0, -0.26, 0]} castShadow>
                  <cylinderGeometry args={[0.07, 0.055, 0.56, 8]} />
                  <meshStandardMaterial color={palette.main} roughness={0.8} />
                </mesh>
              </group>
            ))}
          </group>
        ) : isArachnid ? (
          <group>
            <mesh position={[0, 0.48, 0]} castShadow>
              <sphereGeometry args={[0.45, 12, 12]} />
              <meshStandardMaterial color={palette.main} roughness={0.55} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.45, 0.42]} castShadow>
              <sphereGeometry args={[0.25, 10, 10]} />
              <meshStandardMaterial color={palette.main} roughness={0.5} />
            </mesh>
            {/* Articulated Tail Stinger */}
            <group ref={aTailRef} position={[0, 0.58, -0.28]}>
              <mesh position={[0, 0.32, -0.18]} rotation={[-0.35, 0, 0]}>
                <coneGeometry args={[0.12, 0.78, 8]} />
                <meshStandardMaterial color={palette.accent} roughness={0.4} />
              </mesh>
            </group>
            <mesh position={[-0.1, 0.52, 0.64]}>
              <sphereGeometry args={[0.04, 6, 6]} />
              <meshBasicMaterial color={palette.eyes} />
            </mesh>
            <mesh position={[0.1, 0.52, 0.64]}>
              <sphereGeometry args={[0.04, 6, 6]} />
              <meshBasicMaterial color={palette.eyes} />
            </mesh>
            {/* 6 Body-Pivoted Legs */}
            {[-0.28, 0, 0.28].map((zOff, i) => (
              <React.Fragment key={i}>
                <group
                  ref={(el) => {
                    aLegRefs.current[i] = el;
                  }}
                  position={[-0.36, 0.38, zOff]}
                >
                  <mesh position={[-0.2, -0.1, 0]} rotation={[0, 0, 0.55]}>
                    <cylinderGeometry args={[0.04, 0.03, 0.65, 6]} />
                    <meshStandardMaterial color={palette.main} />
                  </mesh>
                </group>
                <group
                  ref={(el) => {
                    aLegRefs.current[i + 3] = el;
                  }}
                  position={[0.36, 0.38, zOff]}
                >
                  <mesh position={[0.2, -0.1, 0]} rotation={[0, 0, -0.55]}>
                    <cylinderGeometry args={[0.04, 0.03, 0.65, 6]} />
                    <meshStandardMaterial color={palette.main} />
                  </mesh>
                </group>
              </React.Fragment>
            ))}
          </group>
        ) : (
          /* Golem / Guardian / World Boss */
          <group>
            {/* Hip-Pivoted Legs */}
            <group ref={gLegLeftRef} position={[-0.22, 0.82, 0]}>
              <mesh position={[0, -0.4, 0]} castShadow>
                <boxGeometry args={[0.28, 0.84, 0.28]} />
                <meshStandardMaterial color={palette.main} roughness={0.82} />
              </mesh>
            </group>
            <group ref={gLegRightRef} position={[0.22, 0.82, 0]}>
              <mesh position={[0, -0.4, 0]} castShadow>
                <boxGeometry args={[0.28, 0.84, 0.28]} />
                <meshStandardMaterial color={palette.main} roughness={0.82} />
              </mesh>
            </group>

            {/* Chest + Rotating Glowing Rune Core */}
            <mesh position={[0, 1.25, 0]} castShadow>
              <boxGeometry args={[0.88, 0.9, 0.48]} />
              <meshStandardMaterial color={palette.main} roughness={0.72} metalness={0.25} />
            </mesh>
            <mesh ref={gCoreRef} position={[0, 1.25, 0.25]}>
              <octahedronGeometry args={[0.19, 0]} />
              <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={1.8} />
            </mesh>

            {/* Shoulder-Pivoted Arms */}
            <group ref={gArmLeftRef} position={[-0.64, 1.56, 0]}>
              <mesh position={[0, -0.42, 0]} castShadow>
                <boxGeometry args={[0.28, 0.95, 0.28]} />
                <meshStandardMaterial color={palette.main} roughness={0.75} />
              </mesh>
            </group>
            <group ref={gArmRightRef} position={[0.64, 1.56, 0]}>
              <mesh position={[0, -0.42, 0]} castShadow>
                <boxGeometry args={[0.28, 0.95, 0.28]} />
                <meshStandardMaterial color={palette.main} roughness={0.75} />
              </mesh>
            </group>

            {/* Head & Crown */}
            <group ref={gHeadRef} position={[0, 1.9, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.42, 0.42, 0.4]} />
                <meshStandardMaterial color={palette.main} roughness={0.7} />
              </mesh>
              {isBoss && (
                <mesh position={[0, 0.35, 0]}>
                  <coneGeometry args={[0.32, 0.42, 5]} />
                  <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.85} metalness={0.8} roughness={0.25} />
                </mesh>
              )}
              <mesh position={[-0.1, 0.03, 0.21]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color={palette.eyes} />
              </mesh>
              <mesh position={[0.1, 0.03, 0.21]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color={palette.eyes} />
              </mesh>
            </group>
          </group>
        )}
      </group>
    </group>
  );
};

interface EnemyManagerProps {
  playerWorldPosRef: React.MutableRefObject<THREE.Vector3>;
  playerAttackPulseRef: React.MutableRefObject<{ time: number; damage: number; range: number }>;
  enemyPositionsRef: React.MutableRefObject<Array<{ id: string; x: number; z: number; isBoss: boolean }>>;
}

export const EnemyManager: React.FC<EnemyManagerProps> = ({
  playerWorldPosRef,
  playerAttackPulseRef,
  enemyPositionsRef,
}) => {
  const save = useGameStore((s) => s.save);
  const sessionKey = useGameStore((s) => s.sessionKey);
  const projectiles = useGameStore((s) => s.projectiles);

  const level = getLevelById(save.currentLevelId);

  const enemies = useMemo<RuntimeEnemy[]>(() => {
    const list: RuntimeEnemy[] = [];
    let idx = 0;
    for (const cfg of level.enemies) {
      for (let i = 0; i < cfg.count; i++) {
        const isBoss = !!cfg.isBoss;
        const angle = (idx * 2.15 + 0.6) % (Math.PI * 2);
        const dist = isBoss ? 0 : 18 + (idx % 4) * 11;
        const hx = isBoss ? 0 : Math.cos(angle) * dist;
        const hz = isBoss ? -46 : Math.sin(angle) * dist - 14;
        const hy = groundHeightAt(level.worldId, hx, hz);

        list.push({
          id: `enemy_${level.id}_${idx}`,
          archetype: cfg.archetype,
          name: cfg.name,
          isBoss,
          hp: cfg.hp,
          maxHp: cfg.hp,
          damage: cfg.damage,
          speed: cfg.speed,
          position: new THREE.Vector3(hx, hy, hz),
          home: new THREE.Vector3(hx, hy, hz),
          patrolAngle: idx * 1.4,
          yaw: 0,
          attackCooldown: 1.0,
          bossSpecialCooldown: 4.5,
          attackAnimTimer: 0,
          shockwaveTimer: 0,
          animSpeed: 0,
          hitFlash: 0,
          dead: false,
          deathTimer: 0,
        });
        idx++;
      }
    }
    return list;
  }, [sessionKey, level.id]);

  const meshRefs = useRef<Record<string, THREE.Group | null>>({});
  const lastProcessedAttackRef = useRef(0);
  const projGroupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    enemyPositionsRef.current = enemies.map((e) => ({
      id: e.id,
      x: e.position.x,
      z: e.position.z,
      isBoss: e.isBoss,
    }));
  }, [enemies]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();
    if (store.screen !== ScreenState.PLAYING) return;

    const pPos = playerWorldPosRef.current;

    // 1. Check player melee hit pulse
    const atkPulse = playerAttackPulseRef.current;
    const triggerMeleeHit = atkPulse.time > lastProcessedAttackRef.current;
    if (triggerMeleeHit) {
      lastProcessedAttackRef.current = atkPulse.time;
    }

    // 2. Step projectiles and check collisions
    const activeProjs = store.projectiles;
    if (activeProjs.length > 0) {
      const surviving: typeof activeProjs = [];
      for (const proj of activeProjs) {
        const nx = proj.origin[0] + proj.direction[0] * proj.speed * dt;
        const ny = proj.origin[1] + proj.direction[1] * proj.speed * dt;
        const nz = proj.origin[2] + proj.direction[2] * proj.speed * dt;
        const nextTtl = proj.ttl - dt;
        if (nextTtl <= 0) continue;

        let hit = false;
        if (proj.fromEnemy) {
          if (Math.hypot(nx - pPos.x, nz - pPos.z) < 1.1 && Math.abs(ny - (pPos.y + 1)) < 1.5) {
            store.damagePlayer(proj.damage);
            hit = true;
          }
        } else {
          for (const e of enemies) {
            if (e.dead) continue;
            const hitRadius = e.isBoss ? 2.1 : 1.15;
            if (Math.hypot(nx - e.position.x, nz - e.position.z) < hitRadius && Math.abs(ny - (e.position.y + 1)) < 2.2) {
              e.hp -= proj.damage;
              e.hitFlash = 0.18;
              AudioManager.playSfx('hit', [e.position.x, e.position.y, e.position.z]);
              EightDEngine.triggerImpact(0.18, 'hit');
              store.pushCombatEvent(`${proj.damage}`, [e.position.x, e.position.y + 1.8, e.position.z], '#fde047');
              if (e.hp <= 0) {
                e.hp = 0;
                e.dead = true;
                store.recordEnemyDefeated(e.isBoss, [e.position.x, e.position.y + 1, e.position.z]);
              }
              hit = true;
              break;
            }
          }
        }

        if (!hit) {
          surviving.push({ ...proj, origin: [nx, ny, nz], ttl: nextTtl });
        }
      }
      store.setProjectiles(surviving);
    }

    // 3. Step Enemy AI
    const aliveList: Array<{ id: string; x: number; z: number; isBoss: boolean }> = [];
    let bossStatus: { name: string; hp: number; maxHp: number } | null = null;

    for (const e of enemies) {
      const grp = meshRefs.current[e.id];
      if (e.dead) {
        e.deathTimer += dt;
        if (grp) {
          grp.rotation.x = Math.min(Math.PI / 2, e.deathTimer * 4);
          grp.scale.setScalar(Math.max(0.01, (e.isBoss ? 2.1 : 1) * (1 - e.deathTimer * 0.8)));
          grp.visible = e.deathTimer < 1.2;
        }
        continue;
      }

      aliveList.push({ id: e.id, x: e.position.x, z: e.position.z, isBoss: e.isBoss });

      // Player melee damage check
      const dx = pPos.x - e.position.x;
      const dz = pPos.z - e.position.z;
      const distToPlayer = Math.hypot(dx, dz);

      if (triggerMeleeHit && distToPlayer <= atkPulse.range + (e.isBoss ? 1.4 : 0.4)) {
        e.hp -= atkPulse.damage;
        e.hitFlash = 0.18;
        AudioManager.playSfx('hit', [e.position.x, e.position.y, e.position.z]);
        EightDEngine.triggerImpact(e.isBoss ? 0.3 : 0.2, 'hit');
        // Knockback
        const kx = distToPlayer > 0.01 ? -dx / distToPlayer : 0;
        const kz = distToPlayer > 0.01 ? -dz / distToPlayer : 0;
        e.position.x += kx * 0.9;
        e.position.z += kz * 0.9;
        store.pushCombatEvent(`${atkPulse.damage}`, [e.position.x, e.position.y + 1.8, e.position.z], '#fbbf24');
        if (e.hp <= 0) {
          e.hp = 0;
          e.dead = true;
          store.recordEnemyDefeated(e.isBoss, [e.position.x, e.position.y + 1, e.position.z]);
          continue;
        }
      }

      const aggroRadius = e.isBoss ? 26 : 16;
      const attackRadius = e.isBoss ? 3.2 : 2.1;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.bossSpecialCooldown = Math.max(0, e.bossSpecialCooldown - dt);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      e.shockwaveTimer = Math.max(0, e.shockwaveTimer - dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (distToPlayer < aggroRadius) {
        if (e.isBoss) {
          bossStatus = { name: e.name, hp: Math.ceil(e.hp), maxHp: e.maxHp };
        }
        // Chase player
        const dirX = dx / Math.max(0.01, distToPlayer);
        const dirZ = dz / Math.max(0.01, distToPlayer);
        e.yaw = Math.atan2(dirX, dirZ);

        if (distToPlayer > attackRadius) {
          e.position.x += dirX * e.speed * dt;
          e.position.z += dirZ * e.speed * dt;
          e.animSpeed = e.speed;
          } else {
            e.animSpeed = 0;
            if (e.attackCooldown <= 0) {
              e.attackCooldown = e.isBoss ? 1.15 : 1.35;
              e.attackAnimTimer = 0.45;
              if (e.isBoss) {
                e.shockwaveTimer = 0.65;
                EightDEngine.triggerImpact(0.45, 'boss', [e.position.x, e.position.y, e.position.z]);
              }
              store.damagePlayer(e.damage);
            }
          }

        // Boss ranged energy orb pattern
        if (e.isBoss && distToPlayer > 5 && e.bossSpecialCooldown <= 0) {
          e.bossSpecialCooldown = 4.2;
          e.attackAnimTimer = 0.45;
          e.shockwaveTimer = 0.65;
          store.spawnProjectile({
            origin: [e.position.x, e.position.y + 2.1, e.position.z],
            direction: [dirX, 0, dirZ],
            speed: 14,
            damage: Math.round(e.damage * 0.85),
            color: '#ef4444',
            fromEnemy: true,
            ttl: 2.5,
          });
        }
      } else {
        // Patrol smoothly around home point
        e.patrolAngle += dt * 0.65;
        const targetX = e.home.x + Math.cos(e.patrolAngle) * 5.5;
        const targetZ = e.home.z + Math.sin(e.patrolAngle) * 5.5;
        const pdx = targetX - e.position.x;
        const pdz = targetZ - e.position.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist > 0.2) {
          e.position.x += (pdx / pDist) * (e.speed * 0.45) * dt;
          e.position.z += (pdz / pDist) * (e.speed * 0.45) * dt;
          e.yaw = Math.atan2(pdx, pdz);
          e.animSpeed = e.speed * 0.45;
        } else {
          e.animSpeed = 0;
        }
      }

      e.position.y = groundHeightAt(store.save.currentWorldId, e.position.x, e.position.z);

      if (grp) {
        grp.position.copy(e.position);
        grp.rotation.y = e.yaw;
        if (e.hitFlash > 0) {
          grp.position.y += 0.12;
        }
      }
    }

    enemyPositionsRef.current = aliveList;
    if (bossStatus || store.activeBoss) {
      if (
        bossStatus?.hp !== store.activeBoss?.hp ||
        bossStatus?.name !== store.activeBoss?.name
      ) {
        store.setActiveBoss(bossStatus);
      }
    }
  });

  return (
    <group>
      {enemies.map((e) => (
        <EnemyCreatureMesh
          key={e.id}
          enemy={e}
          groupRef={(el) => {
            meshRefs.current[e.id] = el;
          }}
        />
      ))}

      {/* Active Projectiles with Inner Core + Additive Halo */}
      <group ref={projGroupRef}>
        {projectiles.map((p) => (
          <group key={p.id} position={p.origin}>
            <mesh>
              <sphereGeometry args={[p.fromEnemy ? 0.3 : 0.15, 10, 10]} />
              <meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={2.4} />
            </mesh>
            <mesh>
              <sphereGeometry args={[p.fromEnemy ? 0.54 : 0.28, 10, 10]} />
              <meshBasicMaterial
                color={p.color}
                transparent
                opacity={0.35}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
