/**
 * What the stage shows: the live site on its face, or the cube being decorated.
 * While decorating, the site steps aside so the painted face is visible.
 */

import type { SceneHandles } from "../dice/scene";
import type { Reveal } from "./reveal";
import type { FaceId } from "./state";

type ViewScene = Pick<SceneHandles, "setView" | "orbitBy" | "isFaceInView">;

export class ViewController {
  private site = true;
  private listeners = new Set<() => void>();

  constructor(private readonly scene: ViewScene) {}

  /** True while the site may cover its face. */
  showingSite(): boolean { return this.site; }

  showSite(opts?: { durationMs?: number }): void {
    this.scene.setView("front", opts);
    this.setSite(true);
  }

  showCube(opts?: { animate?: boolean }): void {
    this.scene.setView("overview", opts);
    this.setSite(false);
  }

  showFace(face: FaceId, opts?: { durationMs?: number }): void {
    this.scene.setView(face, opts);
    this.setSite(false);
  }

  turn(dTheta: number, dPhi = 0): void {
    this.scene.orbitBy(dTheta, dPhi);
  }

  reveal(r: Reveal): void {
    if (!r) return;
    if (r.kind === "site") this.showSite();
    else if (r.kind === "cube") { if (this.site) this.showCube(); }
    else if (r.always || !this.scene.isFaceInView(r.face)) this.showFace(r.face);
    else this.setSite(false);
  }

  subscribe(l: () => void): void {
    this.listeners.add(l);
  }

  private setSite(site: boolean): void {
    if (site === this.site) return;
    this.site = site;
    for (const l of this.listeners) l();
  }
}
