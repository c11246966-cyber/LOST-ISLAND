import { WorldId } from '../types/game';

export const WORLD_BOUNDARY = 82;

export function groundHeightAt(worldId: WorldId, x: number, z: number): number {
  // Flat safe clearing around spawn camp (0, 20)
  const distToCamp = Math.hypot(x, z - 20);
  const campFlat = Math.min(1, Math.max(0, (distToCamp - 7) / 8));

  // Temple / Boss landmark plateau around (0, -48)
  const distToTemple = Math.hypot(x, z + 48);
  const templeFlat = Math.min(1, Math.max(0, (distToTemple - 14) / 8));

  let h = 0;

  if (worldId === WorldId.MYSTERY_JUNGLE) {
    // Rolling emerald valley with river channel & raised temple plaza
    h =
      Math.sin(x * 0.06) * Math.cos(z * 0.055) * 1.45 +
      Math.sin(x * 0.14 + z * 0.11) * 0.45 +
      Math.cos(x * 0.03 - z * 0.04) * 1.1;

    // River / Waterfall Lagoon dip on the east side near (42, -14)
    const distToLagoon = Math.hypot(x - 42, z + 14);
    if (distToLagoon < 18) {
      const dip = Math.cos((distToLagoon / 18) * (Math.PI / 2)) * 2.1;
      h -= dip;
    }

    // Winding stream from (42, -14) through (12, -5) to (-15, 2)
    const streamDist = Math.abs(z + 0.38 * x - 2.5);
    if (x > -20 && x < 48 && streamDist < 5.5) {
      h -= (1 - streamDist / 5.5) * 1.35;
    }

    // Raised Temple plateau
    if (distToTemple < 22) {
      const lift = (1 - Math.min(1, Math.max(0, (distToTemple - 12) / 10))) * 1.2;
      h = h * templeFlat + lift;
    }

    // Natural perimeter ridge rising into cliffs
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 68) {
      h += Math.pow((edgeDist - 68) / 8, 1.7) * 2.5;
    }

    return h * campFlat;
  }

  if (worldId === WorldId.LOST_DESERT) {
    // Sweeping wind-sculpted dunes
    h =
      Math.sin(x * 0.075 + Math.cos(z * 0.04) * 1.5) * 2.1 +
      Math.cos(z * 0.06) * 0.9;
    const distToOasis = Math.hypot(x - 44, z - 4);
    if (distToOasis < 16) {
      h -= Math.cos((distToOasis / 16) * (Math.PI / 2)) * 2.8;
    }
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 70) {
      h += Math.pow((edgeDist - 70) / 8, 1.6) * 2.2;
    }
    return h * campFlat * templeFlat;
  }

  if (worldId === WorldId.FROZEN_KINGDOM) {
    // Alpine ridges and frozen river basin
    h =
      Math.sin(x * 0.065) * Math.sin(z * 0.065) * 2.2 +
      Math.cos(x * 0.12 - z * 0.09) * 0.65;
    const riverDist = Math.abs(x - Math.sin(z * 0.05) * 12 - 18);
    if (riverDist < 7) {
      h -= (1 - riverDist / 7) * 1.9;
    }
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 68) {
      h += Math.pow((edgeDist - 68) / 7, 1.8) * 3.0;
    }
    return h * campFlat * templeFlat;
  }

  if (worldId === WorldId.DEEP_OCEAN) {
    // Seabed trenches and coral ridges
    h =
      Math.sin(x * 0.07) * Math.cos(z * 0.07) * 1.8 +
      Math.sin(x * 0.16 + z * 0.13) * 0.5 -
      0.8;
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 70) {
      h += Math.pow((edgeDist - 70) / 8, 1.5) * 2.4;
    }
    return h * campFlat * templeFlat;
  }

  // DARK_KINGDOM: Jagged volcanic caldera with lava channels
  h =
    Math.abs(Math.sin(x * 0.075) * Math.cos(z * 0.065)) * 2.4 +
    Math.cos(x * 0.15 + z * 0.12) * 0.5;
  const lavaDist = Math.abs(x - Math.sin(z * 0.06) * 14 + 16);
  if (lavaDist < 4.5 && distToCamp > 9 && distToTemple > 16) {
    h = -1.6;
  }
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 68) {
    h += Math.pow((edgeDist - 68) / 7, 1.8) * 3.2;
  }
  return h * campFlat * templeFlat;
}

export function isLavaAt(worldId: WorldId, x: number, z: number): boolean {
  if (worldId !== WorldId.DARK_KINGDOM) return false;
  return groundHeightAt(worldId, x, z) < -1.15;
}
