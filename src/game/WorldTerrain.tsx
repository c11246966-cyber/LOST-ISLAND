import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WORLDS } from '../data/worlds';
import { getQualitySettings, useGameStore } from '../store/gameStore';
import { AssetManager, isSoftwareGl } from '../systems/AssetManager';
import { groundHeightAt } from '../systems/TerrainMath';
import { WeatherType, WorldId } from '../types/game';

const TERRAIN_SIZE = 190;

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uDayFactor;
  uniform float uAurora;
  uniform float uUnderwater;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);
    float grad = pow(clamp(h, 0.0, 1.0), 0.58);
    vec3 col = mix(uHorizonColor, uZenithColor, grad);

    // Subtle horizon glow / underwater caustic shafts
    if (uUnderwater > 0.5) {
      float caustic = sin(dir.x * 14.0 + uTime * 0.9) * cos(dir.z * 14.0 - uTime * 0.7);
      col += vec3(0.05, 0.22, 0.28) * max(0.0, caustic) * smoothstep(0.0, 0.85, h);
    } else {
      // Sun / Moon disc & scattering halo
      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
      float halo = pow(sunDot, 10.0) * 0.35 + pow(sunDot, 96.0) * 0.9;
      float disc = smoothstep(0.9985, 0.9996, sunDot);
      col += uSunColor * (halo * (0.45 + 0.55 * uDayFactor) + disc * 1.4);

      // Night stars
      float nightWeight = 1.0 - smoothstep(0.1, 0.55, uDayFactor);
      if (nightWeight > 0.01 && h > 0.05) {
        vec3 starGrid = floor(dir * 210.0);
        float s = hash31(starGrid);
        if (s > 0.992) {
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.5 + s * 100.0);
          col += vec3(0.85, 0.92, 1.0) * nightWeight * twinkle * smoothstep(0.05, 0.4, h);
        }
      }

      // Northern Aurora in Frozen Kingdom
      if (uAurora > 0.5 && h > 0.08) {
        float wave1 = sin(dir.x * 6.0 + uTime * 0.35 + sin(dir.z * 4.0) * 1.5);
        float band = smoothstep(0.25, 0.0, abs(h - 0.36 - wave1 * 0.08));
        float shimmer = 0.6 + 0.4 * sin(dir.x * 16.0 - uTime * 0.8);
        vec3 auroraCol = mix(vec3(0.12, 0.92, 0.65), vec3(0.32, 0.62, 0.98), clamp(wave1 * 0.5 + 0.5, 0.0, 1.0));
        col += auroraCol * band * shimmer * 0.42;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const WorldTerrain: React.FC = () => {
  const save = useGameStore((s) => s.save);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const currentWeather = useGameStore((s) => s.currentWeather);
  const worldId = save.currentWorldId;
  const world = WORLDS[worldId];
  const qualityCfg = getQualitySettings(save.settings.quality);

  const { scene, gl } = useThree();
  const textures = useMemo(() => AssetManager.getWorldTextures(worldId), [worldId]);

  // Mandatory RoomEnvironment IBL for realistic PBR reflections
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
    return () => {
      envRT.dispose();
    };
  }, [gl, scene]);

  // Procedural Atmospheric Sky Dome ShaderMaterial
  const skyUniforms = useMemo(
    () => ({
      uZenithColor: { value: new THREE.Color(world.skyColor) },
      uHorizonColor: { value: new THREE.Color(world.fogColor) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(world.sunColor) },
      uDayFactor: { value: 1 },
      uAurora: { value: 0 },
      uUnderwater: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [skyUniforms]
  );

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  // Procedural sculpted terrain BufferGeometry
  const terrainGeo = useMemo(() => {
    const segs = qualityCfg.segments;
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c1 = new THREE.Color(world.terrainPrimaryColor);
    const c2 = new THREE.Color(world.terrainSecondaryColor);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(worldId, x, z);
      pos.setY(i, y);

      const blend = THREE.MathUtils.clamp((y + 1.5) / 4.5, 0, 1);
      tmp.copy(c2).lerp(c1, blend);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [worldId, qualityCfg.segments, world.terrainPrimaryColor, world.terrainSecondaryColor]);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
    };
  }, [terrainGeo]);

  // Instanced Trees / Upper Canopy / Understory Flora / Natural Boulders
  const trunkInstRef = useRef<THREE.InstancedMesh>(null);
  const crownInstRef = useRef<THREE.InstancedMesh>(null);
  const crownUpperInstRef = useRef<THREE.InstancedMesh>(null);
  const floraInstRef = useRef<THREE.InstancedMesh>(null);
  const rockInstRef = useRef<THREE.InstancedMesh>(null);

  const propsData = useMemo(() => {
    const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
    const flora: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
    const rocks: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];

    for (let i = 0; i < qualityCfg.treeCount; i++) {
      const a = i * 2.39996;
      const r = 16 + ((i * 19.7) % 62);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 8;
      if (Math.hypot(x, z - 20) < 12) continue;
      if (Math.hypot(x, z + 46) < 20) continue;
      if (worldId === WorldId.MYSTERY_JUNGLE && Math.hypot(x - 42, z + 14) < 16) continue;
      const y = groundHeightAt(worldId, x, z);
      if (y < world.waterLevel - 0.3 && !world.isUnderwater) continue;
      trees.push({ x, y, z, scale: 0.8 + (i % 5) * 0.16, rot: (i * 1.1) % (Math.PI * 2) });
    }

    const floraCount = Math.min(96, Math.round(qualityCfg.treeCount * 1.15));
    for (let i = 0; i < floraCount; i++) {
      const a = i * 2.09 + 0.9;
      const r = 9 + ((i * 17.3) % 66);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 6;
      if (Math.hypot(x, z - 20) < 7) continue;
      if (Math.hypot(x, z + 46) < 15) continue;
      const y = groundHeightAt(worldId, x, z);
      if (y < world.waterLevel + 0.15 && !world.isUnderwater) continue;
      flora.push({ x, y, z, scale: 0.55 + (i % 4) * 0.22, rot: i * 1.37 });
    }

    for (let i = 0; i < 42; i++) {
      const a = i * 1.73 + 0.4;
      const r = 14 + ((i * 23.1) % 66);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 5;
      if (Math.hypot(x, z - 20) < 10) continue;
      if (Math.hypot(x, z + 46) < 18) continue;
      const y = groundHeightAt(worldId, x, z);
      rocks.push({ x, y, z, scale: 0.9 + (i % 4) * 0.45, rot: i * 0.8 });
    }
    return { trees, flora, rocks };
  }, [worldId, qualityCfg.treeCount, world.waterLevel, world.isUnderwater]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunkInstRef.current && crownInstRef.current && crownUpperInstRef.current) {
      propsData.trees.forEach((t, i) => {
        dummy.position.set(t.x, t.y + 1.8 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkInstRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, t.y + 3.9 * t.scale, t.z);
        dummy.rotation.set(0.08, t.rot, 0.05);
        dummy.scale.set(t.scale * 1.22, t.scale * 0.88, t.scale * 1.22);
        dummy.updateMatrix();
        crownInstRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x + Math.cos(t.rot) * 0.35 * t.scale, t.y + 5.1 * t.scale, t.z + Math.sin(t.rot) * 0.35 * t.scale);
        dummy.rotation.set(-0.08, t.rot + 0.9, 0.06);
        dummy.scale.set(t.scale * 0.88, t.scale * 0.72, t.scale * 0.88);
        dummy.updateMatrix();
        crownUpperInstRef.current!.setMatrixAt(i, dummy.matrix);

        if (worldId === WorldId.MYSTERY_JUNGLE) color.setHSL(0.32 + (i % 5) * 0.02, 0.58, 0.24);
        else if (worldId === WorldId.LOST_DESERT) color.setHSL(0.28, 0.48, 0.29);
        else if (worldId === WorldId.FROZEN_KINGDOM) color.setHSL(0.54, 0.28, 0.74);
        else if (worldId === WorldId.DEEP_OCEAN) color.setHSL(0.48 + (i % 4) * 0.05, 0.68, 0.42);
        else color.setHSL(0.03, 0.38, 0.14);
        crownInstRef.current!.setColorAt(i, color);
        color.offsetHSL(0.015, 0.04, 0.05);
        crownUpperInstRef.current!.setColorAt(i, color);
      });
      trunkInstRef.current.instanceMatrix.needsUpdate = true;
      crownInstRef.current.instanceMatrix.needsUpdate = true;
      crownUpperInstRef.current.instanceMatrix.needsUpdate = true;
      if (crownInstRef.current.instanceColor) crownInstRef.current.instanceColor.needsUpdate = true;
      if (crownUpperInstRef.current.instanceColor) crownUpperInstRef.current.instanceColor.needsUpdate = true;
      trunkInstRef.current.computeBoundingSphere();
      crownInstRef.current.computeBoundingSphere();
      crownUpperInstRef.current.computeBoundingSphere();
    }

    if (floraInstRef.current) {
      propsData.flora.forEach((f, i) => {
        dummy.position.set(f.x, f.y + 0.3 * f.scale, f.z);
        dummy.rotation.set(0.1, f.rot, 0);
        dummy.scale.set(f.scale * 1.1, f.scale * 0.7, f.scale * 1.1);
        dummy.updateMatrix();
        floraInstRef.current!.setMatrixAt(i, dummy.matrix);

        if (worldId === WorldId.MYSTERY_JUNGLE) color.setHSL(0.34 + (i % 4) * 0.02, 0.65, 0.28);
        else if (worldId === WorldId.LOST_DESERT) color.setHSL(0.22, 0.42, 0.34);
        else if (worldId === WorldId.FROZEN_KINGDOM) color.setHSL(0.55, 0.75, 0.65);
        else if (worldId === WorldId.DEEP_OCEAN) color.setHSL(0.5 + (i % 5) * 0.06, 0.85, 0.52);
        else color.setHSL(0.05, 0.75, 0.38);
        floraInstRef.current!.setColorAt(i, color);
      });
      floraInstRef.current.instanceMatrix.needsUpdate = true;
      if (floraInstRef.current.instanceColor) floraInstRef.current.instanceColor.needsUpdate = true;
      floraInstRef.current.computeBoundingSphere();
    }

    if (rockInstRef.current) {
      propsData.rocks.forEach((r, i) => {
        dummy.position.set(r.x, r.y + 0.45 * r.scale, r.z);
        dummy.rotation.set(r.rot * 0.3, r.rot, r.rot * 0.2);
        dummy.scale.set(r.scale * 1.2, r.scale * 0.85, r.scale);
        dummy.updateMatrix();
        rockInstRef.current!.setMatrixAt(i, dummy.matrix);
      });
      rockInstRef.current.instanceMatrix.needsUpdate = true;
      rockInstRef.current.computeBoundingSphere();
    }
  }, [propsData, worldId]);

  // Dynamic Water, Waterfall, Wildlife Birds, Ambient Fireflies/Embers, Flame Flicker, & Weather
  const waterRef = useRef<THREE.Mesh>(null);
  const waterfallRef = useRef<THREE.Mesh>(null);
  const waterfallMistRef = useRef<THREE.Points>(null);
  const birdsRef = useRef<THREE.Group>(null);
  const ambientMotesRef = useRef<THREE.Points>(null);
  const campFlameRef = useRef<THREE.Mesh>(null);
  const campLightRef = useRef<THREE.PointLight>(null);
  const torchLeftFlameRef = useRef<THREE.Mesh>(null);
  const torchRightFlameRef = useRef<THREE.Mesh>(null);
  const weatherRef = useRef<THREE.Points>(null);

  const weatherGeo = useMemo(() => {
    const count = qualityCfg.particleCount;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 110;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [qualityCfg.particleCount]);

  const ambientMotesGeo = useMemo(() => {
    const count = Math.min(85, Math.round(qualityCfg.particleCount * 0.45));
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const ang = i * 2.4;
      const rad = 8 + (i % 35) * 1.8;
      positions[i * 3] = Math.cos(ang) * rad;
      positions[i * 3 + 1] = 1.2 + (i % 7) * 0.9;
      positions[i * 3 + 2] = Math.sin(ang) * rad - 8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [qualityCfg.particleCount]);

  const waterfallMistGeo = useMemo(() => {
    const count = 36;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 5.2;
      positions[i * 3 + 1] = Math.random() * 3.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      weatherGeo.dispose();
      ambientMotesGeo.dispose();
      waterfallMistGeo.dispose();
    };
  }, [weatherGeo, ambientMotesGeo, waterfallMistGeo]);

  // Day/Night Sun Position & Color
  const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
  const isDay = timeOfDay >= 6 && timeOfDay <= 19;
  const sunIntensity = isDay ? Math.max(0.58, Math.sin(Math.max(0.1, sunAngle)) * 1.8) : 0.44;
  const skyBg = isDay ? world.skyColor : '#0f172a';
  const fogCol = isDay ? world.fogColor : '#0f172a';
  const sunX = Math.cos(sunAngle) * 45;
  const sunY = Math.max(12, Math.sin(sunAngle) * 55);
  const sunZ = 28;

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    // Update sky dome uniforms without re-allocating Color/Vector3 objects
    skyUniforms.uTime.value = t;
    skyUniforms.uDayFactor.value = isDay ? Math.max(0.25, Math.sin(Math.max(0.1, sunAngle))) : 0.05;
    skyUniforms.uAurora.value = worldId === WorldId.FROZEN_KINGDOM ? 1 : 0;
    skyUniforms.uUnderwater.value = world.isUnderwater ? 1 : 0;
    skyUniforms.uZenithColor.value.set(skyBg);
    skyUniforms.uHorizonColor.value.set(fogCol);
    skyUniforms.uSunColor.value.set(isDay ? world.sunColor : '#93c5fd');
    skyUniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();

    // Scroll water bump texture for dynamic surface ripples
    textures.waterBump.offset.x = (t * (world.hasLava ? 0.025 : 0.06)) % 1;
    textures.waterBump.offset.y = (t * (world.hasLava ? 0.015 : 0.04)) % 1;

    if (waterRef.current) {
      waterRef.current.position.y = world.waterLevel + Math.sin(t * 1.4) * 0.05;
    }
    if (waterfallRef.current) {
      const mat = waterfallRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.72 + Math.sin(t * 6) * 0.1;
    }
    if (waterfallMistRef.current) {
      const posAttr = waterfallMistRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + delta * 1.8;
        if (y > 3.2) y = 0.05;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // Flickering campfire & temple braziers
    const flicker = 0.88 + Math.sin(t * 17) * 0.12 + Math.cos(t * 29) * 0.08;
    if (campFlameRef.current) {
      campFlameRef.current.scale.set(flicker, 0.9 + Math.sin(t * 21) * 0.2, flicker);
    }
    if (campLightRef.current) {
      campLightRef.current.intensity = 3.8 + Math.sin(t * 15) * 0.9;
    }
    if (torchLeftFlameRef.current && torchRightFlameRef.current) {
      torchLeftFlameRef.current.scale.setScalar(0.9 + Math.sin(t * 19) * 0.16);
      torchRightFlameRef.current.scale.setScalar(0.9 + Math.cos(t * 23) * 0.16);
    }

    // Wildlife Flock with subtle wing bank & flap bob
    if (birdsRef.current) {
      birdsRef.current.children.forEach((b, idx) => {
        const ang = t * 0.35 + idx * 1.1;
        b.position.x = Math.cos(ang) * (20 + idx * 5);
        b.position.z = Math.sin(ang) * (20 + idx * 5) - 10;
        b.position.y = 14 + Math.sin(t * 2.5 + idx) * 1.5;
        b.rotation.y = -ang;
        b.rotation.z = Math.sin(t * 7 + idx) * 0.18;
      });
    }

    // Ambient Fireflies / Spores / Volcanic Embers
    if (ambientMotesRef.current) {
      const posAttr = ambientMotesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + Math.sin(t * 1.4 + i) * delta * 0.35;
        if (world.hasLava) {
          y += delta * 1.1;
          if (y > 9) y = 0.6;
        }
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    if (weatherRef.current && currentWeather !== WeatherType.CLEAR) {
      const posAttr = weatherRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const isRising =
        currentWeather === WeatherType.ASH_STORM || currentWeather === WeatherType.ABYSSAL_CURRENT;
      const speedY =
        currentWeather === WeatherType.RAIN
          ? -22
          : currentWeather === WeatherType.BLIZZARD
            ? -5
            : isRising
              ? 3.2
              : -1.5;
      const driftX = currentWeather === WeatherType.SANDSTORM ? 12 : 2.5;

      for (let i = 0; i < posAttr.count; i++) {
        let x = posAttr.getX(i) + driftX * delta;
        let y = posAttr.getY(i) + speedY * delta;
        if (y < 0) y = 26;
        if (y > 28) y = 0.5;
        if (x > 55) x = -55;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    }
  });

  const ambientMoteColor =
    worldId === WorldId.MYSTERY_JUNGLE
      ? '#bef264'
      : worldId === WorldId.LOST_DESERT
        ? '#fde68a'
        : worldId === WorldId.FROZEN_KINGDOM
          ? '#bae6fd'
          : worldId === WorldId.DEEP_OCEAN
            ? '#67e8f9'
            : '#fb923c';

  return (
    <group>
      <color attach="background" args={[skyBg]} />
      <fogExp2 attach="fog" args={[fogCol, world.fogDensity]} />

      {/* Procedural Gradient Sky Dome with Sun/Moon, Stars, & Aurora */}
      <mesh material={skyMaterial} scale={220}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>

      {/* Balanced 3-Point Studio / Outdoor Lighting */}
      <hemisphereLight args={[world.hemiSkyColor, world.hemiGroundColor, isDay ? 0.74 : 0.42]} />
      <directionalLight
        position={[sunX, sunY, sunZ]}
        intensity={sunIntensity}
        color={isDay ? world.sunColor : '#93c5fd'}
        castShadow={qualityCfg.shadows && !isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      {/* Cool Rim / Fill Light for 3D Silhouette Depth */}
      <directionalLight position={[-35, 18, -32]} intensity={0.32} color={world.hemiSkyColor} />

      {/* Sculpted Terrain with Rapier Trimesh Collider & Bump Relief */}
      <RigidBody type="fixed" colliders="trimesh" friction={1}>
        <mesh geometry={terrainGeo} receiveShadow>
          <meshStandardMaterial
            map={textures.groundMap}
            bumpMap={textures.groundBump}
            bumpScale={0.35}
            vertexColors
            roughness={worldId === WorldId.FROZEN_KINGDOM ? 0.45 : 0.88}
            metalness={0.05}
          />
        </mesh>
      </RigidBody>

      {/* Animated Water / Lagoon / Molten Lava Surface */}
      {!world.isUnderwater && (
        <mesh
          ref={waterRef}
          position={[0, world.waterLevel, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[TERRAIN_SIZE, TERRAIN_SIZE]} />
          <meshStandardMaterial
            color={world.waterColor}
            bumpMap={textures.waterBump}
            bumpScale={world.hasLava ? 0.45 : 0.25}
            emissive={world.hasLava ? '#ff3b00' : '#063d42'}
            emissiveIntensity={world.hasLava ? 1.2 : 0.16}
            transparent={!world.hasLava}
            opacity={world.hasLava ? 1 : 0.8}
            roughness={world.hasLava ? 0.38 : 0.14}
            metalness={world.hasLava ? 0.1 : 0.65}
          />
        </mesh>
      )}

      {/* Instanced Foliage / Multi-Tier Canopies / Understory Flora / Boulders */}
      <instancedMesh
        ref={trunkInstRef}
        args={[undefined, undefined, propsData.trees.length]}
        castShadow={qualityCfg.shadows && !isSoftwareGl}
      >
        <cylinderGeometry args={[0.24, 0.38, 3.6, 8]} />
        <meshStandardMaterial
          map={textures.barkMap}
          bumpMap={textures.barkBump}
          bumpScale={0.22}
          roughness={0.9}
        />
      </instancedMesh>

      <instancedMesh
        ref={crownInstRef}
        args={[undefined, undefined, propsData.trees.length]}
        castShadow={qualityCfg.shadows && !isSoftwareGl}
      >
        {worldId === WorldId.FROZEN_KINGDOM ? (
          <coneGeometry args={[1.9, 4.2, 7]} />
        ) : (
          <dodecahedronGeometry args={[1.85, 1]} />
        )}
        <meshStandardMaterial roughness={0.76} />
      </instancedMesh>

      <instancedMesh
        ref={crownUpperInstRef}
        args={[undefined, undefined, propsData.trees.length]}
        castShadow={qualityCfg.shadows && !isSoftwareGl}
      >
        {worldId === WorldId.FROZEN_KINGDOM ? (
          <coneGeometry args={[1.55, 3.6, 7]} />
        ) : (
          <dodecahedronGeometry args={[1.45, 1]} />
        )}
        <meshStandardMaterial roughness={0.74} />
      </instancedMesh>

      <instancedMesh
        ref={floraInstRef}
        args={[undefined, undefined, propsData.flora.length]}
        receiveShadow
      >
        {worldId === WorldId.FROZEN_KINGDOM || worldId === WorldId.DARK_KINGDOM ? (
          <octahedronGeometry args={[0.55, 0]} />
        ) : (
          <dodecahedronGeometry args={[0.68, 0]} />
        )}
        <meshStandardMaterial
          roughness={worldId === WorldId.FROZEN_KINGDOM ? 0.2 : 0.8}
          emissive={worldId === WorldId.DEEP_OCEAN ? '#0e7490' : worldId === WorldId.DARK_KINGDOM ? '#9a3412' : '#000000'}
          emissiveIntensity={worldId === WorldId.DEEP_OCEAN || worldId === WorldId.DARK_KINGDOM ? 0.55 : 0}
        />
      </instancedMesh>

      {/* Instanced Natural Boulders */}
      <instancedMesh
        ref={rockInstRef}
        args={[undefined, undefined, propsData.rocks.length]}
        castShadow={qualityCfg.shadows && !isSoftwareGl}
        receiveShadow
      >
        <dodecahedronGeometry args={[1.1, 0]} />
        <meshStandardMaterial
          map={textures.stoneMap}
          bumpMap={textures.stoneBump}
          bumpScale={0.28}
          roughness={0.85}
        />
      </instancedMesh>

      {/* BASE CAMP CHECKPOINT STRUCTURE */}
      <group position={[0, groundHeightAt(worldId, 0, 20), 20]}>
        <mesh position={[-3.2, 1.1, 1.5]} rotation={[0, 0.4, 0]} castShadow>
          <coneGeometry args={[2.1, 2.3, 4]} />
          <meshStandardMaterial color="#8c6239" roughness={0.9} />
        </mesh>
        {/* Campfire Stones + Animated Flickering Flame */}
        <mesh position={[0, 0.15, -2.5]} castShadow>
          <torusGeometry args={[0.7, 0.18, 6, 10]} />
          <meshStandardMaterial color="#475569" roughness={0.9} />
        </mesh>
        <mesh ref={campFlameRef} position={[0, 0.42, -2.5]}>
          <coneGeometry args={[0.35, 0.72, 6]} />
          <meshStandardMaterial color="#f97316" emissive="#fb923c" emissiveIntensity={2.4} />
        </mesh>
        <pointLight ref={campLightRef} position={[0, 1.2, -2.5]} color="#fb923c" intensity={4} distance={14} />
      </group>

      {/* MAIN NORTH LANDMARK (Temple / Pyramid / Citadel / Arch / Fortress) */}
      <RigidBody type="fixed" position={[0, groundHeightAt(worldId, 0, -48), -48]}>
        {/* Tier 1 Base */}
        <CuboidCollider args={[11, 1.2, 11]} position={[0, 1.2, 0]} />
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[22, 2.4, 22]} />
          <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.28} roughness={0.85} />
        </mesh>
        {/* Tier 2 */}
        <CuboidCollider args={[7.5, 1.2, 7.5]} position={[0, 3.6, 0]} />
        <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[15, 2.4, 15]} />
          <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.28} roughness={0.82} />
        </mesh>
        {/* Tier 3 Crown / Pyramid Apex */}
        {worldId === WorldId.LOST_DESERT ? (
          <mesh position={[0, 8.8, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[9.5, 8.5, 4]} />
            <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.28} roughness={0.78} />
          </mesh>
        ) : (
          <mesh position={[0, 6.2, 0]} castShadow>
            <boxGeometry args={[8.5, 2.8, 8.5]} />
            <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.28} roughness={0.8} />
          </mesh>
        )}
        {/* Climbable Front Stone Stairs */}
        {[0, 1, 2, 3, 4].map((step) => (
          <React.Fragment key={step}>
            <CuboidCollider args={[3.2, 0.35, 1.1]} position={[0, 0.35 + step * 0.55, 12.2 - step * 1.4]} />
            <mesh position={[0, 0.35 + step * 0.55, 12.2 - step * 1.4]} receiveShadow castShadow>
              <boxGeometry args={[6.4, 0.7, 2.2]} />
              <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.25} roughness={0.88} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Ornate Golden Portal Pillars + Flickering Braziers */}
        <mesh position={[-3.4, 4.2, 7.6]} castShadow>
          <cylinderGeometry args={[0.45, 0.55, 5.2, 10]} />
          <meshStandardMaterial map={textures.goldMap} metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[3.4, 4.2, 7.6]} castShadow>
          <cylinderGeometry args={[0.45, 0.55, 5.2, 10]} />
          <meshStandardMaterial map={textures.goldMap} metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh ref={torchLeftFlameRef} position={[-3.4, 7.05, 7.6]}>
          <coneGeometry args={[0.42, 0.85, 6]} />
          <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={2.6} />
        </mesh>
        <mesh ref={torchRightFlameRef} position={[3.4, 7.05, 7.6]}>
          <coneGeometry args={[0.42, 0.85, 6]} />
          <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={2.6} />
        </mesh>
        <pointLight position={[0, 5.5, 8.2]} color="#fbbf24" intensity={6} distance={24} />
      </RigidBody>

      {/* WORLD 1: JADE CASCADE WATERFALL, VOLUMETRIC SUNBEAMS & CRYSTAL HOLLOW CAVERN */}
      {worldId === WorldId.MYSTERY_JUNGLE && (
        <>
          {/* Waterfall Cliff & Animated Cascade at (48, -18) */}
          <group position={[50, 0, -18]}>
            <mesh position={[0, 8, 0]} castShadow receiveShadow>
              <dodecahedronGeometry args={[9, 1]} />
              <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.32} roughness={0.9} />
            </mesh>
            <mesh ref={waterfallRef} position={[-5.2, 5.2, 2.2]} rotation={[0, -0.5, 0]}>
              <planeGeometry args={[5.5, 13]} />
              <meshStandardMaterial
                color="#7dd3fc"
                bumpMap={textures.waterBump}
                bumpScale={0.35}
                emissive="#0284c7"
                emissiveIntensity={0.42}
                transparent
                opacity={0.78}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Lagoon Foam Ring & Rising Mist */}
            <mesh position={[-6.5, world.waterLevel + 0.08, 3]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.5, 4.4, 24]} />
              <meshBasicMaterial color="#e0f2fe" transparent opacity={0.48} />
            </mesh>
            <points ref={waterfallMistRef} position={[-6.2, world.waterLevel + 0.2, 2.8]} geometry={waterfallMistGeo}>
              <pointsMaterial
                map={textures.glowSprite}
                size={1.6}
                color="#e0f2fe"
                transparent
                opacity={0.38}
                depthWrite={false}
              />
            </points>
          </group>

          {/* Crystal Hollow Cavern Arch at (-46, -18) */}
          <group position={[-46, groundHeightAt(worldId, -46, -18), -18]}>
            <mesh position={[0, 3.2, 0]} rotation={[0, 0.4, 0]} castShadow>
              <torusGeometry args={[5.5, 1.7, 8, 16, Math.PI]} />
              <meshStandardMaterial map={textures.stoneMap} bumpMap={textures.stoneBump} bumpScale={0.3} roughness={0.92} />
            </mesh>
            {[-2.2, 0, 2.4].map((cx, idx) => (
              <mesh key={idx} position={[cx, 1.4 + idx * 0.2, -1.2]} rotation={[0.2, idx, 0.2]}>
                <octahedronGeometry args={[0.75, 0]} />
                <meshStandardMaterial
                  color="#22d3ee"
                  emissive="#06b6d4"
                  emissiveIntensity={1.7}
                  roughness={0.15}
                  metalness={0.2}
                />
              </mesh>
            ))}
            <pointLight position={[0, 3, 0]} color="#22d3ee" intensity={7} distance={18} />
          </group>

          {/* Soft Volumetric Canopy Sunbeams */}
          {isDay && (
            <group position={[0, 12, -12]}>
              {[
                [-14, 0, 4],
                [10, 1, -8],
                [2, 0, -24],
              ].map(([bx, by, bz], idx) => (
                <mesh key={idx} position={[bx, by, bz]} rotation={[0.15, 0, -0.22]}>
                  <coneGeometry args={[5.5, 24, 16, 1, true]} />
                  <meshBasicMaterial
                    color="#fef3c7"
                    transparent
                    opacity={0.045}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              ))}
            </group>
          )}
        </>
      )}

      {/* WORLD 4: SUNKEN GALLEON SILHOUETTE & ABYSSAL LIGHT RAYS */}
      {worldId === WorldId.DEEP_OCEAN && (
        <>
          <group position={[40, groundHeightAt(worldId, 40, -12) + 1.5, -12]} rotation={[0.12, -0.5, 0.22]}>
            <mesh castShadow>
              <boxGeometry args={[5.5, 3.2, 14]} />
              <meshStandardMaterial map={textures.barkMap} bumpMap={textures.barkBump} bumpScale={0.25} roughness={0.9} />
            </mesh>
            <mesh position={[0, 5.5, 0]}>
              <cylinderGeometry args={[0.25, 0.35, 9, 8]} />
              <meshStandardMaterial map={textures.barkMap} bumpMap={textures.barkBump} bumpScale={0.25} roughness={0.9} />
            </mesh>
          </group>
          <group position={[0, 14, -18]}>
            {[
              [-16, 0, 2],
              [14, 0, -6],
            ].map(([bx, by, bz], idx) => (
              <mesh key={idx} position={[bx, by, bz]} rotation={[0.12, 0, 0.18]}>
                <coneGeometry args={[6.5, 28, 16, 1, true]} />
                <meshBasicMaterial
                  color="#67e8f9"
                  transparent
                  opacity={0.055}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
          </group>
        </>
      )}

      {/* Wildlife Flock (Jungle Birds / Ocean Fish) */}
      <group ref={birdsRef}>
        {[0, 1, 2, 3, 4, 5].map((b) => (
          <group key={b} position={[12 + b * 4, 15, -10]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.2, 0.72, 4]} />
              <meshStandardMaterial color={worldId === WorldId.DEEP_OCEAN ? '#38bdf8' : '#fef08a'} />
            </mesh>
            <mesh position={[-0.28, 0, 0]} rotation={[0, 0, 0.25]}>
              <boxGeometry args={[0.5, 0.04, 0.25]} />
              <meshStandardMaterial color={worldId === WorldId.DEEP_OCEAN ? '#0ea5e9' : '#fde047'} />
            </mesh>
            <mesh position={[0.28, 0, 0]} rotation={[0, 0, -0.25]}>
              <boxGeometry args={[0.5, 0.04, 0.25]} />
              <meshStandardMaterial color={worldId === WorldId.DEEP_OCEAN ? '#0ea5e9' : '#fde047'} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Ambient Fireflies / Spores / Embers */}
      <points ref={ambientMotesRef} geometry={ambientMotesGeo}>
        <pointsMaterial
          map={textures.glowSprite}
          size={0.42}
          color={ambientMoteColor}
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Dynamic Weather Particle System */}
      {currentWeather !== WeatherType.CLEAR && (
        <points ref={weatherRef} geometry={weatherGeo}>
          <pointsMaterial
            map={textures.glowSprite}
            size={
              currentWeather === WeatherType.BLIZZARD
                ? 0.34
                : currentWeather === WeatherType.ASH_STORM
                  ? 0.28
                  : 0.22
            }
            color={
              currentWeather === WeatherType.ASH_STORM
                ? '#fb923c'
                : currentWeather === WeatherType.SANDSTORM
                  ? '#fcd34d'
                  : currentWeather === WeatherType.ABYSSAL_CURRENT
                    ? '#67e8f9'
                    : '#e0f2fe'
            }
            transparent
            opacity={0.76}
            depthWrite={false}
          />
        </points>
      )}
    </group>
  );
};
