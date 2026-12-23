/**
 * Where the flat live site goes on screen: the largest upright square that fits
 * inside the projected live face.
 *
 * On the top and bottom faces, turning the cube rolls the face on screen. All
 * four corners count, because "left" and "right" swap places as it rolls.
 */

import { Vector3, type Camera, type Matrix4 } from "three";
import { CUBE_SIZE, faceFrame } from "./views";

export type Point = [number, number];
export interface Square { left: number; top: number; size: number }

/**
 * Corners in screen pixels, in order around the face.
 * `reach` is the distance from the middle of the face to the edge used, in world units.
 */
export function projectFace(
  faceId: number, reach: number, cube: Matrix4, camera: Camera, width: number, height: number
): Point[] {
  const { normal, right, up } = faceFrame(faceId);
  const corner = new Vector3();
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => {
    corner.fromArray([0, 1, 2].map((i) => normal[i] * CUBE_SIZE / 2 + (right[i] * x + up[i] * y) * reach));
    corner.applyMatrix4(cube).project(camera);
    return [(corner.x + 1) / 2 * width, (1 - corner.y) / 2 * height];
  });
}

/** Largest upright square inside a convex four-sided shape, centred on its corners' middle. */
export function squareWithin(corners: Point[]): Square {
  const cx = corners.reduce((sum, [x]) => sum + x, 0) / corners.length;
  const cy = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
  // For each edge: the half side at which a corner of the square touches it.
  const half = Math.min(...corners.map(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length];
    const dx = bx - ax;
    const dy = by - ay;
    return Math.abs(dx * (cy - ay) - dy * (cx - ax)) / (Math.abs(dx) + Math.abs(dy) || 1);
  }));
  return { left: cx - half, top: cy - half, size: Math.max(1, half * 2) };
}
