"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { alpha, keyframes, type Theme } from "@mui/material/styles";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import PauseIcon from "@mui/icons-material/Pause";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlined";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ReplayIcon from "@mui/icons-material/Replay";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import WorkOutlineIcon from "@mui/icons-material/WorkOutlined";
import { LogoMark, PublicSection, SectionHead } from "@/components/public";
import { formatMoney } from "@/lib/pricing";
import { SAMPLE_JOBS, toSegments, type SampleJob } from "./heroData";
import { REDUCED_MOTION, createLoop, ignoreStop, inBlur, usePrefersReducedMotion, watchVisibility } from "./motion";
import { CV_TEMPLATES, cvPaperSx, cvTemplateSx, type CvTemplate } from "./paper";
import {
  CV_PARTS,
  FIRST_FRAME,
  PLAN_STEPS,
  SAMPLE_CV,
  SAMPLE_MODEL,
  STEP_COSTS,
  balanceAfter,
  finalFrame,
  messagesFor,
  sampleSummary,
  sessionFor,
  stepMeta,
  type SampleFrame,
} from "./sampleSession";

const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  m: "-1px",
  p: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/** A skeleton line breathing while Curri has not written its section yet. */
const shimmer = keyframes`
  50% { opacity: 0.45; }
`;

/** The running plan step's ring. */
const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const templateLabel = (template: CvTemplate) => template.charAt(0).toUpperCase() + template.slice(1);

/** The share of the sample in view that starts it, as in the prototype. It pauses only once none of it is. */
const START_SHARE = 0.35;

/** How long the chat's balance takes to count down to a new value, in ms. */
const BALANCE_TWEEN_MS = 550;

/**
 * The balance the chat shows: it counts down to each new value over
 * BALANCE_TWEEN_MS, and jumps when it goes up (the session starting over)
 * or under reduced motion.
 */
