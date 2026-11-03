"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { DisplayTitle, Lede, PublicContainer, START_FREE_HREF } from "@/components/public";
import { formatCount } from "@/components/jobs/BoardStatsLine";
import { useBoardStats } from "@/components/dashboard/views/jobs-for-you/hooks/useBoardStats";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney } from "@/lib/pricing";
import type { BoardStats } from "@/types/jobs.types";
import ArrowLink from "./ArrowLink";
import HeroField from "./HeroField";
import HeroScene from "./HeroScene";
import { usePrefersReducedMotion } from "./motion";

/** The pointer tilts the scene on windows at least this wide; below it the page's scroll does (a phone has no pointer to follow). */
const TILT_MIN_WIDTH = 900;

export interface HeroSectionProps {
  /** The board's stats: the job count in the link and the field's points. Null, or without countries, has the browser ask for them; until they come the count is left out. */
  boardStats: BoardStats | null;
}

/** The home page's first band: the pitch and its two calls to action, the 2.5D scene, over the WebGL field. */
export default function HeroSection({ boardStats }: HeroSectionProps) {
  // The page's stats can be missing (the backend did not answer in time) or old: a new server
  // instance first serves the page as it was built. Without the countries the globe draws the
  // land only, so the browser then asks for the stats itself.
  const partial = !boardStats?.countries;
  const live = useBoardStats(partial);
  const stats = partial && live ? live : boardStats;
  const reduced = usePrefersReducedMotion();
  const pointer = useRef({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    pointer.current = { x, y };
    const stage = stageRef.current;
    if (!stage || reduced || window.innerWidth < TILT_MIN_WIDTH) return;
    stage.style.setProperty("--ry", `${(-8 + x * 8).toFixed(2)}deg`);
    stage.style.setProperty("--rx", `${(6 - y * 6).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    pointer.current = { x: 0, y: 0 };
    // On a phone this fires after every touch, and the scroll owns the tilt there.
    if (window.innerWidth < TILT_MIN_WIDTH) return;
    stageRef.current?.style.removeProperty("--ry");
    stageRef.current?.style.removeProperty("--rx");
  };

  useEffect(() => {
    const stage = stageRef.current;
    const scene = stage?.parentElement;
    if (!stage || !scene || reduced) return;
    let frame = 0;
    let tilted = false;
    const apply = () => {
      frame = 0;
      if (window.innerWidth >= TILT_MIN_WIDTH) {
        // Wide: the pointer owns the tilt; clear what the scroll set while the window was narrow.
        if (tilted) {
          stage.style.removeProperty("--ry");
          stage.style.removeProperty("--rx");
          tilted = false;
        }
        return;
      }
      // The scene box is scaled but not rotated, so reading it never feeds back into the tilt.
      const rect = scene.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (rect.top + rect.height / 2) / window.innerHeight));
      stage.style.setProperty("--ry", `${(-8 + (0.5 - p) * 8).toFixed(2)}deg`);
      stage.style.setProperty("--rx", `${(6 + (p - 0.5) * 6).toFixed(2)}deg`);
      tilted = true;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [reduced]);

  return (
    <Box
      component="section"
      ref={sectionRef}
      aria-labelledby="hero-title"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      sx={{ position: "relative", isolation: "isolate", overflow: "hidden" }}
    >
      <HeroField
        jobs={stats?.jobs ?? null}
        ageHistogram={stats?.ageHistogram}
        countries={stats?.countries}
        placeless={stats?.placeless}
        pointer={pointer}
        dragArea={sectionRef}
      />
      <PublicContainer>
        <Box
          sx={(theme) => ({
            display: "grid",
            gridTemplateColumns: "minmax(0, .95fr) minmax(0, 1.1fr)",
            gap: 5,
            alignItems: "center",
            pt: 8,
            pb: 12,
            [theme.breakpoints.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)", pt: 5, pb: 8, gap: 4.5 },
            // A sideways swipe turns the globe; a vertical one still scrolls the page. Only where a drag can start:
            // touch-action also binds a parent's children, so the text (which cannot start one) keeps double-tap zoom.
            "& > :not([data-globe-nodrag])": { touchAction: "pan-y pinch-zoom" },
          })}
        >
          {/* data-globe-nodrag: a press on the text selects it; it never turns the globe (see globeDrag). */}
          <Box data-globe-nodrag="" sx={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <DisplayTitle level={1} id="hero-title" eyebrow="AI resume builder + free job board">
              A resume tailored to every job you apply{" "}to.
            </DisplayTitle>
            <Lede>
              Paste a job posting. Curri picks the experience that fits, writes the CV, and shows you each step and what
              it cost.
            </Lede>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center" }}>
              <Button variant="contained" size="large" href={START_FREE_HREF} sx={{ height: 48, px: 2.5 }}>
                Start free with ${SIGNUP_CREDIT} credit
              </Button>
              <ArrowLink href="/jobs">
                {stats ? `Browse ${formatCount(stats.jobs)} open jobs` : "Browse open jobs"}
              </ArrowLink>
            </Box>
            <Typography
              variant="caption"
              component="p"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({
                m: 0,
                fontFamily: theme.tokens.font.mono,
                fontWeight: 400,
                lineHeight: 1.5,
                "& b": { color: "text.primary", fontWeight: 500 },
              })]}>
              CVs from about <b>{formatMoney(MODEL_PRICES.glm.cv)}</b> · Every feature on every account
            </Typography>
          </Box>
          <HeroScene stageRef={stageRef} />
        </Box>
      </PublicContainer>
    </Box>
  );
}
