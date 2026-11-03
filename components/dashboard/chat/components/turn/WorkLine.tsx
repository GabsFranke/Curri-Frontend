"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { formatCurrencyValue, formatElapsedTime } from "@/lib/formatters";
import { Spinner } from "./CurriRow";
import { monoSx } from "./parts";
import type { Turn } from "./turnModel";

/** Cents as dollars and cents; a cost under a cent reads "<$0.01". */
export function formatCost(cents: number): string {
  return cents > 0 && cents < 1 ? "<$0.01" : `$${formatCurrencyValue(cents)}`;
}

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

/** "Worked 3m 6s · 40 steps · $2.50". */
export function workedText(turn: Pick<Turn, "seconds" | "steps" | "cost">): string {
  const parts = [turn.seconds ? `Worked ${formatElapsedTime(turn.seconds)}` : "Worked"];
  if (turn.steps > 0) parts.push(`${turn.steps} ${turn.steps === 1 ? "step" : "steps"}`);
  if (turn.cost !== null) parts.push(formatCost(turn.cost));
  return parts.join(" · ");
}

/** The turn's status: what Curri does now with the time, or what the turn took. */
export default function WorkLine({ turn }: { turn: Turn }) {
  const running = turn.status === "running";
  const seconds = useRunSeconds(turn.startedAt, running);
  if (running) {
    return (
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0 }}>
        <Spinner />
        <Typography variant="caption" noWrap sx={{ fontWeight: 500, color: "text.primary", minWidth: 0 }}>
          {turn.activity}
        </Typography>
        <Typography variant="caption" sx={(theme) => ({ ...monoSx(theme), color: "text.secondary", flex: "none" })}>
          {clock(Math.max(seconds, turn.seconds ?? 0))}
        </Typography>
      </Box>
    );
  }
  return (
    <Typography variant="caption" sx={(theme) => ({ ...monoSx(theme), color: "text.secondary" })}>
      {workedText(turn)}
    </Typography>
  );
}
