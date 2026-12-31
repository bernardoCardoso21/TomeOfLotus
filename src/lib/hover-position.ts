type Size = { width: number; height: number };

const gap = 8;

/** Below the text, or above it when there is no room, and always in the window. */
export function hoverPosition(
  anchor: { left: number; top: number; bottom: number },
  { width, height }: Size,
  window: Size,
): { left: number; top: number } {
  const below = anchor.bottom + gap;
  const fits = below + height + gap <= window.height;
  return {
    left: Math.max(gap, Math.min(anchor.left, window.width - width - gap)),
    top: fits ? below : Math.max(gap, anchor.top - height - gap),
  };
}
