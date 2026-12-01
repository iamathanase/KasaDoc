export type DockPosition = { x: number; y: number };
export function clampDock(position: DockPosition, viewport: { width: number; height: number }, dock: { width: number; height: number }): DockPosition {
  return {
    x: Math.max(12, Math.min(position.x, Math.max(12, viewport.width - dock.width - 12))),
    y: Math.max(12, Math.min(position.y, Math.max(12, viewport.height - dock.height - 12))),
  };
}