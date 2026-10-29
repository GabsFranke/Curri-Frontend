"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ReplayIcon from "@mui/icons-material/Replay";
import { LogoMark, PublicSection, SectionHead } from "@/components/public";
import ChatStatusBar from "@/components/dashboard/chat/components/ChatStatusBar";
import { TodoPanel } from "@/components/dashboard/chat/components/TodoPanel";
import SuggestedChanges from "@/components/dashboard/cv-workspace/SuggestedChanges";
import MatchRing from "@/components/ui/MatchRing";
import RequirementChip from "@/components/ui/RequirementChip";
import type { TodoItem } from "@/hooks/useTodoState";
import type { ContextGroup } from "@/types/context-gathering.types";
import { REDUCED_MOTION, createLoop, ignoreStop, inBlur, usePrefersReducedMotion, watchVisibility } from "./motion";
import { cvPaperSx } from "./paper";
import {
  FIRST_FRAME,
  LAST_FRAME,
  SAMPLE_CHANGES,
  SAMPLE_CONTEXT,
  SAMPLE_COST,
  SAMPLE_CV,
  SAMPLE_JOB,
  SAMPLE_MESSAGES,
  SAMPLE_REQUIREMENTS,
  SAMPLE_SESSION,
  SAMPLE_STEPS,
  SAMPLE_SUMMARY,
  type SampleFrame,
} from "./sampleSession";

/** The New CV page's line while a posting is scored. */
const SCORING_MESSAGE = "Scoring the posting against your profile...";

const noop = () => {};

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

/*
 * Nothing in the frame moves by layout while the session plays, so it adds
 * no layout shift: the frame and its columns have fixed heights, every chat
 * message is laid out from the start and shown when it is sent, the task
 * list and status bar have slots of their own, each rewritten CV line holds
 * its old and new text in one cell, and the CV slides under the suggested
 * changes with a transform.
 */

/** The suggested changes' slot over the CV (about the 40% of the canvas the workspace gives them). */
const CHANGES_HEIGHT = 28;

