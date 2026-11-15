"use client";

import { useEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import { alpha, keyframes, type Theme } from "@mui/material/styles";
import { heroSample, keysOf, toSegments, type SampleCv, type SampleJob } from "./heroData";
import { REDUCED_MOTION, animate, createLoop, ignoreStop, inBlur, usePrefersReducedMotion, watchVisibility, type Loop } from "./motion";
import { cvPaperSx } from "./paper";

type LineKey = "title" | "summary" | "b0" | "b1" | "b2" | "skills";
/** The CV lines with keywords, rewritten one by one. */
const MARKED_LINES: LineKey[] = ["summary", "b0", "b1", "b2"];
const ALL_LINES: LineKey[] = ["title", ...MARKED_LINES, "skills"];

function lineText(cv: SampleCv, line: LineKey): string {
  if (line === "title") return cv.title;
  if (line === "summary") return cv.summary;
  if (line === "skills") return cv.skills;
  return cv.bullets[Number(line.slice(1))];
}

interface SceneState {
  job: number;
  /** Lines that show the job's version instead of the base CV's. */
  tailored: LineKey[];
  /** Keywords lit in the posting, in order. */
  lit: number;
  /** Highlighted CV keywords, as `line:key`. */
  hits: string[];
  out: LineKey | null;
  entering: LineKey | null;
  swap: boolean;
  /** Bumped to replay the scan line. */
  scan: number;
}

const startState = (job: number): SceneState => ({
  job,
  tailored: [],
  lit: 0,
  hits: [],
  out: null,
  entering: null,
  swap: false,
  scan: 0,
});

/** A job's last frame: every keyword lit, the CV rewritten and fully covered. */
function finishedState(job: number, jobs: SampleJob[]): SceneState {
  const sample = jobs[job];
  return {
    ...startState(job),
    tailored: ALL_LINES,
    lit: sample.requirements.flatMap(keysOf).length,
    hits: MARKED_LINES.flatMap((line) => keysOf(lineText(sample.cv, line)).map((key) => `${line}:${key}`)),
  };
}

function coverageOf(state: SceneState, jobs: SampleJob[]): number {
  const keys = new Set(state.hits.map((hit) => hit.split(":")[1]));
  return Math.max(jobs[state.job].base, keys.size);
}

type Update = (patch: Partial<SceneState> | ((state: SceneState) => Partial<SceneState>)) => void;

interface SceneElements {
  scene: HTMLElement;
  posting: HTMLElement;
  cv: HTMLElement;
  flyers: HTMLElement;
}

/** A keyword chip flying from the posting into the CV. */
function fly(loop: Loop, els: SceneElements, from: Element, to: Element): Promise<void> {
  const box = els.scene.getBoundingClientRect();
  // The chip lives in the scene's own pixels, which a phone scales down; the rects are in viewport pixels.
  const scale = els.scene.offsetWidth ? box.width / els.scene.offsetWidth : 1;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const chip = document.createElement("span");
  chip.className = "hero-flyer";
  chip.textContent = from.textContent;
  els.flyers.appendChild(chip);
  const x0 = (a.left - box.left) / scale;
  const y0 = (a.top - box.top - 4) / scale;
  const x1 = (b.left - box.left) / scale;
  const y1 = (b.top - box.top - 2) / scale;
  const mx = (x0 + x1) / 2;
  const my = Math.min(y0, y1) - 56;
  const animation = animate(
    chip,
    [
      { transform: `translate(${x0}px, ${y0}px) scale(.9)`, opacity: 0 },
      { transform: `translate(${x0}px, ${y0 - 10}px) scale(1.04)`, opacity: 1, offset: 0.14 },
      { transform: `translate(${mx}px, ${my}px) scale(1.08)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x1}px, ${y1}px) scale(.92)`, opacity: 0.15 },
    ],
    { duration: 950, easing: "cubic-bezier(.45, .05, .25, 1)" }
  );
  if (!animation) {
    chip.remove();
    return Promise.resolve();
  }
  loop.track(animation);
  return animation.finished.then(
    () => chip.remove(),
    () => chip.remove()
  );
}

/** One job, from its posting to the CV fully covered; `crossfade` fades out the job before it first. */
async function heroCycle(loop: Loop, update: Update, els: SceneElements, jobs: SampleJob[], job: number, crossfade: boolean) {
  const w = (ms: number) => loop.wait(ms);
  const rewrite = async (line: LineKey) => {
    update({ out: line });
    await w(180);
    update((state) => ({ out: null, entering: line, tailored: [...state.tailored, line] }));
    await w(460);
    update({ entering: null });
  };

  if (crossfade) {
    update({ swap: true });
    // Real time, not the loop's: the fade always finishes, even when the scene leaves the view mid-swap.
    await new Promise((resolve) => setTimeout(resolve, 260));
  }
  update(startState(job));
  await w(800);
  update((state) => ({ scan: state.scan + 1 }));
  const keywords = jobs[job].requirements.flatMap(keysOf).length;
  for (let lit = 1; lit <= keywords; lit += 1) {
    await w(190);
    update({ lit });
  }
  await w(1400);
  await rewrite("title");
  for (const line of MARKED_LINES) {
    await rewrite(line);
    const marks = Array.from(els.cv.querySelectorAll<HTMLElement>(`[data-line="${line}"] [data-mark]`));
    await Promise.all(
      marks.map(async (mark, index) => {
        await w(index * 170);
        const key = mark.dataset.mark ?? "";
        const source = els.posting.querySelector(`[data-kw="${key}"]`);
        if (source) await fly(loop, els, source, mark);
        await w(0);
        update((state) => ({ hits: [...state.hits, `${line}:${key}`] }));
      })
    );
  }
  await rewrite("skills");
  await w(3400);
}

async function runHero(loop: Loop, update: Update, els: SceneElements, jobsOf: () => SampleJob[]) {
  await loop.wait(1500);
  // The first job is on screen from the first paint, so the first cycle does not fade into it.
  for (let job = 0, cycle = 0; ; job = (job + 1) % jobsOf().length, cycle += 1) {
    await heroCycle(loop, update, els, jobsOf(), job, cycle > 0);
  }
}

const scanSweep = keyframes`
  0% { top: -70px; opacity: 0; }
  15% { opacity: 1; }
  85% { opacity: 1; }
  100% { top: 100%; opacity: 0; }
`;

/** The scene's design width in px: its column at the container's widest. Narrower windows scale it down to fit. */
const SCENE_WIDTH = 600;
/** The scene's design height in px. */
const SCENE_HEIGHT = 500;

/** The scene's column: at most the design width, with its height set before any script runs. */
const wrapperSx = (theme: Theme) => ({
  minWidth: 0,
  [theme.breakpoints.down("md")]: {
    width: "100%",
    maxWidth: SCENE_WIDTH,
    mx: "auto",
    aspectRatio: `${SCENE_WIDTH} / ${SCENE_HEIGHT}`,
    // Otherwise the unscaled scene inside sets the least height, and the scaled one leaves a gap under it.
    minHeight: 0,
  },
});

/**
 * The scene box and everything in it, in the design's composition at every
 * width. Below `md` the box keeps the design size and `--fit` scales it to
 * its column; it stays hidden until `--fit` is measured, so the unscaled
 * scene never shows.
 */
const sceneSx = (theme: Theme) => {
  const { paper, radius, shadow, font, motion } = theme.tokens;
  const rem = theme.typography.pxToRem;
  return {
    position: "relative",
    height: SCENE_HEIGHT,
    perspective: "1600px",
    minWidth: 0,
    [theme.breakpoints.down("md")]: {
      width: SCENE_WIDTH,
      transform: "scale(var(--fit))",
      transformOrigin: "0 0",
      visibility: "hidden",
      "&[data-fitted]": { visibility: "visible" },
    },
    [REDUCED_MOTION]: { "& *": { transition: "none !important", animation: "none !important" } },
    "& .stage": {
      position: "absolute",
      inset: 0,
      transformStyle: "preserve-3d",
      transform: "rotateX(var(--rx, 6deg)) rotateY(var(--ry, -8deg))",
      transition: "transform 700ms cubic-bezier(.2, .7, .2, 1), opacity 250ms",
      "&.swap": { opacity: 0.35 },
    },
    "& .posting": {
      position: "absolute",
      left: 0,
      top: 56,
      width: "min(300px, 50%)",
      transform: "translateZ(-70px) rotateY(18deg)",
      bgcolor: "background.paper",
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: `${radius.lg}px`,
      p: "18px",
      boxShadow: shadow.lg,
      overflow: "hidden",
    },
    "& .p-head": { display: "flex", gap: "10px", alignItems: "center" },
    "& .tile": {
      flex: "none",
      width: 34,
      height: 34,
      borderRadius: `${radius.sm}px`,
      bgcolor: "background.alternate",
      border: `1px solid ${theme.palette.divider}`,
      display: "grid",
      placeItems: "center",
      fontFamily: font.display,
      fontWeight: 650,
      fontSize: rem(15),
      lineHeight: 1,
    },
    "& .p-co": { fontWeight: 600, fontSize: rem(14), lineHeight: 1.4 },
    "& .p-meta": { fontSize: rem(12), lineHeight: 1.4, color: "text.secondary" },
    "& .p-title": {
      fontFamily: font.display,
      fontWeight: 620,
      fontSize: rem(19),
      lineHeight: 1.2,
      letterSpacing: "-0.02em",
      m: "14px 0 12px",
    },
    "& .p-label": {
      fontFamily: font.mono,
      fontWeight: 500,
      fontSize: rem(10.5),
      lineHeight: 1,
      letterSpacing: "0.12em",
      textTransform: "uppercase",
      color: "text.secondary",
      mb: 1,
    },
    "& .p-reqs": { m: 0, p: 0, listStyle: "none", display: "grid", gap: "7px", fontSize: rem(13), lineHeight: 1.4 },
    "& .p-reqs li": {
      pl: "14px",
      position: "relative",
      "&::before": {
        content: '""',
        position: "absolute",
        left: 0,
        top: "0.55em",
        width: 5,
        height: 5,
        borderRadius: "50%",
        bgcolor: alpha(theme.palette.text.secondary, 0.4),
      },
    },
    "& .kw": {
      borderRadius: `${radius.sm}px`,
      px: "2px",
      mx: "-2px",
      transition: `background-color ${motion.slow}ms, color ${motion.slow}ms, box-shadow ${motion.slow}ms`,
    },
    "& .kw.lit": { bgcolor: "primary.soft", color: "primary.text", boxShadow: `0 0 0 1px ${theme.palette.primary.line}` },
    "& .scanline": {
      position: "absolute",
      left: 0,
      right: 0,
      top: -70,
      height: 70,
      background: `linear-gradient(to bottom, transparent, ${theme.palette.primary.soft}, transparent)`,
      pointerEvents: "none",
      opacity: 0,
    },
    "& .scanline.scanning": { animation: `${scanSweep} 1.3s ease-in-out` },
    "& .cvp": {
      ...cvPaperSx(theme),
      position: "absolute",
      right: 0,
      top: 0,
      width: "min(350px, 62%)",
      transform: "translateZ(30px) rotateY(-6deg)",
      "& .m": {
        backgroundImage: `linear-gradient(${paper.mark}, ${paper.mark})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: "0% 100%",
        transition: "background-size 450ms ease-out",
        borderRadius: "2px",
        px: "1px",
      },
      "& .m.hit": { backgroundSize: "100% 100%" },
      "& .out": { opacity: 0, filter: "blur(3px)", transition: "opacity 180ms, filter 180ms" },
      "& .in": { animation: `${inBlur} 500ms ease-out` },
      "& .cov": {
        position: "absolute",
        top: 14,
        right: 14,
        fontFamily: font.mono,
        fontWeight: 500,
        fontSize: rem(11),
        lineHeight: 1,
        p: "5px 8px",
        borderRadius: `${radius.sm}px`,
        bgcolor: alpha(paper.line, 0.6),
        color: paper.muted,
        transition: `background-color ${motion.slow}ms, color ${motion.slow}ms`,
        "& b": { color: paper.ink, fontWeight: 500 },
        "&.full": { bgcolor: paper.okBg, color: paper.okInk, "& b": { color: paper.okInk } },
      },
    },
    "& .flyers": {
      position: "absolute",
      inset: 0,
      pointerEvents: "none",
      zIndex: 5,
      "& .hero-flyer": {
        position: "absolute",
        left: 0,
        top: 0,
        fontFamily: font.mono,
        fontWeight: 500,
        fontSize: rem(12),
        lineHeight: 1,
        p: "5px 8px",
        borderRadius: `${radius.sm}px`,
        bgcolor: "primary.main",
        color: "primary.contrastText",
        boxShadow: shadow.md,
        whiteSpace: "nowrap",
        willChange: "transform",
      },
    },
  } as const;
};

const srOnlySx = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  m: 0,
} as const;

export interface HeroSceneProps {
  /** The tilted stage, for the hero's tilt (`--rx`, `--ry`). */
  stageRef?: Ref<HTMLDivElement>;
}

/**
 * The hero's 2.5D scene: a job posting and Maya Patel's CV on CSS 3D
 * planes, scaled down to fit on phones. Keywords light up in the posting
 * and fly into the CV as each line is rewritten, the coverage counter
 * climbs to full, then the next of three sample jobs. The base CV shows from the first paint; the loop runs
 * only while the scene is in view and the tab is shown. Reduced motion
 * shows the first job's finished state, still.
 */
export default function HeroScene({ stageRef }: HeroSceneProps) {
  const t = useTranslations("marketing");
  const { baseCv, jobs } = heroSample(t);
  // The effect below reads the sample through this, so a new translator never restarts the loop.
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;
  const reduced = usePrefersReducedMotion();
  const [state, setState] = useState<SceneState>(() => startState(0));
  const [fit, setFit] = useState<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const postingRef = useRef<HTMLElement>(null);
  const cvRef = useRef<HTMLElement>(null);
  const flyersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) {
      setState(finishedState(0, jobsRef.current));
      return;
    }
    const scene = sceneRef.current;
    const posting = postingRef.current;
    const cv = cvRef.current;
    const flyers = flyersRef.current;
    if (!scene || !posting || !cv || !flyers) return;
    let visible = false;
    const unwatch = watchVisibility(scene, 0.1, (next) => {
      visible = next;
    });
    const loop = createLoop(() => visible);
    const update: Update = (patch) =>
      setState((current) => ({ ...current, ...(typeof patch === "function" ? patch(current) : patch) }));
    runHero(loop, update, { scene, posting, cv, flyers }, () => jobsRef.current).catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
      flyers.replaceChildren();
    };
  }, [reduced]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const measure = () => {
      if (wrapper.clientWidth > 0) setFit(Math.min(1, wrapper.clientWidth / SCENE_WIDTH));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const sample = jobs[state.job];
  const coverage = coverageOf(state, jobs);
  let keywordIndex = 0;

  const renderLine = (line: LineKey, Tag: "div" | "p" | "li", className?: string) => {
    const classes = [className, state.out === line && "out", state.entering === line && "in"].filter(Boolean);
    const text = lineText(state.tailored.includes(line) ? sample.cv : baseCv, line);
    return (
      <Tag data-line={line} className={classes.join(" ") || undefined}>
        {toSegments(text).map((segment, index) =>
          segment.key ? (
            <span
              key={index}
              data-mark={segment.key}
              className={state.hits.includes(`${line}:${segment.key}`) ? "m hit" : "m"}
            >
              {segment.text}
            </span>
          ) : (
            <span key={index}>{segment.text}</span>
          )
        )}
      </Tag>
    );
  };

  return (
    <Box ref={wrapperRef} sx={wrapperSx}>
      <Box
        ref={sceneRef}
        aria-hidden
        data-fitted={fit === null ? undefined : ""}
        style={fit === null ? undefined : ({ "--fit": fit } as CSSProperties)}
        sx={sceneSx}
      >
        <div ref={stageRef} className={state.swap ? "stage swap" : "stage"}>
          <article ref={postingRef} className="posting">
            <div key={state.scan} className={state.scan > 0 ? "scanline scanning" : "scanline"} />
            <div className="p-head">
              <span className="tile">{sample.tile}</span>
              <div>
                <div className="p-co">{sample.company}</div>
                <div className="p-meta">{sample.meta}</div>
              </div>
            </div>
            <div className="p-title">{sample.title}</div>
            <div className="p-label">{t("landing.scene.needLabel")}</div>
            <ul className="p-reqs">
              {sample.requirements.map((requirement) => (
                <li key={requirement}>
                  {toSegments(requirement).map((segment, index) => {
                    if (!segment.key) return <span key={index}>{segment.text}</span>;
                    const lit = keywordIndex < state.lit;
                    keywordIndex += 1;
                    return (
                      <span key={index} data-kw={segment.key} className={lit ? "kw lit" : "kw"}>
                        {segment.text}
                      </span>
                    );
                  })}
                </li>
              ))}
            </ul>
          </article>
          <article ref={cvRef} className="cvp" data-testid="hero-cv">
            <span className={coverage === sample.total ? "cov full" : "cov"}>
              {t.rich("landing.scene.coverage", { covered: coverage, total: sample.total, b: (chunks) => <b>{chunks}</b> })}
            </span>
            <header>
              <div className="cv-name">Maya Patel</div>
              {renderLine("title", "div", "cv-title")}
              <div className="cv-contact">Brooklyn, NY · mayapatel.dev</div>
            </header>
            {/* Section titles are not headings: the whole scene is hidden from assistive tech. */}
            <div className="cv-h">{t("landing.scene.summaryHeading")}</div>
            {renderLine("summary", "p")}
            <div className="cv-h">{t("landing.scene.experienceHeading")}</div>
            <div className="cv-role">
              <div>
                <b>Digital Studio Co</b>
              </div>
              <span>{t("landing.scene.period")}</span>
            </div>
            <ul>
              {renderLine("b0", "li")}
              {renderLine("b1", "li")}
              {renderLine("b2", "li")}
            </ul>
            <div className="cv-h">{t("landing.scene.skillsHeading")}</div>
            {renderLine("skills", "p")}
          </article>
        </div>
        <div ref={flyersRef} className="flyers" />
      </Box>
      <Box component="p" sx={srOnlySx}>
        {t("landing.scene.description", { name: "Maya Patel" })}
      </Box>
    </Box>
  );
}
