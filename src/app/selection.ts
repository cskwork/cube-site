/**
 * Which sticker is being edited. Kept outside AppState on purpose: it is not
 * part of the cube, so it is never saved, shared or undone.
 */
export class Selection {
  private id: string | null = null;
  private listeners = new Set<() => void>();

  get(): string | null { return this.id; }

  set(id: string | null): void {
    if (id === this.id) return;
    this.id = id;
    for (const l of this.listeners) l();
  }

  subscribe(l: () => void): void {
    this.listeners.add(l);
  }
}
