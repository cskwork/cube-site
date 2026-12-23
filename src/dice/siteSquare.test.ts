import { describe, expect, it } from "vitest";
import { Matrix4, PerspectiveCamera } from "three";
import { projectFace, squareWithin, type Point } from "./siteSquare";
import { CUBE_SIZE, frontOf, leanMatrix, orbit, type Vec3 } from "./views";

const SCREEN = 800;

function lookFrom(position: Vec3, faceId: number): Point[] {
  const camera = new PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(...position);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const cube = new Matrix4().fromArray(leanMatrix(position));
  return projectFace(faceId, CUBE_SIZE / 2, cube, camera, SCREEN, SCREEN);
}

const turned = (faceId: number, degrees: number) =>
  squareWithin(lookFrom(orbit(frontOf(faceId, 4.1), degrees * Math.PI / 180, 0), faceId));

describe("dice/siteSquare", () => {
  it("fills every face seen straight on", () => {
    const full = turned(4, 0).size;
    expect(full).toBeGreaterThan(SCREEN / 2);
    for (let face = 0; face < 6; face++) expect(turned(face, 0).size / full).toBeCloseTo(1, 1);
  });

  it("keeps a full-size site on the top and bottom faces after each quarter turn", () => {
    for (const face of [2, 3]) {
      const full = turned(face, 0).size;
      for (const degrees of [90, 180, 270, -90]) expect(turned(face, degrees).size / full).toBeCloseTo(1, 1);
    }
  });

  it("keeps a usable site inside the face at any angle in between", () => {
    for (const face of [2, 3]) {
      const full = turned(face, 0).size;
      for (let degrees = 0; degrees < 360; degrees += 15) {
        const corners = lookFrom(orbit(frontOf(face, 4.1), degrees * Math.PI / 180, 0), face);
        const { left, top, size } = squareWithin(corners);
        expect(size).toBeGreaterThan(full * 0.7);
        for (const p of [[left, top], [left + size, top], [left, top + size], [left + size, top + size]] as Point[]) {
          expect(isInside(p, corners)).toBe(true);
        }
      }
    }
  });
});

function isInside([x, y]: Point, corners: Point[]): boolean {
  const sides = corners.map(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length];
    return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
  });
  return sides.every((s) => s > -0.01) || sides.every((s) => s < 0.01);
}
