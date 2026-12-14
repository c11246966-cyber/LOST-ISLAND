import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CHARACTERS, WEAPONS } from '../data/items';
import { WORLDS } from '../data/worlds';
import { useGameStore } from '../store/gameStore';
import { EightDEngine } from '../LostWorld8DEngine';
import { AudioManager } from '../systems/AudioManager';
import { InputManager } from '../systems/InputManager';
import { WORLD_BOUNDARY, groundHeightAt, isLavaAt } from '../systems/TerrainMath';
import { ScreenState, WorldId } from '../types/game';
import { ExplorerModel, PlayerAnimState } from './ExplorerModel';

// Pre-allocated math helpers (zero GC inside useFrame)
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

interface PlayerControllerProps {
  playerWorldPosRef: React.MutableRefObject<THREE.Vector3>;
  playerAttackPulseRef: React.MutableRefObject<{ time: number; damage: number; range: number }>;
  interactTriggerRef: React.MutableRefObject<number>;
}

export const PlayerController: React.FC<PlayerControllerProps> = ({
  playerWorldPosRef,
  playerAttackPulseRef,
  interactTriggerRef,
}) => {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const modelGroupRef = useRef<THREE.Group>(null);
  const animStateRef = useRef<PlayerAnimState>('idle');
  const attackTimerRef = useRef(0);
  const rangedTimerRef = useRef(0);
  const dodgeTimerRef = useRef(0);

  const yawRef = useRef(Math.PI);
  const pitchRef = useRef(0.32);
  const zoomDistRef = useRef(7.5);
  const facingYawRef = useRef(Math.PI);

  const coyoteRef = useRef(0);
  const jumpCooldownRef = useRef(0);
  const attackCooldownRef = useRef(0);
  const rangedCooldownRef = useRef(0);
  const dodgeCooldownRef = useRef(0);
  const footstepTimerRef = useRef(0);
  const lavaTickRef = useRef(0);
  const syncTimerRef = useRef(0);

  const { camera, gl } = useThree();

  const screen = useGameStore((s) => s.screen);
  const save = useGameStore((s) => s.save);
  const sessionKey = useGameStore((s) => s.sessionKey);

  const worldDef = WORLDS[save.currentWorldId];
  const charDef = CHARACTERS.find((c) => c.id === save.selectedCharacterId) || CHARACTERS[0];

  // Attach canvas pointer/wheel events
  useEffect(() => {
    return InputManager.attachCanvasEvents(gl.domElement);
  }, [gl]);

  // Reset rigid body position on level launch / fast travel / respawn
  useEffect(() => {
    const rb = rigidBodyRef.current;
    if (!rb) return;
    const [x, , z] = save.playerPosition;
    const gy = groundHeightAt(save.currentWorldId, x, z);
    const spawnY = Math.max(gy + 0.5, save.playerPosition[1]);
    rb.setTranslation({ x, y: spawnY, z }, true);
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    playerWorldPosRef.current.set(x, spawnY, z);
    // Snap camera behind player immediately
    const camX = x + Math.sin(yawRef.current) * zoomDistRef.current;
    const camZ = z + Math.cos(yawRef.current) * zoomDistRef.current;
    camera.position.set(camX, spawnY + 3.2, camZ);
    camera.lookAt(x, spawnY + 1.4, z);
  }, [sessionKey]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rb = rigidBodyRef.current;
    if (!rb) return;

    const store = useGameStore.getState();
    if (store.screen !== ScreenState.PLAYING) return;

    store.tickSurvivalAndTime(dt);

    // 1. Camera Orbit & Zoom from InputManager
    const { dx, dy, zoom } = InputManager.consumeCameraDeltas();
    const sens = 0.0042 * store.save.settings.cameraSensitivity;
    const invertMul = store.save.settings.invertY ? -1 : 1;
    yawRef.current -= dx * sens;
    pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + dy * sens * invertMul, -0.22, 1.18);
    zoomDistRef.current = THREE.MathUtils.clamp(zoomDistRef.current + zoom, 4.2, 14.5);

    // 2. Read current physics translation & velocity
    const t = rb.translation();
    const vel = rb.linvel();
    const pos = playerWorldPosRef.current;
    pos.set(t.x, t.y, t.z);

    const floorY = groundHeightAt(store.save.currentWorldId, t.x, t.z);

    // Safety floor clamp so player never falls through terrain on lag spikes
    if (t.y < floorY - 0.5) {
      rb.setTranslation({ x: t.x, y: floorY + 0.25, z: t.z }, true);
      rb.setLinvel({ x: vel.x, y: 0, z: vel.z }, true);
    }

    // Clamp world boundary smoothly
    if (Math.abs(t.x) > WORLD_BOUNDARY || Math.abs(t.z) > WORLD_BOUNDARY) {
      const cx = THREE.MathUtils.clamp(t.x, -WORLD_BOUNDARY, WORLD_BOUNDARY);
      const cz = THREE.MathUtils.clamp(t.z, -WORLD_BOUNDARY, WORLD_BOUNDARY);
      rb.setTranslation({ x: cx, y: t.y, z: cz }, true);
    }

    const isNearGround = t.y <= floorY + 0.55 || Math.abs(vel.y) < 0.25;
    if (isNearGround) coyoteRef.current = 0.16;
    else coyoteRef.current = Math.max(0, coyoteRef.current - dt);

    jumpCooldownRef.current = Math.max(0, jumpCooldownRef.current - dt);
    attackCooldownRef.current = Math.max(0, attackCooldownRef.current - dt);
    rangedCooldownRef.current = Math.max(0, rangedCooldownRef.current - dt);
    dodgeCooldownRef.current = Math.max(0, dodgeCooldownRef.current - dt);
    attackTimerRef.current = Math.max(0, attackTimerRef.current - dt);
    rangedTimerRef.current = Math.max(0, rangedTimerRef.current - dt);
    dodgeTimerRef.current = Math.max(0, dodgeTimerRef.current - dt);

    // 3. Swimming & Climbing detection
    const isUnderwaterWorld = !!worldDef.isUnderwater;
    const isSwimming = isUnderwaterWorld || (!worldDef.hasLava && t.y < worldDef.waterLevel - 0.15);
    const nearTempleStairs =
      store.save.currentWorldId === WorldId.MYSTERY_JUNGLE &&
      Math.abs(t.x) < 6 &&
      t.z < -26 &&
      t.z > -46;

    // 4. Lava Hazard check (Dark Kingdom)
    if (isLavaAt(store.save.currentWorldId, t.x, t.z) && t.y < -0.5) {
      lavaTickRef.current += dt;
      if (lavaTickRef.current >= 0.65) {
        lavaTickRef.current = 0;
        store.damagePlayer(14);
      }
    }

    // 5. Movement Input relative to camera yaw
    const inp = InputManager.state;
    const rawForward = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0) + inp.joyY;
    const rawStrafe = (inp.right ? 1 : 0) - (inp.left ? 1 : 0) + inp.joyX;

    _camForward.set(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current)).normalize();
    _camRight.set(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current)).normalize();

    _moveDir.set(0, 0, 0);
    _moveDir.addScaledVector(_camForward, rawForward);
    _moveDir.addScaledVector(_camRight, rawStrafe);
    const inputMag = Math.min(1, _moveDir.length());
    if (inputMag > 0.01) _moveDir.normalize();

    // Stamina & Speed
    let stamina = store.save.stamina;
    const isMoving = inputMag > 0.08;
    const wantsSprint = inp.sprint && isMoving && !inp.crouch && stamina > 3;
    if (wantsSprint) {
      stamina = Math.max(0, stamina - 18 * dt);
    } else {
      stamina = Math.min(store.save.maxStamina, stamina + 14 * dt);
    }

    let speed = 7.4 * charDef.speedBonus;
    if (wantsSprint) speed *= 1.55;
    else if (inp.crouch) speed *= 0.55;
    else if (isSwimming) speed *= 0.88;

    // Dodge Roll Burst
    if (inp.dodge && dodgeCooldownRef.current <= 0 && stamina >= 16) {
      dodgeCooldownRef.current = 0.85;
      dodgeTimerRef.current = 0.35;
      stamina = Math.max(0, stamina - 16);
      AudioManager.playSfx('dodge');
      const dashDirX = isMoving ? _moveDir.x : -Math.sin(facingYawRef.current);
      const dashDirZ = isMoving ? _moveDir.z : -Math.cos(facingYawRef.current);
      rb.setLinvel({ x: dashDirX * 16, y: vel.y + 1.5, z: dashDirZ * 16 }, true);
    }

    // Apply horizontal velocity when not mid-dodge
    let nextVy = vel.y;
    if (dodgeTimerRef.current <= 0) {
      const targetVx = _moveDir.x * speed * inputMag;
      const targetVz = _moveDir.z * speed * inputMag;
      const vx = THREE.MathUtils.lerp(vel.x, targetVx, 1 - Math.exp(-12 * dt));
      const vz = THREE.MathUtils.lerp(vel.z, targetVz, 1 - Math.exp(-12 * dt));

      // Jump / Swim Ascend
      if (isUnderwaterWorld) {
        nextVy = inp.jump ? 4.8 : inp.crouch ? -4.2 : vel.y * 0.88;
      } else if (isSwimming && inp.jump) {
        nextVy = 4.6;
      } else if (inp.jump && coyoteRef.current > 0 && jumpCooldownRef.current <= 0) {
        nextVy = 8.4;
        coyoteRef.current = 0;
        jumpCooldownRef.current = 0.35;
        AudioManager.playSfx('jump');
      }

      rb.setLinvel({ x: vx, y: nextVy, z: vz }, true);
    }

    // 6. Combat: Melee & Ranged
    const meleeWeapon = WEAPONS[store.save.equippedMeleeId] || WEAPONS.machete;
    const meleeTier = store.save.weaponUpgrades[meleeWeapon.id] || 1;
    const meleeDamage = Math.round((meleeWeapon.damage + charDef.damageBonus) * (1 + (meleeTier - 1) * 0.22));

    if (inp.attack && attackCooldownRef.current <= 0 && stamina >= meleeWeapon.staminaCost) {
      attackCooldownRef.current = meleeWeapon.cooldown;
      attackTimerRef.current = 0.35;
      stamina = Math.max(0, stamina - meleeWeapon.staminaCost);
      AudioManager.playSfx('melee');
      playerAttackPulseRef.current = {
        time: performance.now(),
        damage: meleeDamage,
        range: meleeWeapon.range,
      };
    }

    const rangedWeapon = WEAPONS[store.save.equippedRangedId] || WEAPONS.hunters_bow;
    const rangedTier = store.save.weaponUpgrades[rangedWeapon.id] || 1;
    const rangedDamage = Math.round((rangedWeapon.damage + charDef.damageBonus) * (1 + (rangedTier - 1) * 0.22));

    if (inp.rangedAttack && rangedCooldownRef.current <= 0 && stamina >= rangedWeapon.staminaCost) {
      const ammoType = rangedWeapon.ammoType || 'arrow';
      if (store.consumeAmmo(ammoType)) {
        rangedCooldownRef.current = rangedWeapon.cooldown;
        rangedTimerRef.current = 0.32;
        stamina = Math.max(0, stamina - rangedWeapon.staminaCost);
        AudioManager.playSfx('ranged');
        const dirX = -Math.sin(facingYawRef.current);
        const dirZ = -Math.cos(facingYawRef.current);
        store.spawnProjectile({
          origin: [t.x + dirX * 0.6, t.y + 1.25, t.z + dirZ * 0.6],
          direction: [dirX, 0.04, dirZ],
          speed: 32,
          damage: rangedDamage,
          color: rangedWeapon.accentColor,
          ttl: 1.6,
        });
      }
      inp.rangedAttack = false;
    }

    // 7. Interact trigger (E or Mobile Interact button)
    if (inp.interact) {
      inp.interact = false;
      interactTriggerRef.current = performance.now();
    }

    // 8. Facing Rotation & Animation State
    if (isMoving && modelGroupRef.current) {
      const targetYaw = Math.atan2(-_moveDir.x, -_moveDir.z);
      let diff = targetYaw - facingYawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingYawRef.current += diff * (1 - Math.exp(-12 * dt));
    }
    if (modelGroupRef.current) {
      modelGroupRef.current.rotation.y = facingYawRef.current;
    }

    if (dodgeTimerRef.current > 0) animStateRef.current = 'dodge';
    else if (isSwimming) animStateRef.current = 'swim';
    else if (!isNearGround && !isUnderwaterWorld) animStateRef.current = 'jump';
    else if (nearTempleStairs && isMoving) animStateRef.current = 'climb';
    else if (inp.crouch) animStateRef.current = 'crouch';
    else if (wantsSprint) animStateRef.current = 'sprint';
    else if (isMoving && inputMag > 0.65) animStateRef.current = 'run';
    else if (isMoving) animStateRef.current = 'walk';
    else animStateRef.current = 'idle';

    // Footstep sound rhythm
    if (isMoving && isNearGround && !isSwimming) {
      footstepTimerRef.current += dt * (wantsSprint ? 1.5 : 1);
      if (footstepTimerRef.current > 0.38) {
        footstepTimerRef.current = 0;
        AudioManager.playSfx('footstep');
      }
    }

    EightDEngine.updateKinematics({
      enabled: store.save.settings.eightDMode ?? true,
      playerPos: [t.x, t.y, t.z],
      cameraYaw: yawRef.current,
      isSprinting: wantsSprint,
      isDodging: dodgeTimerRef.current > 0,
      isMoving,
      isSwimming,
    });
    const fx = EightDEngine.stepCameraEffects(dt, rawStrafe, clock.getElapsedTime());

    // 9. Third-Person 8D Dynamic Camera with Terrain Collision Avoidance & Sprint FOV
    const horizDist = zoomDistRef.current * Math.cos(pitchRef.current);
    const vertDist = zoomDistRef.current * Math.sin(pitchRef.current) + 1.85;
    let camX = t.x + Math.sin(yawRef.current) * horizDist + fx.shakeX;
    let camZ = t.z + Math.cos(yawRef.current) * horizDist;
    let camY = t.y + vertDist + fx.shakeY + fx.bobY;

    // Terrain collision check along camera line & camera position
    const camGround = groundHeightAt(store.save.currentWorldId, camX, camZ);
    if (camY < camGround + 0.85) {
      camY = camGround + 0.85;
    }

    _desiredCamPos.set(camX, camY, camZ);
    camera.position.lerp(_desiredCamPos, 1 - Math.exp(-12 * dt));
    _lookTarget.set(t.x + fx.shakeX * 0.5, t.y + 1.35 + fx.shakeY * 0.5 + fx.bobY * 0.5, t.z);
    camera.lookAt(_lookTarget);
    camera.rotateZ(fx.roll);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = wantsSprint ? 68 : 60;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-8 * dt));
        camera.updateProjectionMatrix();
      }
    }

    // 10. Periodic Store Sync for HUD & Minimap (throttled to ~10Hz so React never stalls 60fps)
    syncTimerRef.current += dt;
    if (syncTimerRef.current >= 0.09) {
      syncTimerRef.current = 0;
      store.setHealthAndStamina(store.save.health, stamina);
      store.updatePlayerPosition([t.x, t.y, t.z], facingYawRef.current);
    } else if (Math.abs(stamina - store.save.stamina) > 1.5) {
      store.setHealthAndStamina(store.save.health, stamina);
    }
  });

  if (screen !== ScreenState.PLAYING && screen !== ScreenState.PAUSED) {
    // Keep mounted cleanly when paused; only render when playing/paused
  }

  return (
    <RigidBody
      ref={rigidBodyRef}
      colliders={false}
      mass={1}
      type="dynamic"
      position={save.playerPosition}
      enabledRotations={[false, false, false]}
      linearDamping={0.45}
      ccd
      gravityScale={worldDef.isUnderwater ? 0.12 : 1.35}
    >
      <CapsuleCollider args={[0.52, 0.34]} position={[0, 0.88, 0]} />
      <group ref={modelGroupRef}>
        <ExplorerModel
          characterId={save.selectedCharacterId}
          meleeWeaponId={save.equippedMeleeId}
          rangedWeaponId={save.equippedRangedId}
          animStateRef={animStateRef}
          attackTimerRef={attackTimerRef}
          rangedTimerRef={rangedTimerRef}
          dodgeTimerRef={dodgeTimerRef}
        />
      </group>
    </RigidBody>
  );
};
