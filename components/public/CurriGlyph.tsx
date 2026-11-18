/**
 * The Curri mark's drawing on a 48-unit grid: a C drawn as a chat bubble, an open ring with a tail.
 * Plain SVG with no hooks or client code, so the app's marks and the share images (next/og) draw the same shape.
 */
export function CurriGlyph({ size, color = "currentColor" }: { size: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M36.46 29.86A13 13 0 1 1 36.46 13.14" fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" />
      <path d="M15 26.5Q14 37 8 43Q18 42 23.5 33Z" fill={color} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
