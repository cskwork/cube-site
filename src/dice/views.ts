/**
 * Camera viewpoints for the cube, as pure math so they can be unit-tested
 * without WebGL.
 *
 * The cube itself never rotates; OrbitControls moves the camera around it.
 * A "view" is therefore a camera position on a sphere around the origin.
 */

export type Vec3 = [number, number, number];

/** Outward normals in face-id order: +X, -X, +Y, -Y, +Z, -Z. */
export const FACE_NORMALS: ReadonlyArray<Vec3> = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1]
];

export interface Spherical {
  radius: number;
  /** Polar angle from +Y, radians (0 = straight above). */
  phi: number;
  /** Azimuth around +Y from +Z, radians. */
  theta: number;
}

const EPS = 1e-4;

export function toSpherical([x, y, z]: Vec3): Spherical {
  const radius = Math.hypot(x, y, z);
  if (radius === 0) return { radius: 0, phi: Math.PI / 2, theta: 0 };
  return {
    radius,
    phi: Math.acos(Math.min(1, Math.max(-1, y / radius))),
    theta: Math.atan2(x, z)
  };
}

export function fromSpherical({ radius, phi, theta }: Spherical): Vec3 {
  const s = Math.sin(phi);
  return [radius * s * Math.sin(theta), radius * Math.cos(phi), radius * s * Math.cos(theta)];
}

/** Keep the polar angle off the exact poles, where OrbitControls degenerates. */
export function clampPhi(phi: number): number {
  return Math.min(Math.PI - EPS * 10, Math.max(EPS * 10, phi));
}

/** Shortest signed angular distance from a to b, in (-PI, PI]. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Interpolate two camera positions along the sphere (shortest azimuth). */
export function slerpPosition(from: Vec3, to: Vec3, t: number): Vec3 {
  const a = toSpherical(from);
  const b = toSpherical(to);
  return fromSpherical({
    radius: a.radius + (b.radius - a.radius) * t,
    phi: clampPhi(a.phi + (b.phi - a.phi) * t),
    theta: a.theta + angleDelta(a.theta, b.theta) * t
  });
}

/** Camera position looking straight at a face. */
export function frontOf(faceId: number, distance: number): Vec3 {
  const n = FACE_NORMALS[faceId] ?? FACE_NORMALS[4];
  // Top/bottom faces: nudge off the pole so the camera "up" stays stable.
  if (n[1] !== 0) {
    return fromSpherical({ radius: distance, phi: clampPhi(n[1] > 0 ? 0 : Math.PI), theta: 0 });
  }
  return [n[0] * distance, n[1] * distance, n[2] * distance];
}

/**
 * Three-quarter "overview" of a face: the face stays readable while two
 * neighbouring faces come into view, so the cube reads as a cube.
 */
export function overviewOf(faceId: number, distance: number): Vec3 {
  const base = toSpherical(frontOf(faceId, distance));
  const onPole = base.phi < 0.2 || base.phi > Math.PI - 0.2;
  return fromSpherical({
    radius: distance * 1.4,
    phi: onPole ? (base.phi < 0.2 ? 0.62 : Math.PI - 0.62) : Math.PI / 2 - 0.42,
    theta: base.theta + (onPole ? 0.7 : -0.62)
  });
}

/** Orbit a camera position by azimuth / polar steps (radians). */
export function orbit(pos: Vec3, dTheta: number, dPhi: number): Vec3 {
  const s = toSpherical(pos);
  return fromSpherical({ radius: s.radius, phi: clampPhi(s.phi + dPhi), theta: s.theta + dTheta });
}

/** Smooth, exponential-feeling ease-out. */
export function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/** Side of the cube in world units. */
export const CUBE_SIZE = 1.6;

export interface FaceFrame { normal: Vec3; right: Vec3; up: Vec3 }

/** Which way is right and up on screen when looking straight at a face. */
export function faceFrame(faceId: number): FaceFrame {
  const normal = FACE_NORMALS[faceId] ?? FACE_NORMALS[4];
  // The top and bottom faces are looked at from just off the pole, which puts -Z / +Z upward.
  if (normal[1] !== 0) return { normal, right: [1, 0, 0], up: [0, 0, -normal[1]] };
  return { normal, right: [normal[2], 0, -normal[0]], up: [0, 1, 0] };
}

/** The face most squarely pointed at the camera, and how squarely (1 = straight on). */
export function facingFace(camera: Vec3): { face: number; dot: number } {
  const len = Math.hypot(...camera) || 1;
  let best = { face: 4, dot: -Infinity };
  FACE_NORMALS.forEach((n, face) => {
    const dot = facing(n, camera, len);
    if (dot > best.dot) best = { face, dot };
  });
  return best;
}

/** Cosine of the angle between a face's normal and the camera direction. */
export function faceDot(faceId: number, camera: Vec3): number {
  return facing(FACE_NORMALS[faceId] ?? FACE_NORMALS[4], camera, Math.hypot(...camera) || 1);
}

function facing(n: Vec3, camera: Vec3, len: number): number {
  return (n[0] * camera[0] + n[1] * camera[1] + n[2] * camera[2]) / len;
}

/** How far the back of the cube slides left and up, per unit of depth, when a face is straight on. */
const LEAN = { left: 0.4, up: 0.36 };
/** Depth that stays put, so the leaning cube remains centred in the frame. */
const LEAN_PIVOT = 0.4;
const LEAN_FADE_ANGLE = Math.PI / 4;

/**
 * Cabinet-projection lean, as a column-major 4x4 matrix for the cube.
 *
 * Seen exactly from the front a cube is only a square, and the live site must
 * stay a flat, untransformed rectangle to remain clickable (ADR 0001). Sliding
 * the depth of the cube sideways keeps that front face square on screen while
 * the top and left faces come into view, so the cube always reads as a cube.
 * The lean fades out as the camera orbits away from the face.
 */
export function leanMatrix(camera: Vec3): number[] {
  const { face, dot } = facingFace(camera);
  const angle = Math.acos(Math.min(1, dot));
  const strength = Math.max(0, 1 - angle / LEAN_FADE_ANGLE);
  const { normal: n, right, up } = faceFrame(face);
  const slide = [0, 1, 2].map((i) => strength * (LEAN.up * up[i] - LEAN.left * right[i]));
  const rest = CUBE_SIZE / 2 - LEAN_PIVOT;
  const m: number[] = [];
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) m.push((row === col ? 1 : 0) - slide[row] * n[col]);
    m.push(0);
  }
  m.push(slide[0] * rest, slide[1] * rest, slide[2] * rest, 1);
  return m;
}
