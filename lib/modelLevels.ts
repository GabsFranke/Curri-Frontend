import type { SvgIconComponent } from "@mui/icons-material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import PsychologyIcon from "@mui/icons-material/Psychology";

/** The three levels Curri works at. The keys are what the backend and the stores use; `quality` is shown as Standard. */
export type ModelGroup = "fast" | "quality" | "best";

export interface ModelLevel {
  value: ModelGroup;
  label: string;
  Icon: SvgIconComponent;
  /** A few words, for under a control. */
  hint: string;
  /** One sentence on what the level is for. */
  description: string;
}

export const MODEL_LEVELS: readonly ModelLevel[] = [
  {
    value: "fast",
    label: "Fast",
    Icon: FlashOnIcon,
    hint: "Quickest and cheapest",
    description: "Quickest and cheapest. For short questions and small edits.",
  },
  {
    value: "quality",
    label: "Standard",
    Icon: PsychologyIcon,
    hint: "For most work",
    description: "For most work: tailoring CVs, importing a profile, designing templates.",
  },
  {
    value: "best",
    label: "Best",
    Icon: AutoAwesomeIcon,
    hint: "Slowest, most thorough",
    description: "Slowest and most thorough. For the hardest tasks.",
  },
];

/** The model id chosen for `group`, from the three ids a store or a session holds. */
export function modelIdForGroup(
  group: ModelGroup,
  ids: { fastModelId?: string; qualityModelId?: string; bestModelId?: string }
): string | undefined {
  if (group === "fast") return ids.fastModelId;
  if (group === "best") return ids.bestModelId;
  return ids.qualityModelId;
}
