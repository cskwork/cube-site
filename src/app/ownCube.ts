/**
 * Keeps the visitor's own cube safe when a received link takes the stage.
 *
 * It goes to the shelf. When the shelf cannot be written, the saved copy of
 * the own cube is left alone: nothing else may be saved over it until it is
 * back on the stage or the shelf accepts it.
 */

import { designKey } from "../share/hash";
import type { Shelf } from "./shelf";
import type { AppState } from "./state";

export interface Displaced {
  cube: AppState;
  /** False when the shelf could not be written. */
  kept: boolean;
}

export class OwnCube {
  private unshelved: AppState | null = null;

  constructor(private readonly shelf: Shelf) {}

  /** Call when a link replaces `cube`; returns the cube to offer back, if any. */
  displace(cube: AppState | null): Displaced | null {
    const kept = !cube || this.shelve(cube);
    // An own cube still waiting matters more than an earlier received one.
    if (this.unshelved && !this.shelve(this.unshelved)) return { cube: this.unshelved, kept: false };
    this.unshelved = kept ? null : cube;
    return cube && { cube, kept };
  }

  /** Whether `current` may be saved as the visitor's cube. Tries the shelf again if it failed before. */
  maySave(current: AppState): boolean {
    if (!this.unshelved) return true;
    if (designKey(current) !== designKey(this.unshelved) && !this.shelve(this.unshelved)) return false;
    this.unshelved = null;
    return true;
  }

  private shelve(cube: AppState): boolean {
    return this.shelf.keep(cube, "", { automatic: true }).ok;
  }
}