function useBalance(target: number, reduced: boolean): number {
  const [tween, setTween] = useState({ from: target, to: target, value: target });
  if (tween.to !== target) {
    const from = reduced || target > tween.value ? target : tween.value;
    setTween({ from, to: target, value: from });
  }
  const { from, to } = tween;
  useEffect(() => {
    if (from === to) return;
    const begin = performance.now();
    let frame = requestAnimationFrame(function tick() {
      const t = Math.min(1, (performance.now() - begin) / BALANCE_TWEEN_MS);
      const value = t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 3);
      setTween((current) => (current.to === to ? { ...current, value } : current));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [from, to]);
  return tween.value;
}

/*
 * Nothing outside the sample moves while it plays, so it adds no layout
 * shift: the frame has fixed heights, every CV section is laid out from the
 * start (a skeleton draws over it until it is written), and chat messages
 * arrive inside the chat's own scrolling column.
 */
const appSx = (theme: Theme) => {
  const { radius, shadow, font, paper, motion } = theme.tokens;
  const rem = theme.typography.pxToRem;
  const line = `1px solid ${theme.palette.divider}`;
  const stacked = theme.breakpoints.down("md");
  const templates = cvTemplateSx(theme);
  return {
    border: line,
    borderRadius: `${radius.xl}px`,
    bgcolor: "background.paper",
    boxShadow: shadow.lg,
    overflow: "hidden",
    [REDUCED_MOTION]: { "& *, & *::after": { animation: "none !important", transition: "none !important" } },
    "&[data-paused] *, &[data-paused] *::after": { animationPlayState: "paused !important" },
    "& .top": {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 1.5,
      minHeight: 50,
      px: 1.75,
      py: 0.75,
      borderBottom: line,
      typography: "body2",
      color: "text.secondary",
      "& b": { color: "text.primary", fontWeight: 500 },
    },
    "& .tpl": {
      display: "flex",
      gap: "2px",
      ml: "auto",
      p: "3px",
      border: line,
      borderRadius: `${radius.md}px`,
      bgcolor: "background.default",
      [stacked]: { ml: 0 },
      "& button": {
        minHeight: 30,
        px: 1.25,
        borderRadius: `${radius.sm}px`,
        typography: "body2",
        fontSize: rem(13),
        fontWeight: 500,
        color: "text.secondary",
        transition: `background-color ${motion.fast}ms, color ${motion.fast}ms`,
      },
      "& button[aria-pressed='true']": {
        bgcolor: "background.alternate",
        color: "text.primary",
        boxShadow: `0 0 0 1px ${theme.palette.divider}`,
      },
      "& button.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
    },
    "& .body": {
      display: "grid",
      gridTemplateColumns: "52px minmax(0, 1.35fr) minmax(300px, 1fr)",
      gridTemplateRows: "minmax(0, 1fr)",
      height: 640,
      [stacked]: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: "none", height: "auto" },
    },
    "& .rail": {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 2.25,
      pt: 2,
      borderRight: line,
      color: "text.secondary",
      "& .on": { color: "primary.main" },
      [stacked]: { display: "none" },
    },
    "& .canvas": {
      minWidth: 0,
      minHeight: 0,
      overflow: "auto",
      p: 3.25,
      bgcolor: "background.default",
      [stacked]: { height: 560, p: 2 },
    },
    "& .cv": {
      ...cvPaperSx(theme, "full"),
      maxWidth: 560,
      mx: "auto",
      "& section, & .cv-title": { position: "relative" },
      // A section Curri has not written yet: laid out but hidden, with a skeleton over it.
      "& .pending": { visibility: "hidden" },
      "& .pending::after": {
        content: '""',
        visibility: "visible",
        position: "absolute",
        inset: "6px 0 2px",
        background: `repeating-linear-gradient(to bottom, ${alpha(paper.ink, 0.1)} 0 9px, transparent 9px 17px)`,
        borderRadius: `${radius.sm / 2}px`,
        animation: `${shimmer} 1.4s ease-in-out infinite`,
      },
      "& .in": { animation: `${inBlur} 450ms ${motion.easing}` },
      "& .m": {
        backgroundImage: `linear-gradient(${paper.mark}, ${paper.mark})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: "0% 100%",
        transition: "background-size 450ms ease-out",
        borderRadius: "2px",
        px: "1px",
      },
      "& .m.hit": { backgroundSize: "100% 100%" },
      "& [contenteditable='true']": {
        borderRadius: `${radius.sm / 2}px`,
        outline: "1px dashed transparent",
        outlineOffset: "2px",
        transition: `outline-color ${motion.base}ms`,
        cursor: "text",
      },
      "& [contenteditable='true']:hover": { outlineColor: paper.rule },
      "& [contenteditable='true']:focus": { outline: `2px solid ${theme.palette.primary.main}`, bgcolor: paper.tipBg },
      ...Object.fromEntries(CV_TEMPLATES.map((template) => [`&[data-template="${template}"]`, templates[template]])),
    },
    "& .chat": {
      display: "flex",
      flexDirection: "column",
      minWidth: 0,
      minHeight: 0,
      borderLeft: line,
      [stacked]: { order: -1, height: 400, borderLeft: 0, borderBottom: line },
    },
    "& .chat-top": {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      px: 1.75,
      py: 1.25,
      borderBottom: line,
      typography: "body2",
      fontWeight: 500,
    },
    "& .bal": {
      px: 1,
      py: 0.5,
      border: line,
      borderRadius: `${radius.sm}px`,
      bgcolor: "background.alternate",
      typography: "caption",
      fontFamily: font.mono,
      fontWeight: 500,
    },
    "& .msgs": {
      flex: 1,
      minHeight: 0,
      overflowY: "auto",
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      px: 1.75,
      py: 2,
    },
    "& .msg": { typography: "body2", lineHeight: 1.5, m: 0 },
    "&[data-playing] .msg": { animation: `${inBlur} 350ms ${motion.easing}` },
    "& .msg.user": {
      alignSelf: "flex-end",
      maxWidth: "86%",
      px: 1.5,
      py: 1,
      bgcolor: "background.alternate",
      border: line,
      borderRadius: `${radius.lg}px ${radius.lg}px ${radius.sm / 2}px ${radius.lg}px`,
    },
    "& .msg.curri": {
      display: "flex",
      gap: 1.25,
      alignItems: "flex-start",
      "& > :last-child": { flex: 1, minWidth: 0 },
      "& > p": { m: 0 },
    },
    "& .plan": {
      px: 1.5,
      py: 1.25,
      border: line,
      borderRadius: `${radius.lg}px`,
      bgcolor: "background.default",
      fontSize: rem(13.3),
    },
    "& .plan-h": {
      display: "flex",
      justifyContent: "space-between",
      fontSize: rem(12.8),
      fontWeight: 600,
      "& span:last-of-type": { fontFamily: font.mono, fontWeight: 400, color: "text.secondary" },
    },
    "& .plan ol": { listStyle: "none", m: "8px 0 0", p: 0, display: "grid", gap: 1 },
    "& .plan li": { display: "grid", gridTemplateColumns: "16px minmax(0, 1fr) auto auto", gap: 1, alignItems: "center" },
    "& .plan li[data-st='wait'] .lbl": { color: "text.secondary" },
    "& .st": { display: "grid", placeItems: "center", width: 16, height: 16 },
    "& .st .ring": { width: 14, height: 14, boxSizing: "border-box", borderRadius: "50%", border: `1.5px solid ${theme.palette.divider}` },
    "& li[data-st='run'] .ring": {
      borderColor: theme.palette.primary.main,
      borderTopColor: "transparent",
      animation: `${spin} 800ms linear infinite`,
    },
    "& .st .done": { fontSize: rem(17), color: "success.main" },
    "& .meta, & .cost": { fontFamily: font.mono, fontSize: rem(11.5), whiteSpace: "nowrap" },
    "& .meta": { color: "text.secondary" },
    "& .cost": { minWidth: "3.2em", textAlign: "right", color: "primary.text" },
    "& .plan-note": { mt: 1, typography: "caption", color: "text.secondary" },
    "& .input": {
      display: "flex",
      alignItems: "center",
      gap: 1,
      m: "12px 14px 14px",
      py: 0.75,
      pl: 1.5,
      pr: 0.75,
      border: line,
      borderRadius: `${radius.md}px`,
      typography: "body2",
      color: "text.secondary",
      "& .placeholder": { flex: 1 },
      "& .send": {
        display: "grid",
        placeItems: "center",
        width: 30,
        height: 30,
        borderRadius: `${radius.sm}px`,
        bgcolor: "background.alternate",
      },
    },
  } as const;
};

/** The job chips above the sample: a single choice, pressed when picked. */
const chipSx = (theme: Theme) => ({
  minHeight: 40,
  px: 1.75,
  py: 1,
  justifyContent: "flex-start",
  textAlign: "left",
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: `${theme.tokens.radius.pill}px`,
  bgcolor: "background.paper",
  color: "text.primary",
  typography: "body2",
  fontWeight: 500,
  transition: `background-color ${theme.tokens.motion.fast}ms, border-color ${theme.tokens.motion.fast}ms`,
  "& span": { color: "text.secondary", fontWeight: 400 },
  "&:hover": { borderColor: "text.secondary" },
  "&[aria-pressed='true']": { bgcolor: "primary.soft", borderColor: theme.palette.primary.line },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

interface SampleAppProps {
  job: SampleJob;
  frame: SampleFrame;
  template: CvTemplate;
  onTemplate: (template: CvTemplate) => void;
  /** Changes when the CV starts over (a replay or another job), so edits made to it are dropped. */
  cvKey: string;
  playing: boolean;
  paused: boolean;
  reduced: boolean;
  ref: Ref<HTMLDivElement>;
}

/**
 * One frame of the session drawn as the app: a rail, the CV Curri writes,
 * and the chat with its plan. The CV is real text; once the session ends,
 * its lines can be edited. The chat is a picture, hidden from screen readers.
 */
function SampleApp({ job, frame, template, onTemplate, cvKey, playing, paused, reduced, ref }: SampleAppProps) {
  const msgsRef = useRef<HTMLDivElement>(null);
  const balance = useBalance(balanceAfter(frame.steps), reduced);
  const { request, reply, note } = messagesFor(job);
  const meta = stepMeta(job, templateLabel(template));
  const done = frame.steps.filter((state) => state === "done").length;

  // The newest message stays in view when the chat is too short for all of them (phones).
  useEffect(() => {
    const msgs = msgsRef.current;
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }, [frame.messages, frame.words, job]);

  /** A CV part: a skeleton until Curri writes it, then fading in while the session plays. */
  const part = (name: (typeof CV_PARTS)[number]) =>
    CV_PARTS.indexOf(name) < frame.written ? (playing ? "in" : undefined) : "pending";

  /** Lines of the CV, editable once the session ends. */
  const editable = playing
    ? { suppressContentEditableWarning: true }
    : { suppressContentEditableWarning: true, contentEditable: true, spellCheck: false };

  // Keyword marks sweep in in page order: the summary's, then the bullets'.
  let markIndex = 0;
  const withMarks = (source: string) =>
    toSegments(source).map((segment, index) => {
      if (!segment.key) return segment.text;
      const hit = markIndex < frame.marked;
      markIndex += 1;
      return (
        <span key={index} className={hit ? "m hit" : "m"}>
          {segment.text}
        </span>
      );
    });

  /** Curri's part of the chat while it types: the words written so far. */
  const typed = (text: string, position: number) =>
    frame.messages === position && frame.words !== null ? text.split(" ").slice(0, frame.words).join(" ") : text;

  return (
    <Box ref={ref} data-testid="sample-app" data-playing={playing || undefined} data-paused={paused || undefined} sx={appSx}>
      <div className="top">
        <LogoMark size="sm" />
        <span>
          My CVs / <b>{job.company}</b>
        </span>
        <div className="tpl" role="group" aria-label="Template">
          {CV_TEMPLATES.map((option) => (
            <ButtonBase key={option} aria-pressed={option === template} onClick={() => onTemplate(option)}>
              {templateLabel(option)}
            </ButtonBase>
          ))}
        </div>
      </div>
      <div className="body">
        <div className="rail" aria-hidden>
          <PersonOutlineIcon fontSize="small" />
          <DescriptionOutlinedIcon fontSize="small" className="on" />
          <WorkOutlineIcon fontSize="small" />
          <SendOutlinedIcon fontSize="small" />
        </div>

        <div className="canvas">
          <article key={cvKey} className="cv" data-template={template} aria-label="Sample CV">
            <header>
              <div className="cv-name">{SAMPLE_CV.name}</div>
              <div className={`cv-title ${part("title") ?? ""}`} {...editable}>
                {job.cv.title}
              </div>
              <div className="cv-contact">{SAMPLE_CV.contact}</div>
            </header>
            <section className={part("summary")}>
              <div className="cv-h">Summary</div>
              <p {...editable}>{withMarks(job.cv.summary)}</p>
            </section>
            <section className={part("experience")}>
              <div className="cv-h">Experience</div>
              <div className="cv-role">
                <div>
                  <b>{SAMPLE_CV.role.title}</b>, {SAMPLE_CV.role.company}
                </div>
                <span>{SAMPLE_CV.role.dates}</span>
              </div>
              <ul>
                {job.cv.bullets.map((bullet) => (
                  <li key={bullet} {...editable}>
                    {withMarks(bullet)}
                  </li>
                ))}
              </ul>
              <div className="cv-role">
                <div>
                  <b>{SAMPLE_CV.internship.title}</b>, {SAMPLE_CV.internship.company}
                </div>
                <span>{SAMPLE_CV.internship.dates}</span>
              </div>
              <ul>
                <li {...editable}>{SAMPLE_CV.internship.bullet}</li>
              </ul>
            </section>
            <section className={part("skills")}>
              <div className="cv-h">Skills</div>
              <p {...editable}>{job.cv.skills}</p>
            </section>
            <section className={part("education")}>
              <div className="cv-h">Education</div>
              {SAMPLE_CV.education.map((entry) => (
                <div key={entry.degree} className="cv-role">
                  <div>
                    <b>{entry.degree}</b>, {entry.school}
                  </div>
                  <span>{entry.dates}</span>
                </div>
              ))}
            </section>
          </article>
        </div>

        <aside className="chat" aria-hidden>
          <div className="chat-top">
            <span>Chat</span>
            <span className="bal">{formatMoney(balance)}</span>
          </div>
          <div className="msgs" ref={msgsRef}>
            {frame.messages >= 1 && <p className="msg user">{request}</p>}
            {frame.messages >= 2 && (
              <div className="msg curri">
                <LogoMark size="sm" />
                <p>{typed(reply, 2)}</p>
              </div>
            )}
            {frame.messages >= 3 && (
              <div className="msg curri">
                <LogoMark size="sm" />
                <div className="plan">
                  <div className="plan-h">
                    <span>Plan</span>
                    <span>{done}/3</span>
                  </div>
                  <ol>
                    {PLAN_STEPS.map((label, index) => {
                      const state = frame.steps[index];
                      return (
                        <li key={label} data-st={state}>
                          <span className="st">
                            {state === "done" ? <CheckCircleIcon className="done" /> : <span className="ring" />}
                          </span>
                          <span className="lbl">{label}</span>
                          <span className="meta">{state === "done" ? meta[index] : ""}</span>
                          <span className="cost">{state === "done" ? formatMoney(STEP_COSTS[index]) : ""}</span>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="plan-note">Costs are estimates with {SAMPLE_MODEL}.</p>
                </div>
              </div>
            )}
            {frame.messages >= 4 && (
              <div className="msg curri">
                <LogoMark size="sm" />
                <p>{typed(note, 4)}</p>
              </div>
            )}
          </div>
          <div className="input">
            <span className="placeholder">Ask Curri to change anything…</span>
            <span className="send">
              <ArrowUpwardIcon fontSize="inherit" />
            </span>
          </div>
        </aside>
      </div>
    </Box>
  );
}

/**
 * The home page's sample session: a recorded run of Curri writing Maya
 * Patel's CV for one of three sample jobs (`sampleSession.ts`), played in a
 * picture of the app. The first paint is the session's end, so the page
 * reads the same without JavaScript and under reduced motion. It plays from
 * the start once 35% of the sample is in view, and pauses while none of it
 * is, the tab is hidden or the visitor pauses it. Picking a job plays that
 * job's session, and Replay plays the current one again; under reduced
 * motion both show the session's end (dropping the visitor's edits).
 * The template switch restyles the paper at any time, and once the session
 * ends every line of the CV can be edited. Screen readers get a summary in
 * words.
 */
export default function LiveSample() {
  const reduced = usePrefersReducedMotion();
  const [jobIndex, setJobIndex] = useState(0);
  const [template, setTemplate] = useState<CvTemplate>("classic");
  const [frame, setFrame] = useState<SampleFrame>(() => finalFrame(SAMPLE_JOBS[0]));
  /** 0 plays the session once when it first comes into view; each replay or job pick adds one. */
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const appRef = useRef<HTMLDivElement>(null);
  const job = SAMPLE_JOBS[jobIndex];

  useEffect(() => {
    const app = appRef.current;
    if (!app) return;
    const sample = SAMPLE_JOBS[jobIndex];
    if (reduced) {
      setFrame(finalFrame(sample));
      setPlaying(false);
      return;
    }
    // Without IntersectionObserver the sample never starts on its own, and a replay counts as in view.
    let visible = typeof IntersectionObserver === "undefined";
    let started = false;
    const loop = createLoop(() => visible && !pausedRef.current);
    const play = async () => {
      started = true;
      setFrame(FIRST_FRAME);
      setPlaying(true);
      for (const step of sessionFor(sample)) {
        await loop.wait(step.delay);
        setFrame((current) => ({ ...current, ...step.patch }));
      }
      setPlaying(false);
    };
    const unwatch = watchVisibility(app, [0, START_SHARE], (next, ratio) => {
      visible = next;
      if (ratio >= START_SHARE && !started) play().catch(ignoreStop);
    });
    if (run > 0) play().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced, run, jobIndex]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  /** Starts `index`'s session over, or shows its end under reduced motion. */
  const start = (index: number) => {
    pausedRef.current = false;
    setPaused(false);
    setJobIndex(index);
    setFrame(reduced ? finalFrame(SAMPLE_JOBS[index]) : FIRST_FRAME);
    setPlaying(!reduced);
    setRun((current) => current + 1);
  };

  return (
    <PublicSection id="sample" alt labelledBy="sample-title">
      <SectionHead
        eyebrow="Sample session"
        title="Watch Curri tailor a CV."
        titleId="sample-title"
        text="Curri scores the posting, then writes the CV from your profile. Pick one of three sample jobs. When it finishes, switch the template or click any line to edit it."
      />
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5, mb: 2 }}>
        <Box role="group" aria-label="Sample job" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {SAMPLE_JOBS.map((sample, index) => (
            <ButtonBase
              key={sample.company}
              aria-pressed={index === jobIndex}
              onClick={() => start(index)}
              sx={chipSx}
            >
              {sample.company}&nbsp;<span>· {sample.title}</span>
            </ButtonBase>
          ))}
        </Box>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />}
            onClick={playing ? togglePause : undefined}
            // Not disabled: the button keeps the focus when the session ends under it.
            aria-disabled={!playing}
            sx={{
              "&[aria-disabled='true']": { color: "action.disabled", borderColor: "action.disabledBackground", cursor: "default" },
              "&[aria-disabled='true']:hover": { bgcolor: "transparent" },
            }}
          >
            {paused ? "Play" : "Pause"}
          </Button>
          <Button variant="outlined" color="inherit" size="small" startIcon={<ReplayIcon />} onClick={() => start(jobIndex)}>
            Replay
          </Button>
        </Box>
      </Box>
      <SampleApp
        ref={appRef}
        job={job}
        frame={frame}
        template={template}
        onTemplate={setTemplate}
        cvKey={`${jobIndex}-${run}`}
        playing={playing}
        paused={paused}
        reduced={reduced}
      />
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          mt: 1.75
        }}>
        A recorded session with sample data: no AI runs here.{" "}
        <Box component="span" sx={{ color: "text.primary", fontWeight: 500, visibility: playing ? "hidden" : "visible" }}>
          Click any line of the CV to edit it.
        </Box>
      </Typography>
      <Box component="p" sx={visuallyHidden}>
        {sampleSummary(job)}
      </Box>
    </PublicSection>
  );
}
