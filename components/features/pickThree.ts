import type { PublicTemplate } from "./types";

/** Three templates for a visual, a 3D one in the middle (the chosen slot) when there is one. */
export function pickThree(templates: PublicTemplate[]): PublicTemplate[] {
  const threeD = templates.find((template) => template.styles.some((style) => style.toLowerCase() === "3d"));
  if (!threeD) return templates.slice(0, 3);
  const others = templates.filter((template) => template !== threeD).slice(0, 2);
  return [others[0], threeD, others[1]];
}
