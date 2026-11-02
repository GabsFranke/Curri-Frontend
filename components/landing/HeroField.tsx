"use client";

import { Component, useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode, type RefObject } from "react";
import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import type { HeroGlobeCanvasProps } from "./HeroGlobeCanvas";
import type { GlobeCounts } from "./globe/placeJobs";
import { FIELD_WIDTH, buildFieldPointsAsync, fieldPlan, fieldSource, type FieldPoints } from "./fieldPoints";
import { REDUCED_MOTION_QUERY, usePrefersReducedMotion } from "./motion";

/**
 * The field lab, a tuning tool for development (see `./fieldLab`). The condition is replaced by
 * `next build`, so production bundles never include the lab or its import.
 */
const FieldLab = process.env.NODE_ENV === "development" ? dynamic(() => import("./fieldLab/FieldLab"), { ssr: false }) : null;

/** True when the browser can create a WebGL context (never in jsdom, which has no WebGLRenderingContext). */
function supportsWebGL(): boolean {
  if (typeof window === "undefined" || typeof window.WebGLRenderingContext === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    // Release the probe's context at once: a page may hold only a few live ones.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** Shows the static fallback if the WebGL canvas throws after loading (a refused context). */
class FieldBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function StaticField() {
  return (
    <Box
      data-testid="hero-field-fallback"
      sx={(theme) => ({
        position: "absolute",
        inset: 0,
        backgroundImage: `radial-gradient(${alpha(theme.palette.text.secondary, 0.28)} 1px, transparent 1.6px)`,
        backgroundSize: "18px 18px",
        maskImage: `radial-gradient(ellipse 70% 60% at 65% 55%, ${theme.palette.common.black}, transparent 75%)`,
      })}
    />
  );
}

export interface HeroFieldProps {
  /**
   * Open jobs on the board: one point each up to the cap, past which each point
   * stands for more; the prototype's 368,000 when missing. In development
   * `NEXT_PUBLIC_DEV_FIELD_JOBS` replaces it (see `fieldSource`).
   */
  jobs: number | null;
  /** Open jobs per day of age (60 counts), where new points start. */
  ageHistogram?: number[];
  /** Open jobs per country (uppercase alpha-2 codes) and with no place: where the globe puts each job. Without them it draws the land only. */
  countries?: Record<string, number>;
  placeless?: number;
  /** The pointer over the hero, for the camera's parallax. */
  pointer: RefObject<{ x: number; y: number }>;
  /** The element whose pointer drags turn the globe (the hero). */
  dragArea?: RefObject<HTMLElement | null>;
}

/**
 * The WebGL globe behind the hero, client only. The canvas module (and
 * three.js with it) is imported, and the points built in chunks, only after
 * a WebGL check passes and only without reduced motion. With reduced motion,
 * without WebGL or after the context is lost, a quiet dotted gradient shows
 * instead; turning reduced motion off loads (or brings back) the moving globe.
 * New stats (the browser's, when the page's were old) rebuild the points and
 * the canvas stays. In development the field lab replaces the canvas, to tune it.
 */
export default function HeroField({ jobs, ageHistogram, countries, placeless, pointer, dragArea }: HeroFieldProps) {
  const still = usePrefersReducedMotion();
  const [field, setField] = useState<{
    Canvas: ComponentType<HeroGlobeCanvasProps>;
    points: FieldPoints;
    weight: number;
    /** The stats the points were built from; the canvas gets these counts with them, so it places the jobs once. */
    from: { jobs: number | null; ageHistogram?: number[]; counts?: GlobeCounts };
  } | null>(null);
  const [failed, setFailed] = useState(false);
  // Stable, so the points are not rebuilt for the same counts.
  const counts = useMemo(() => (countries ? { countries, placeless: placeless ?? 0 } : undefined), [countries, placeless]);
  // The static field takes over, and the points (megabytes of arrays) are let go.
  const handleContextLost = useCallback(() => {
    setFailed(true);
    setField(null);
  }, []);

  useEffect(() => {
    // While hydrating, `still` is still the server's false: ask the browser too, so reduced motion never loads three.js.
    if (still || failed || window.matchMedia?.(REDUCED_MOTION_QUERY).matches) return;
    if (field && field.from.jobs === jobs && field.from.ageHistogram === ageHistogram && field.from.counts === counts) return;
    if (!field && !supportsWebGL()) {
      setFailed(true);
      return;
    }
    const build = new AbortController();
    const source = fieldSource(jobs, ageHistogram);
    const plan = fieldPlan(source.jobs, window.innerWidth);
    // The globe shows the whole sphere at every width: the points spread across the field's full width.
    Promise.all([import("./HeroGlobeCanvas"), buildFieldPointsAsync(plan.points, source.ageHistogram, build.signal, FIELD_WIDTH)]).then(
      ([module, points]) => {
        if (!build.signal.aborted) setField({ Canvas: module.default, points, weight: plan.weight, from: { jobs, ageHistogram, counts } });
      },
      () => {
        if (!build.signal.aborted) setFailed(true);
      }
    );
    // Stops the chunked build too, not only its result.
    return () => build.abort();
  }, [still, failed, field, jobs, ageHistogram, counts]);

  return (
    <Box
      aria-hidden
      sx={(theme) => {
        const opaque = theme.palette.common.black;
        const mask = `linear-gradient(to bottom, transparent 0%, ${opaque} 30%, ${opaque} 72%, transparent 100%)`;
        return {
          position: "absolute",
          inset: 0,
          zIndex: -1,
          pointerEvents: "none",
          maskImage: mask,
          WebkitMaskImage: mask,
        };
      }}
    >
      {still || failed ? (
        <StaticField />
      ) : (
        field && (
          <FieldBoundary fallback={<StaticField />}>
            {FieldLab ? (
              <FieldLab
                Globe={field.Canvas}
                globeProps={{ points: field.points, weight: field.weight, counts: field.from.counts, pointer, dragArea, onContextLost: handleContextLost }}
                ageHistogram={fieldSource(jobs, ageHistogram).ageHistogram}
              />
            ) : (
              <field.Canvas
                points={field.points}
                weight={field.weight}
                counts={field.from.counts}
                pointer={pointer}
                dragArea={dragArea}
                onContextLost={handleContextLost}
              />
            )}
          </FieldBoundary>
        )
      )}
    </Box>
  );
}
