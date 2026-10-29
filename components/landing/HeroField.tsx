"use client";

import { Component, useEffect, useState, type ComponentType, type ReactNode, type RefObject } from "react";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import type { HeroFieldCanvasProps } from "./HeroFieldCanvas";
import { fieldPointCount } from "./fieldPoints";
import { usePrefersReducedMotion } from "./motion";

/** True when the browser can create a WebGL context (never in jsdom, which has no WebGLRenderingContext). */
function supportsWebGL(): boolean {
  if (typeof window === "undefined" || typeof window.WebGLRenderingContext === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Shows the static fallback if the WebGL canvas fails after loading (a lost or refused context). */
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
  /** Open jobs on the board: one point each (a quarter on phones); the prototype's 368,000 when missing. */
  jobs: number | null;
  /** Open jobs per day of age (60 counts), where new points start. */
  ageHistogram?: number[];
  /** The pointer over the hero, for the camera's parallax. */
  pointer: RefObject<{ x: number; y: number }>;
}

/**
 * The WebGL field behind the hero, client only. The canvas module (and
 * three.js with it) is imported only after a WebGL check passes; without
 * WebGL a quiet dotted gradient shows instead.
 */
export default function HeroField({ jobs, ageHistogram, pointer }: HeroFieldProps) {
  const still = usePrefersReducedMotion();
  const [mode, setMode] = useState<"pending" | "fallback" | "webgl">("pending");
  const [FieldCanvas, setFieldCanvas] = useState<ComponentType<HeroFieldCanvasProps> | null>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!supportsWebGL()) {
      setMode("fallback");
      return;
    }
    let cancelled = false;
    setCount(fieldPointCount(jobs, window.innerWidth));
    import("./HeroFieldCanvas").then(
      (module) => {
        if (cancelled) return;
        setFieldCanvas(() => module.default);
        setMode("webgl");
      },
      () => {
        if (!cancelled) setMode("fallback");
      }
    );
    return () => {
      cancelled = true;
    };
  }, [jobs]);

  return (
    <Box
      aria-hidden
      sx={(theme) => {
        const opaque = theme.palette.common.black;
        const mask = `linear-gradient(to bottom, transparent 0%, ${opaque} 30%, ${opaque} 72%, transparent 100%)`;
        return { position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", maskImage: mask, WebkitMaskImage: mask };
      }}
    >
      {mode === "fallback" && <StaticField />}
      {mode === "webgl" && FieldCanvas && (
        <FieldBoundary fallback={<StaticField />}>
          <FieldCanvas count={count} ageHistogram={ageHistogram} pointer={pointer} still={still} />
        </FieldBoundary>
      )}
    </Box>
  );
}