const appSx = (theme: Theme) => {
  const { radius, shadow, font, paper, motion } = theme.tokens;
  const line = `1px solid ${theme.palette.divider}`;
  const stacked = theme.breakpoints.down("md");
  const changesHeight = theme.spacing(CHANGES_HEIGHT);
  return {
    border: line,
    borderRadius: `${radius.xl}px`,
    bgcolor: "background.paper",
    boxShadow: shadow.lg,
    overflow: "hidden",
    [REDUCED_MOTION]: { "& *": { animation: "none !important", transition: "none !important" } },
    "&[data-paused] *": { animationPlayState: "paused !important" },
    "& .top": {
      display: "flex",
      alignItems: "center",
      gap: 1.25,
      minHeight: 48,
      px: 1.75,
      borderBottom: line,
      typography: "body2",
      color: "text.secondary",
      "& b": { color: "text.primary", fontWeight: 500 },
    },
    "& .body": {
      display: "grid",
      gridTemplateColumns: "256px minmax(0, 1fr) 340px",
      gridTemplateRows: "minmax(0, 1fr)",
      height: 600,
      [stacked]: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: "none", height: "auto" },
    },
    "& .job": {
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      p: 2,
      minWidth: 0,
      overflow: "hidden",
      borderRight: line,
      [stacked]: { order: 1, borderRight: 0, borderBottom: line },
    },
    "& .job-head": { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 1, alignItems: "start" },
    "& .job-co": { typography: "caption", color: "text.secondary", m: 0 },
    "& .job-title": { typography: "subtitle1", fontWeight: 600, lineHeight: 1.3, m: 0 },
    "& .job-meta": { typography: "caption", color: "text.secondary", m: 0 },
    "& .ring": { transition: `opacity ${motion.base}ms ${motion.easing}`, "& circle": { transition: `stroke-dasharray ${motion.base}ms ${motion.easing}` } },
    "& .ring.waiting": { opacity: 0 },
    "& .score-note": {
      display: "flex",
      alignItems: "center",
      gap: 1,
      minHeight: theme.spacing(2.5),
      typography: "caption",
      color: "text.secondary",
    },
    "& .reqs": {
      display: "flex",
      flexWrap: "wrap",
      gap: 0.75,
      transition: `opacity ${motion.slow}ms ${motion.easing}`,
      "&.waiting": { opacity: 0 },
    },
    "& .canvas": {
      position: "relative",
      p: 2.5,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      bgcolor: "background.default",
      [stacked]: { order: 3, height: 600, p: 1.5 },
    },
    "& .changes": {
      position: "absolute",
      zIndex: 1,
      top: theme.spacing(2.5),
      left: theme.spacing(2.5),
      right: theme.spacing(2.5),
      height: changesHeight,
      [stacked]: { top: theme.spacing(1.5), left: theme.spacing(1.5), right: theme.spacing(1.5) },
      "& > section": { height: "100%", maxHeight: "100%", boxSizing: "border-box" },
    },
    "& .changes[data-pressing] li:first-of-type .MuiButton-outlined": {
      bgcolor: "primary.soft",
      borderColor: "primary.main",
      color: "primary.text",
    },
    "& .cv": {
      ...cvPaperSx(theme),
      width: "100%",
      maxWidth: 520,
      mx: "auto",
      transition: `transform ${motion.slow}ms ${motion.easing}`,
    },
    "& .canvas[data-open] .cv": { transform: `translateY(calc(${changesHeight} + ${theme.spacing(1.5)}))` },
    // The old and new text share one cell, so the line keeps the height of the longer one.
    "& .cv .swap": {
      display: "inline-grid",
      width: "100%",
      verticalAlign: "top",
      "& > span": { gridArea: "1 / 1" },
    },
    "& .cv .changed": { bgcolor: paper.mark, borderRadius: `${radius.sm / 2}px` },
    "& .cv .in": { animation: `${inBlur} 500ms ease-out` },
    "& .gone": { visibility: "hidden" },
    "& .chat": {
      display: "flex",
      flexDirection: "column",
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      borderLeft: line,
      [stacked]: { order: 2, height: 540, borderLeft: 0, borderBottom: line },
    },
    "& .chat-top": { px: 1.75, py: 1.25, borderBottom: line, typography: "body2", fontWeight: 600 },
    // The task list's height when it shows (collapsed): its slot keeps it before Curri lists the steps.
    "& .todo-slot": { flex: "none", minHeight: theme.spacing(9) },
    "& .msgs": {
      flex: 1,
      minHeight: 0,
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      p: 1.75,
    },
    "& .msg": { typography: "body2", lineHeight: 1.5, m: 0 },
    "& .msg:not(.gone)": { animation: `${inBlur} 350ms ease-out` },
    "& .msg.user": {
      alignSelf: "flex-end",
      maxWidth: "86%",
      px: 1.5,
      py: 1,
      fontWeight: 500,
      bgcolor: "background.alternate",
      border: line,
      borderRadius: `${radius.lg}px ${radius.lg}px ${radius.sm / 2}px ${radius.lg}px`,
    },
    "& .msg.curri": { display: "flex", gap: 1.25, alignItems: "flex-start", "& > div": { flex: 1, minWidth: 0 } },
    "& .msg p": { m: 0 },
    "& .cost": {
      display: "block",
      mt: 0.75,
      typography: "caption",
      fontFamily: font.mono,
      color: "text.secondary",
      "& b": { color: "primary.text", fontWeight: 500 },
    },
    // The status bar fills a fixed slot, and its row keeps the slot's height whether it shows
    // a two-line status or "Context gathered", so its context chip stays put.
    "& .status-slot": {
      flex: "none",
      height: theme.spacing(8),
      overflow: "hidden",
      "& > div": { height: "100%", boxSizing: "border-box" },
      "& > div > div:first-of-type": { minHeight: "100%", boxSizing: "border-box" },
    },
    "& .input": {
      display: "flex",
      alignItems: "center",
      gap: 1,
      m: 1.5,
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

interface SampleAppProps {
  frame: SampleFrame;
  paused: boolean;
  ref: Ref<HTMLDivElement>;
}

/**
 * One frame of the session drawn as the app: the job with its match ring and
 * requirements, the CV with Curri's tracked changes, and the chat. It is a
 * picture of the app, so it is inert and hidden from screen readers.
 */
function SampleApp({ frame, paused, ref }: SampleAppProps) {
  const todos: TodoItem[] = frame.steps.map((status, index) => ({
    id: String(index + 1),
    content: SAMPLE_STEPS[index],
    status,
    owner: null,
    details: null,
  }));
  const contextGroups: ContextGroup[] =
    frame.context > 0
      ? [
          {
            category: "application",
            agent: "application_coordinator",
            expanded: false,
            items: SAMPLE_CONTEXT.slice(0, frame.context).map((item) => ({
              id: item.messageType,
              agent: "application_coordinator",
              category: "application",
              itemLabel: item.label,
              messageType: item.messageType,
              rawData: {},
              timestamp: 0,
            })),
          },
        ]
      : [];
  const open = SAMPLE_CHANGES.slice(frame.accepted, frame.changed);

  /** A CV line Curri rewrites: the old text until the change, then the new text, marked until accepted. */
  const changedLine = (index: number, Tag: "p" | "li") => {
    const change = SAMPLE_CHANGES[index];
    const made = index < frame.changed;
    const marked = made && index >= frame.accepted;
    return (
      <Tag>
        <span className="swap">
          <span className={made ? "gone" : undefined}>{change.before}</span>
          <span className={made ? (marked ? "in changed" : "in") : "gone"}>{change.after}</span>
        </span>
      </Tag>
    );
  };

  return (
    <Box ref={ref} inert aria-hidden data-testid="sample-app" data-paused={paused || undefined} sx={appSx}>
      <div className="top">
        <LogoMark size="sm" />
        <span>
          My CVs / <b>{SAMPLE_JOB.company}</b>
        </span>
      </div>
      <div className="body">
        <section className="job">
          <div className="job-head">
            <div>
              <p className="job-co">{SAMPLE_JOB.company}</p>
              <p className="job-title">{SAMPLE_JOB.title}</p>
              <p className="job-meta">{SAMPLE_JOB.meta}</p>
            </div>
            <div className={frame.score === null ? "ring waiting" : "ring"}>
              <MatchRing score={frame.score ?? 0} />
            </div>
          </div>
          <div className="score-note">
            {frame.scoring && <CircularProgress size={14} />}
            {frame.scoring ? SCORING_MESSAGE : frame.score === null ? "Not scored yet" : "Scored against your profile"}
          </div>
          <div className={frame.score === null ? "reqs waiting" : "reqs"}>
            {SAMPLE_REQUIREMENTS.map((requirement) => (
              <RequirementChip key={requirement.label} label={requirement.label} status={requirement.status} />
            ))}
          </div>
        </section>

        <div className="canvas" data-open={open.length > 0 || undefined}>
          {open.length > 0 && (
            <div className="changes" data-pressing={frame.pressing || undefined}>
              <SuggestedChanges changes={open} onAccept={noop} onUndo={noop} onAcceptAll={noop} />
            </div>
          )}
          <article className="cv">
            <header>
              <div className="cv-name">{SAMPLE_CV.name}</div>
              <div className="cv-title">{SAMPLE_CV.title}</div>
              <div className="cv-contact">{SAMPLE_CV.contact}</div>
            </header>
            <div className="cv-h">Summary</div>
            {changedLine(0, "p")}
            <div className="cv-h">Experience</div>
            <div className="cv-role">
              <div>
                <b>{SAMPLE_CV.company}</b>
              </div>
              <span>{SAMPLE_CV.dates}</span>
            </div>
            <ul>
              <li>{SAMPLE_CV.bullets[0]}</li>
              {changedLine(1, "li")}
              {changedLine(2, "li")}
            </ul>
            <div className="cv-h">Skills</div>
            <p>{SAMPLE_CV.skills}</p>
            <div className="cv-h">Education</div>
            <div className="cv-role">
              <div>
                <b>{SAMPLE_CV.education.degree}</b>, {SAMPLE_CV.education.school}
              </div>
              <span>{SAMPLE_CV.education.dates}</span>
            </div>
          </article>
        </div>

        <aside className="chat">
          <div className="chat-top">Chat</div>
          <div className="todo-slot">
            <TodoPanel todos={todos} />
          </div>
          <div className="msgs">
            {SAMPLE_MESSAGES.map((message, index) => {
              const sent = index < frame.messages ? "" : " gone";
              return message.from === "user" ? (
                <p key={message.text} className={`msg user${sent}`}>
                  {message.text}
                </p>
              ) : (
                <div key={message.text} className={`msg curri${sent}`}>
                  <LogoMark size="sm" />
                  <div>
                    <p>{message.text}</p>
                    {message.cost && (
                      <span className="cost">
                        Estimated cost: <b>{SAMPLE_COST.amount}</b> with {SAMPLE_COST.model}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="status-slot">
            <ChatStatusBar
              statusMessage={frame.status}
              subStatusMessage={null}
              isVisible={frame.status !== null}
              isWaitingForUser={false}
              contextGroups={contextGroups}
            />
          </div>
          <div className="input">
            <span className="placeholder">Type your message...</span>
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
 * The home page's sample session: a recorded run of Curri scoring a posting
 * and tailoring Maya Patel's CV for it (`sampleSession.ts`), played in a
 * picture of the app. The first paint is the session's end, so the page
 * reads the same without JavaScript and under reduced motion. It plays from
 * the start once the sample comes into view, and pauses while it is off
 * screen, the tab is hidden or the visitor pauses it; Replay plays it again
 * (also under reduced motion, without the animations). Screen readers get a
 * summary in words.
 */
export default function LiveSample() {
  const reduced = usePrefersReducedMotion();
  const [frame, setFrame] = useState<SampleFrame>(LAST_FRAME);
  /** 0 plays the session once when it first comes into view; each Replay adds one. */
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const appRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const app = appRef.current;
    if (!app) return;
    if (reduced && run === 0) {
      setFrame(LAST_FRAME);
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
      for (const step of SAMPLE_SESSION) {
        await loop.wait(step.delay);
        setFrame((current) => ({ ...current, ...step.patch }));
      }
      setPlaying(false);
    };
    const unwatch = watchVisibility(app, 0, (next) => {
      visible = next;
      if (next && !started) play().catch(ignoreStop);
    });
    if (run > 0) play().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced, run]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  const replay = () => {
    pausedRef.current = false;
    setPaused(false);
    setRun((current) => current + 1);
  };

  return (
    <PublicSection id="sample" alt labelledBy="sample-title">
      <SectionHead
        eyebrow="Sample session"
        title="Watch Curri tailor a CV."
        titleId="sample-title"
        text="Curri scores a posting against your profile, then tailors your CV for it. Each change comes back marked, for you to accept or undo."
      />
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          mb: 2,
        }}
      >
        <Typography variant="body2" color="text.secondary">
          A recorded session with sample data. No AI runs here, and costs are estimates.
        </Typography>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />}
            onClick={togglePause}
            disabled={!playing}
          >
            {paused ? "Play" : "Pause"}
          </Button>
          <Button variant="outlined" color="inherit" size="small" startIcon={<ReplayIcon />} onClick={replay}>
            Replay
          </Button>
        </Box>
      </Box>
      <SampleApp ref={appRef} frame={frame} paused={paused} />
      <Box component="p" sx={visuallyHidden}>
        {SAMPLE_SUMMARY}
      </Box>
    </PublicSection>
  );
}
