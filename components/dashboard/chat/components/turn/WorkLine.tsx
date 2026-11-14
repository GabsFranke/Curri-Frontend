"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { formatCurrency, formatElapsedTime } from "@/lib/formatters";
import { englishChat, type ChatTranslator } from "../../chatText";
import { Spinner } from "./CurriRow";
import { monoSx } from "./parts";

/** "3:06". */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** Seconds since the turn began, ticking each second while it runs. */
function useRunSeconds(startedAt: number, active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return Number.isFinite(startedAt) ? Math.max(0, Math.round((now - startedAt) / 1000)) : 0;
}

/** What a stretch of work took: its time, its steps and its cost. */
interface WorkLineProps {
  /** Curri works on this stretch now: the line shows what it does, with the running clock. */
  running: boolean;
  activity: string;
  /** When the stretch began, in ms. */
  startedAt: number;
  seconds: number | null;
  steps: number;
  cost: number | null;
}

/** "Worked 3m 6s · 40 steps · $2.50". */
export function workedText(
  { seconds, steps, cost }: Pick<WorkLineProps, "seconds" | "steps" | "cost">,
  t: ChatTranslator = englishChat,
  locale = "en"
): string {
  const parts = [seconds ? t("workLine.workedFor", { time: formatElapsedTime(seconds, locale) }) : t("workLine.worked")];
  if (steps > 0) parts.push(t("workLine.steps", { count: steps }));
  if (cost !== null) parts.push(formatCurrency(cost, locale));
  return parts.join(" · ");
}

/** A stretch's status: what Curri does now with the time, or what the stretch took. */
export default function WorkLine({ running, activity, startedAt, seconds: took, steps, cost }: WorkLineProps) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const seconds = useRunSeconds(startedAt, running);
  if (running) {
    return (
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0 }}>
        <Spinner />
        <Typography variant="caption" noWrap sx={{ fontWeight: 500, color: "text.primary", minWidth: 0 }}>
          {activity}
        </Typography>
        <Typography variant="caption" sx={(theme) => ({ ...monoSx(theme), color: "text.secondary", flex: "none" })}>
          {clock(Math.max(seconds, took ?? 0))}
        </Typography>
      </Box>
    );
  }
  return (
    <Typography variant="caption" sx={(theme) => ({ ...monoSx(theme), color: "text.secondary" })}>
      {workedText({ seconds: took, steps, cost }, t, locale)}
    </Typography>
  );
}
