import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHARACTERS, WEAPONS } from '../data/items';
import { AssetManager } from '../systems/AssetManager';

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'swim'
  | 'crouch'
  | 'dodge'
  | 'climb';

interface ExplorerModelProps {
  characterId: string;
  meleeWeaponId: string;
  rangedWeaponId: string;
  animStateRef: React.MutableRefObject<PlayerAnimState>;
  attackTimerRef: React.MutableRefObject<number>;
  rangedTimerRef: React.MutableRefObject<number>;
  dodgeTimerRef: React.MutableRefObject<number>;
}

export const ExplorerModel: React.FC<ExplorerModelProps> = ({
  characterId,
  meleeWeaponId,
  rangedWeaponId,
  animStateRef,
  attackTimerRef,
  rangedTimerRef,
  dodgeTimerRef,
}) => {
  const char = CHARACTERS.find((c) => c.id === characterId) || CHARACTERS[0];
  const melee = WEAPONS[meleeWeaponId] || WEAPONS.machete;
  const ranged = WEAPONS[rangedWeaponId] || WEAPONS.hunters_bow;
  const shadowMap = useMemo(() => AssetManager.getShadowMap(), []);

  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const scarfTopRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Group>(null);

  const leftLegRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);

  const leftArmRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);

  const swordRef = useRef<THREE.Group>(null);
  const bowRef = useRef<THREE.Group>(null);
  const arrowRef = useRef<THREE.Mesh>(null);
  const slashArcRef = useRef<THREE.Mesh>(null);
  const slashGlowRef = useRef<THREE.Mesh>(null);
  const shadowMeshRef = useRef<THREE.Mesh>(null);
  const sprintDustRef = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const state = animStateRef.current;
    const atkT = attackTimerRef.current;
    const rngT = rangedTimerRef.current;
    const dgeT = dodgeTimerRef.current;

    const damp = 1 - Math.exp(-15 * Math.min(delta, 0.05));

    let legAmp = 0;
    let freq = 2;
    let torsoLean = 0;
    let bodyY = 0;
    let crouchScale = 1;
    let speedFactor = 0;

    if (state === 'walk') {
      legAmp = 0.48;
      freq = 7;
      torsoLean = 0.09;
      speedFactor = 0.45;
    } else if (state === 'run') {
      legAmp = 0.78;
      freq = 10.5;
      torsoLean = 0.18;
      speedFactor = 0.8;
    } else if (state === 'sprint') {
      legAmp = 1.02;
      freq = 14.5;
      torsoLean = 0.3;
      speedFactor = 1.15;
    } else if (state === 'crouch') {
      legAmp = 0.28;
      freq = 5;
      torsoLean = 0.38;
      bodyY = -0.34;
      crouchScale = 0.78;
      speedFactor = 0.3;
    } else if (state === 'swim') {
      legAmp = 0.62;
      freq = 7;
      torsoLean = 1.15;
      bodyY = 0.15 + Math.sin(t * 4) * 0.08;
      speedFactor = 0.65;
    } else if (state === 'climb') {
      legAmp = 0.58;
      freq = 8.5;
      torsoLean = 0.22;
      speedFactor = 0.5;
    } else if (state === 'jump') {
      torsoLean = 0.14;
      bodyY = 0.06;
      speedFactor = 0.7;
    }

    const phase = t * freq;
    const swing = state === 'idle' ? Math.sin(t * 2) * 0.04 : Math.sin(phase) * legAmp;
    const strideBob = state === 'idle' ? Math.sin(t * 2.2) * 0.016 : Math.abs(Math.sin(phase)) * (0.03 + speedFactor * 0.03);

    if (rootRef.current) {
      rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, bodyY, damp);
      rootRef.current.scale.y = THREE.MathUtils.lerp(rootRef.current.scale.y, crouchScale, damp);
      if (dgeT > 0) {
        rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, (1 - dgeT / 0.35) * Math.PI * 2, 0.5);
      } else {
        rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, 0, damp);
      }
    }

    if (torsoRef.current) {
      const atkTwist = atkT > 0 ? Math.sin((atkT / 0.35) * Math.PI) * 0.62 : 0;
      const runSway = state === 'idle' ? 0 : Math.cos(phase) * 0.04 * speedFactor;
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, torsoLean, damp);
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, atkTwist + runSway, 0.4);
      torsoRef.current.position.y = 0.88 + strideBob;
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.8) * 0.07;
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, -torsoLean * 0.35, damp);
    }

    // Articulated Flowing Scarf
    if (scarfTopRef.current && scarfTailRef.current) {
      const windLift = 0.25 + speedFactor * 0.65 + Math.sin(t * (4 + speedFactor * 8)) * (0.08 + speedFactor * 0.16);
      scarfTopRef.current.rotation.x = THREE.MathUtils.lerp(scarfTopRef.current.rotation.x, windLift, damp);
      scarfTailRef.current.rotation.x = Math.sin(t * (5 + speedFactor * 9) - 0.6) * (0.14 + speedFactor * 0.22);
    }

    // Two-Joint Articulated Legs & Knees
    if (leftLegRef.current && rightLegRef.current && leftKneeRef.current && rightKneeRef.current) {
      if (state === 'jump') {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -0.55, damp);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0.42, damp);
        leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, 0.95, damp);
        rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, 0.65, damp);
      } else if (state === 'crouch') {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -0.55 + swing, damp);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -0.55 - swing, damp);
        leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, 0.9, damp);
        rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, 0.9, damp);
      } else {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, damp);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, damp);
        // Knee bends cleanly when leg swings backward/lifts
        const leftBend = state === 'idle' ? 0.06 : Math.max(0.08, Math.sin(phase - 0.8) * 0.75 * speedFactor);
        const rightBend = state === 'idle' ? 0.06 : Math.max(0.08, -Math.sin(phase - 0.8) * 0.75 * speedFactor);
        leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, leftBend, damp);
        rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rightBend, damp);
      }
    }

    // Two-Joint Articulated Arms & Elbows
    if (leftArmRef.current && rightArmRef.current && leftElbowRef.current && rightElbowRef.current) {
      if (atkT > 0) {
        const p = 1 - atkT / 0.35;
        rightArmRef.current.rotation.x = -1.75 + p * 2.65;
        rightArmRef.current.rotation.z = -0.58 + p * 1.05;
        rightElbowRef.current.rotation.x = -0.35 - Math.sin(p * Math.PI) * 0.4;
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, 0.45, damp);
        leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, -0.55, damp);
      } else if (rngT > 0) {
        const drawP = Math.min(1, (0.35 - rngT) / 0.2);
        leftArmRef.current.rotation.x = -1.48;
        leftElbowRef.current.rotation.x = -0.15;
        rightArmRef.current.rotation.x = -1.42;
        rightElbowRef.current.rotation.x = -0.3 - drawP * 0.65;
      } else if (state === 'swim') {
        leftArmRef.current.rotation.x = -1.2 + Math.sin(t * 6) * 0.85;
        rightArmRef.current.rotation.x = -1.2 - Math.sin(t * 6) * 0.85;
        leftElbowRef.current.rotation.x = -0.35;
        rightElbowRef.current.rotation.x = -0.35;
      } else {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -swing * 0.85, damp);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, swing * 0.85, damp);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.08, damp);
        const elbowFlex = state === 'idle' ? -0.18 : -0.32 - speedFactor * 0.55;
        leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, elbowFlex, damp);
        rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, elbowFlex, damp);
      }
    }

    if (swordRef.current && bowRef.current) {
      const showRanged = rngT > 0;
      swordRef.current.visible = !showRanged;
      bowRef.current.visible = showRanged;
      if (arrowRef.current) {
        arrowRef.current.visible = showRanged && rngT > 0.12;
      }
    }

    if (slashArcRef.current && slashGlowRef.current) {
      const showSlash = atkT > 0.03;
      slashArcRef.current.visible = showSlash;
      slashGlowRef.current.visible = showSlash;
      if (showSlash) {
        const p = 1 - atkT / 0.35;
        slashArcRef.current.rotation.z = -1.3 + p * 2.6;
        slashGlowRef.current.rotation.z = -1.3 + p * 2.6;
        (slashArcRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - p));
        (slashGlowRef.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.45 * (1 - p));
      }
    }

    if (shadowMeshRef.current) {
      const shadowScale = state === 'jump' ? 0.72 : 1.05;
      shadowMeshRef.current.scale.set(shadowScale, shadowScale, 1);
    }

    if (sprintDustRef.current) {
      const showDust = state === 'sprint';
      sprintDustRef.current.visible = showDust;
      if (showDust) {
        sprintDustRef.current.children.forEach((p, idx) => {
          const cycle = ((t * 4.5 + idx * 0.33) % 1);
          p.position.y = 0.08 + cycle * 0.38;
          p.position.z = -0.35 - cycle * 0.85;
          p.scale.setScalar(0.5 + cycle * 0.9);
        });
      }
    }
  });

  return (
    <group>
      {/* Ground Contact Shadow & Sprint Dust Puffs (unscaled by crouch) */}
      <mesh ref={shadowMeshRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.35, 1.35]} />
        <meshBasicMaterial map={shadowMap} transparent opacity={0.7} depthWrite={false} />
      </mesh>

      <group ref={sprintDustRef} visible={false}>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx} position={[(idx - 1) * 0.16, 0.12, -0.45]}>
            <sphereGeometry args={[0.11, 6, 6]} />
            <meshBasicMaterial color="#d6d3d1" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        ))}
      </group>

      <group ref={rootRef} name="ExplorerCharacter">
        {/* Left Articulated Leg (Hip -> Thigh -> Knee -> Shin + Boot) */}
        <group ref={leftLegRef} position={[-0.14, 0.78, 0]}>
          <mesh position={[0, -0.17, 0]} castShadow>
            <capsuleGeometry args={[0.09, 0.18, 6, 10]} />
            <meshStandardMaterial color={char.pantsColor} roughness={0.85} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.34, 0]}>
            <mesh position={[0, -0.15, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.16, 6, 10]} />
              <meshStandardMaterial color={char.pantsColor} roughness={0.85} />
            </mesh>
            <mesh position={[0, -0.32, 0.04]} castShadow>
              <boxGeometry args={[0.15, 0.18, 0.25]} />
              <meshStandardMaterial color="#2b1e16" roughness={0.88} />
            </mesh>
          </group>
        </group>

        {/* Right Articulated Leg */}
        <group ref={rightLegRef} position={[0.14, 0.78, 0]}>
          <mesh position={[0, -0.17, 0]} castShadow>
            <capsuleGeometry args={[0.09, 0.18, 6, 10]} />
            <meshStandardMaterial color={char.pantsColor} roughness={0.85} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.34, 0]}>
            <mesh position={[0, -0.15, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.16, 6, 10]} />
              <meshStandardMaterial color={char.pantsColor} roughness={0.85} />
            </mesh>
            <mesh position={[0, -0.32, 0.04]} castShadow>
              <boxGeometry args={[0.15, 0.18, 0.25]} />
              <meshStandardMaterial color="#2b1e16" roughness={0.88} />
            </mesh>
          </group>
        </group>

        {/* Torso + Flowing Scarf + Backpack + Head + Articulated Arms */}
        <group ref={torsoRef} position={[0, 0.88, 0]}>
          {/* Waist Belt & Buckle */}
          <mesh position={[0, -0.06, 0]} castShadow>
            <cylinderGeometry args={[0.21, 0.2, 0.1, 12]} />
            <meshStandardMaterial color="#2a1d13" roughness={0.65} />
          </mesh>
          <mesh position={[0, -0.06, 0.19]}>
            <boxGeometry args={[0.1, 0.08, 0.04]} />
            <meshStandardMaterial color={char.accentColor} metalness={0.85} roughness={0.25} />
          </mesh>

          {/* Jacket Torso & Collar */}
          <mesh position={[0, 0.24, 0]} castShadow>
            <boxGeometry args={[0.42, 0.54, 0.26]} />
            <meshStandardMaterial color={char.coatColor} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.51, 0.02]} castShadow>
            <torusGeometry args={[0.14, 0.045, 8, 16]} />
            <meshStandardMaterial color={char.accentColor} roughness={0.7} />
          </mesh>

          {/* Animated Multi-Segment Flowing Scarf */}
          <group ref={scarfTopRef} position={[0.06, 0.5, -0.12]}>
            <mesh position={[0, -0.16, -0.04]} castShadow>
              <boxGeometry args={[0.14, 0.34, 0.035]} />
              <meshStandardMaterial color={char.accentColor} roughness={0.75} />
            </mesh>
            <group ref={scarfTailRef} position={[0, -0.32, -0.04]}>
              <mesh position={[0, -0.15, -0.02]} castShadow>
                <boxGeometry args={[0.12, 0.3, 0.03]} />
                <meshStandardMaterial color={char.accentColor} roughness={0.75} />
              </mesh>
            </group>
          </group>

          {/* Explorer Backpack + Rolled Bedroll */}
          <group position={[0, 0.24, -0.2]}>
            <mesh castShadow>
              <boxGeometry args={[0.32, 0.42, 0.18]} />
              <meshStandardMaterial color="#4b3f2f" roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.24, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.065, 0.065, 0.34, 10]} />
              <meshStandardMaterial color={char.accentColor} roughness={0.85} />
            </mesh>
          </group>

          {/* Head + Hat + Goggles */}
          <group ref={headRef} position={[0, 0.67, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial color="#e0ac8b" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.03, 0.14]}>
              <boxGeometry args={[0.22, 0.06, 0.06]} />
              <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.1, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.28, 0.03, 16]} />
              <meshStandardMaterial color={char.hatColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.17, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.17, 0.13, 14]} />
              <meshStandardMaterial color={char.hatColor} roughness={0.82} />
            </mesh>
          </group>

          {/* Left Articulated Arm + Bow */}
          <group ref={leftArmRef} position={[-0.28, 0.45, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <capsuleGeometry args={[0.07, 0.16, 6, 10]} />
              <meshStandardMaterial color={char.coatColor} roughness={0.78} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.24, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.14, 6, 10]} />
                <meshStandardMaterial color={char.coatColor} roughness={0.78} />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshStandardMaterial color="#e0ac8b" roughness={0.65} />
              </mesh>
              <group ref={bowRef} position={[0, -0.2, 0.14]} visible={false}>
                <mesh rotation={[0, Math.PI / 2, 0]}>
                  <torusGeometry args={[0.36, 0.025, 8, 16, Math.PI]} />
                  <meshStandardMaterial color={ranged.color} roughness={0.45} metalness={0.45} />
                </mesh>
                {/* Bowstring */}
                <mesh position={[0, 0, -0.02]}>
                  <cylinderGeometry args={[0.006, 0.006, 0.72, 6]} />
                  <meshBasicMaterial color="#e7e5e4" />
                </mesh>
                {/* Notched Glowing Arrow */}
                <mesh ref={arrowRef} position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.012, 0.012, 0.52, 6]} />
                  <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.4} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Right Articulated Arm + Melee Weapon */}
          <group ref={rightArmRef} position={[0.28, 0.45, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <capsuleGeometry args={[0.07, 0.16, 6, 10]} />
              <meshStandardMaterial color={char.coatColor} roughness={0.78} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.24, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.14, 6, 10]} />
                <meshStandardMaterial color={char.coatColor} roughness={0.78} />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshStandardMaterial color="#e0ac8b" roughness={0.65} />
              </mesh>
              <group ref={swordRef} position={[0, -0.24, 0.14]} rotation={[Math.PI / 2.2, 0, 0]}>
                <mesh position={[0, 0.08, 0]} castShadow>
                  <cylinderGeometry args={[0.025, 0.025, 0.18, 8]} />
                  <meshStandardMaterial color={melee.accentColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, 0.2, 0]}>
                  <boxGeometry args={[0.14, 0.03, 0.05]} />
                  <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.52, 0]} castShadow>
                  <boxGeometry args={[0.045, 0.64, 0.02]} />
                  <meshStandardMaterial
                    color={melee.color}
                    emissive={melee.accentColor}
                    emissiveIntensity={0.22}
                    metalness={0.88}
                    roughness={0.2}
                  />
                </mesh>
              </group>
            </group>
          </group>

          {/* Dual-Layer Melee Slash Arc + Additive Glow Ribbon */}
          <mesh ref={slashArcRef} position={[0, 0.28, 0.45]} rotation={[Math.PI / 2.2, 0, 0]} visible={false}>
            <ringGeometry args={[0.75, 1.42, 24, 1, -0.95, 1.9]} />
            <meshBasicMaterial color={melee.accentColor} transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={slashGlowRef} position={[0, 0.28, 0.45]} rotation={[Math.PI / 2.2, 0, 0]} visible={false}>
            <ringGeometry args={[0.55, 1.68, 24, 1, -1.05, 2.1]} />
            <meshBasicMaterial
              color="#fef08a"
              transparent
              opacity={0.45}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
};
