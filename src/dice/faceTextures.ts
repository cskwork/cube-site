/** The six painted faces as Three.js textures. The painting itself is in facePainter.ts. */

import * as THREE from "three";
import type { AppState, FaceId } from "../app/state";
import { FACE_SIZE, paintFace } from "./facePainter";

export interface FaceTexture {
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  faceId: FaceId;
}

export function createFaceTextures(): FaceTexture[] {
  return ([0, 1, 2, 3, 4, 5] as const).map((faceId) => {
    const canvas = document.createElement("canvas");
    canvas.width = FACE_SIZE;
    canvas.height = FACE_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { ctx, texture, faceId };
  });
}

export function repaintFace(ft: FaceTexture, s: AppState, selectedId: string | null): void {
  paintFace(ft.ctx, s, ft.faceId, selectedId);
  ft.texture.needsUpdate = true;
}
