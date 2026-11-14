"use client";

/**
 * The pieces of a turn's work: marks, rows, thinking, skills, narration,
 * steps with their details, groups, previews and started Curris.
 */
import React, { createContext, useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Modal from "@mui/material/Modal";
import Typography from "@mui/material/Typography";
import { alpha, keyframes, useTheme, type Theme } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PriorityHighRoundedIcon from "@mui/icons-material/PriorityHighRounded";
import CurriMark from "@/components/dashboard/shell/CurriMark";
import MarkdownRenderer from "@/lib/markdown/MarkdownRenderer";
import BoundedArea, { scrollerSx } from "./BoundedArea";
import { Check, Spinner, messageInSx } from "./CurriRow";
import type { Step, StepState, WorkItem } from "./turnModel";

/** Width of a row's mark and the gap after it: what text under a row lines up with. */
const INDENT = 2.75;

export const focusRing = (theme: Theme) => ({
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

export const monoSx = (theme: Theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400 });

const noteSx = (theme: Theme) => ({ ...monoSx(theme), flex: "none" });

// ---------------------------------------------------------------- context

interface TurnContextValue {
  /** Whether a row with this key fades in. */
  animate: (key: string) => boolean;
  /** The Nth Curri a turn started is "2", "3"...: Curri itself is 1. */
  ordinals: Record<string, number>;
}

export const TurnContext = createContext<TurnContextValue>({ animate: () => false, ordinals: {} });

export function ordinalsOf(items: WorkItem[]): Record<string, number> {
  const out: Record<string, number> = {};
  let n = 2;
  for (const item of items) if (item.type === "lane") out[item.key] = n++;
  return out;
}

/** Fades its content in when it arrives while the chat is open. */
export function Appear({ id, itemKey, children }: { id: string; itemKey?: string; children: React.ReactNode }) {
  const { animate } = useContext(TurnContext);
  return (
    <Box data-item-key={itemKey} sx={messageInSx(animate(id))}>
      {children}
    </Box>
  );
}

// ---------------------------------------------------------------- marks and rows

function WarnMark({ size = 13 }: { size?: number }) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{ flex: "none", display: "grid", placeItems: "center", width: size, height: size, borderRadius: "50%", bgcolor: "warning.main", color: "warning.contrastText", typography: "caption" }}
    >
      <PriorityHighRoundedIcon fontSize="inherit" />
    </Box>
  );
}

/** Running spins, done checks, failed and rejected are amber, stopped is a dashed ring. Failed, rejected and stopped also say so in hidden text. */
export function StateMark({ state, size = 13 }: { state: StepState; size?: number }) {
  const t = useTranslations("chat");
  if (state === "running") return <Spinner size={size} />;
  if (state === "done") return <Check size={size} />;
  // What a screen reader hears for the states the mark alone shows.
  const hidden = <Box component="span" sx={visuallyHidden}>{t(`parts.state.${state}`)}</Box>;
  if (state === "failed" || state === "rejected") {
    return (
      <>
        <WarnMark size={size} />
        {hidden}
      </>
    );
  }
  return (
    <>
      <Box component="span" aria-hidden="true" sx={{ flex: "none", width: size, height: size, borderRadius: "50%", border: "1.5px dashed", borderColor: "text.secondary" }} />
      {hidden}
    </>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <ExpandMoreIcon
      aria-hidden="true"
      sx={(theme) => ({
        flex: "none",
        width: 16,
        height: 16,
        color: "text.secondary",
        transform: open ? "rotate(180deg)" : "none",
        transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    />
  );
}

interface RowProps {
  mark?: React.ReactNode;
  label: React.ReactNode;
  right?: React.ReactNode;
  open?: boolean;
  onToggle?: () => void;
  controls?: string;
  strong?: boolean;
  warn?: boolean;
}

/** One quiet line: a mark, a label, a note on the right and a chevron when it opens. */
export function Row({ mark, label, right, open, onToggle, controls, strong, warn }: RowProps) {
  const inner = (
    <>
      <Box sx={{ flex: "none", width: 14, display: "grid", placeItems: "center" }}>{mark}</Box>
      <Typography variant="caption" component="span" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: strong ? 500 : 400, color: warn ? "warning.text" : strong ? "text.primary" : "text.secondary", textAlign: "left" }}>
        {label}
      </Typography>
      {right}
      {onToggle && <Chevron open={!!open} />}
    </>
  );
  const sx = (theme: Theme) => ({
    display: "flex",
    alignItems: "center",
    gap: 1,
    width: "100%",
    minHeight: 26,
    borderRadius: `${theme.tokens.radius.sm}px`,
    textAlign: "left",
    ...(onToggle && { "&:hover .MuiTypography-root": { color: "text.primary" } }),
    ...focusRing(theme),
  });
  if (!onToggle) return <Box sx={sx}>{inner}</Box>;
  return (
    <ButtonBase aria-expanded={!!open} aria-controls={open ? controls : undefined} onClick={onToggle} sx={sx}>
      {inner}
    </ButtonBase>
  );
}

// ---------------------------------------------------------------- code and details

function CodeBlock({ text, tone }: { text: string; tone?: "before" | "after" | "warn" }) {
  return (
    <Box
      component="pre"
      sx={(theme) => ({
        ...theme.typography.caption,
        fontFamily: theme.tokens.font.mono,
        fontWeight: 400,
        m: 0,
        p: 1,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        borderRadius: `${theme.tokens.radius.sm}px`,
        border: 1,
        borderColor: tone === "before" ? "error.line" : tone === "after" ? "success.line" : tone === "warn" ? "warning.line" : "divider",
        bgcolor: tone === "before" ? "error.soft" : tone === "after" ? "success.soft" : tone === "warn" ? "warning.soft" : "background.default",
        color: tone === "warn" ? "warning.text" : "text.primary",
      })}
    >
      {text}
    </Box>
  );
}

const Caption = ({ children }: { children: React.ReactNode }) => (
  <Typography variant="caption" component="div" sx={{ color: "text.secondary", fontWeight: 400, mb: 0.5 }}>
    {children}
  </Typography>
);

/** Tool results often arrive as [{"type":"text","text":"..."}]: show the text. */
function readable(output: string): string {
  try {
    const parsed: unknown = JSON.parse(output);
    if (Array.isArray(parsed) && parsed.every((p) => p && typeof p === "object" && "text" in p)) {
      return parsed.map((p) => String((p as { text: unknown }).text)).join("\n");
    }
  } catch {
    // not JSON: show as is
  }
  return output;
}

export function TextButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <Button size="small" onClick={onClick} sx={{ minWidth: 0, px: 0.5, color: "primary.text", typography: "caption", fontWeight: 500 }}>
      {children}
    </Button>
  );
}

function OutputBlock({ text, warn }: { text: string; warn: boolean }) {
  const t = useTranslations("chat");
  const [all, setAll] = useState(false);
  const long = text.split("\n").length > 6 || text.length > 420;
  return (
    <Box>
      <Box
        sx={(theme) => ({
          ...theme.typography.caption,
          fontFamily: theme.tokens.font.mono,
          fontWeight: 400,
          p: 1,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          borderRadius: `${theme.tokens.radius.sm}px`,
          border: 1,
          borderColor: warn ? "warning.line" : "divider",
          bgcolor: warn ? "warning.soft" : "background.default",
          color: warn ? "warning.text" : "text.primary",
          ...(long && !all && { display: "-webkit-box", WebkitLineClamp: 6, WebkitBoxOrient: "vertical", overflow: "hidden" }),
        })}
      >
        {text}
      </Box>
      {long && <TextButton onClick={() => setAll(!all)}>{all ? t("parts.showLess") : t("parts.showAll")}</TextButton>}
    </Box>
  );
}

function pathName(path: unknown): string {
  return typeof path === "string" ? (path.split("/").filter(Boolean).at(-1) ?? path) : "";
}

/** What a step did, readable: a written file as code, an edit as before and after, other input as key and value, then the output. */
function StepDetails({ step }: { step: Step }) {
  const t = useTranslations("chat");
  const [raw, setRaw] = useState(false);
  const { input } = step;
  const bad = step.state === "rejected" || step.state === "failed";
  const output = step.output ? readable(step.output) : null;
  const target = step.target ?? pathName(input.file_path);

  const body = () => {
    if (step.name === "write_file" && typeof input.content === "string") {
      return (
        <Box>
          <Caption>{target ? t("parts.wroteTo", { target }) : t("parts.wroteToFile")}</Caption>
          <CodeBlock text={input.content} />
        </Box>
      );
    }
    if (step.name === "edit_file") {
      return (
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1 }}>
          <Caption>{target ? t("parts.edited", { target }) : t("parts.editedFile")}</Caption>
          {typeof input.old_string === "string" && <CodeBlock text={input.old_string} tone="before" />}
          {typeof input.new_string === "string" && <CodeBlock text={input.new_string} tone="after" />}
        </Box>
      );
    }
    const entries = Object.entries(input).filter(([, v]) => v !== undefined && v !== null && v !== "");
    if (entries.length === 0) return null;
    return (
      <Box sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 1.5, rowGap: 0.25 }}>
        {entries.map(([key, value]) => (
          <React.Fragment key={key}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 400 }}>
              {key.replace(/_/g, " ")}
            </Typography>
            <Typography variant="caption" noWrap sx={(theme) => ({ ...monoSx(theme), minWidth: 0 })}>
              {typeof value === "string" ? value : JSON.stringify(value)}
            </Typography>
          </React.Fragment>
        ))}
      </Box>
    );
  };

  return (
    <Box sx={{ pl: INDENT, pt: 0.5, pb: 1 }}>
      <BoundedArea label={t("parts.stepDetails")}>
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1 }}>
          {raw ? (
            <CodeBlock text={JSON.stringify({ input, output: step.output }, null, 2)} />
          ) : (
            <>
              {body()}
              {output && (
                <Box>
                  <Caption>{step.state === "rejected" ? t("parts.turnedDownRetry") : step.state === "failed" ? t("parts.toolError") : t("parts.result")}</Caption>
                  <OutputBlock text={output} warn={bad} />
                </Box>
              )}
            </>
          )}
          <Box>
            <TextButton onClick={() => setRaw(!raw)}>{raw ? t("parts.readable") : t("parts.raw")}</TextButton>
          </Box>
        </Box>
      </BoundedArea>
    </Box>
  );
}

// ---------------------------------------------------------------- steps and groups

function StepRow({ step }: { step: Step }) {
  const [open, setOpen] = useState(false);
  const id = `step-${useId()}`;
  const expandable = Object.keys(step.input).length > 0 || !!step.output;
  const bad = step.state === "rejected" || step.state === "failed";
  return (
    <Box data-testid="step-row" data-state={step.state}>
      <Row mark={<StateMark state={step.state} />} label={step.label} warn={bad} open={open} onToggle={expandable ? () => setOpen(!open) : undefined} controls={id} />
      <Collapse in={open} unmountOnExit>
        <Box id={id}>
          <StepDetails step={step} />
        </Box>
      </Collapse>
    </Box>
  );
}

function GroupRow({ item }: { item: Extract<WorkItem, { type: "group" }> }) {
  const t = useTranslations("chat");
  const [open, setOpen] = useState(false);
  const id = `group-${useId()}`;
  const fixed = item.fixed === item.issues;
  const note =
    item.issues > 0 ? (
      <Typography variant="caption" sx={(theme) => ({ ...noteSx(theme), color: fixed ? "success.text" : "warning.text" })}>
        {fixed ? t("parts.issuesFixed", { count: item.issues }) : t("parts.issues", { count: item.issues })}
      </Typography>
    ) : null;
  return (
    <Box>
      <Row mark={<StateMark state={item.state} />} label={item.title} strong right={note} open={open} onToggle={() => setOpen(!open)} controls={id} />
      <Collapse in={open} unmountOnExit>
        <Box id={id} sx={{ pl: INDENT, display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
          {item.steps.map((step) => (
            <StepRow key={step.id} step={step} />
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}

// ---------------------------------------------------------------- thinking, skills, narration

const shimmer = keyframes`
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
`;

const thinkingIcon = <LightbulbOutlinedIcon aria-hidden="true" sx={{ width: 14, height: 14, color: "text.secondary" }} />;

/** Within this of the end counts as at the end. */
const AT_END = 2;

/** The text as it streams: a window of up to 4 lines that follows the newest text and fades out at the top. */
function LiveThinkingText({ text }: { text: string }) {
  const t = useTranslations("chat");
  const ref = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setOverflows(el.scrollHeight > el.clientHeight);
    if (!following.current) return;
    el.scrollTop = el.scrollHeight;
    lastTop.current = el.scrollTop;
  }, [text]);

  // Moving up is the reader's; moving down to the end hands the following back.
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    if (el.scrollTop < lastTop.current) following.current = false;
    else if (el.scrollHeight - el.clientHeight - el.scrollTop <= AT_END) following.current = true;
    lastTop.current = el.scrollTop;
  };

  return (
    <Typography
      ref={ref}
      variant="caption"
      component="div"
      onScroll={onScroll}
      tabIndex={overflows ? 0 : undefined}
      role={overflows ? "region" : undefined}
      aria-label={overflows ? t("parts.thinking") : undefined}
      data-testid="thinking-live-text"
      sx={(theme) => {
        const ink = theme.palette.common.black;
        const fade = `linear-gradient(to bottom, ${alpha(ink, 0)} 0, ${ink} 1.5em)`;
        return {
          ...scrollerSx(theme),
          pl: INDENT,
          color: "text.secondary",
          fontWeight: 400,
          whiteSpace: "pre-wrap",
          maxHeight: `${4 * Number(theme.typography.caption.lineHeight)}em`,
          scrollBehavior: "smooth",
          "@media (prefers-reduced-motion: reduce)": { scrollBehavior: "auto" },
          ...(overflows && { maskImage: fade, WebkitMaskImage: fade }),
        };
      }}
    >
      {/* A blank line would take a quarter of the window: paragraphs follow on the next line here. */}
      {text.replace(/\n{2,}/g, "\n")}
    </Typography>
  );
}

function ThinkingRow({ item }: { item: Extract<WorkItem, { type: "thinking" }> }) {
  const t = useTranslations("chat");
  const [open, setOpen] = useState(false);
  const id = `thinking-${useId()}`;
  if (item.live) {
    return (
      <Box data-testid="thinking-row" data-live="true">
        <Row
          mark={thinkingIcon}
          label={
            <Box
              component="span"
              sx={(theme) => ({
                background: `linear-gradient(90deg, ${theme.palette.text.secondary} 0%, ${theme.palette.text.primary} 50%, ${theme.palette.text.secondary} 100%)`,
                backgroundSize: "200% 100%",
                backgroundClip: "text",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: alpha(theme.palette.text.primary, 0),
                animation: `${shimmer} 2.4s linear infinite`,
                "@media (prefers-reduced-motion: reduce)": { animation: "none", WebkitTextFillColor: theme.palette.text.secondary },
              })}
            >
              {t("parts.thinking")}
            </Box>
          }
        />
        <LiveThinkingText text={item.text} />
      </Box>
    );
  }
  return (
    <Box data-testid="thinking-row">
      <Row mark={thinkingIcon} label={item.seconds ? t("parts.thoughtFor", { seconds: Math.max(1, Math.round(item.seconds)) }) : t("parts.thought")} open={open} onToggle={() => setOpen(!open)} controls={id} />
      <Collapse in={open} unmountOnExit>
        <Box sx={{ pl: INDENT, pb: 0.75 }}>
          <BoundedArea id={id} label={t("parts.thinking")}>
            <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "pre-wrap" }}>
              {item.text}
            </Typography>
          </BoundedArea>
        </Box>
      </Collapse>
    </Box>
  );
}

function SkillsLine({ names }: { names: string[] }) {
  const t = useTranslations("chat");
  return <Row mark={<MenuBookOutlinedIcon aria-hidden="true" sx={{ width: 14, height: 14, color: "text.secondary" }} />} label={t("parts.followed", { names: names.join(", ") })} />;
}

function Narration({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Box
      sx={{
        py: 0.25,
        color: "text.secondary",
        "& .narration > :first-of-type": { mt: 0 },
        "& .narration > :last-child": { mb: 0 },
        "& .narration p, & .narration li": { color: "inherit" },
      }}
    >
      <MarkdownRenderer content={text} className="narration" style={{ fontSize: theme.typography.body2.fontSize }} />
    </Box>
  );
}

// ---------------------------------------------------------------- previews

function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  const t = useTranslations("chat");
  return (
    <Modal open={!!src} onClose={onClose} aria-label={t("parts.templatePage")}>
      <Box onClick={onClose} tabIndex={-1} sx={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", p: 2, outline: "none", cursor: "zoom-out" }}>
        <IconButton aria-label={t("parts.close")} onClick={onClose} sx={{ position: "absolute", top: 12, right: 12, bgcolor: "background.paper", "&:hover": { bgcolor: "background.alternate" } }}>
          <CloseIcon />
        </IconButton>
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={t("parts.templatePageLarge")} style={{ maxWidth: "92vw", maxHeight: "92vh", objectFit: "contain", borderRadius: 10 }} />
        )}
      </Box>
    </Modal>
  );
}

function PreviewRow({ item }: { item: Extract<WorkItem, { type: "preview" }> }) {
  const t = useTranslations("chat");
  const [big, setBig] = useState<string | null>(null);
  return (
    <Box>
      <Row mark={<StateMark state={item.state} />} label={item.label} />
      {item.pages.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, pl: INDENT, pt: 0.5, pb: 0.5 }}>
          {item.pages.map((src, i) => (
            <ButtonBase
              key={`${i}-${src.slice(-24)}`}
              aria-label={t("parts.openPage", { page: i + 1 })}
              onClick={() => setBig(src)}
              sx={(theme) => ({ width: 44, aspectRatio: "1 / 1.414", overflow: "hidden", border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.sm}px`, bgcolor: "background.default", ...focusRing(theme), "&:hover": { borderColor: "text.secondary" } })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
            </ButtonBase>
          ))}
        </Box>
      )}
      <Lightbox src={big} onClose={() => setBig(null)} />
    </Box>
  );
}

// ---------------------------------------------------------------- started Curri

function ReportBlock({ report }: { report: string }) {
  const t = useTranslations("chat");
  const theme = useTheme();
  return (
    <Box>
      <Typography variant="eyebrow" component="div" sx={{ color: "text.secondary", mb: 0.5 }}>
        {t("parts.report")}
      </Typography>
      <BoundedArea label={t("parts.report")}>
        <Box
          sx={{
            "& .report > :first-of-type": { mt: 0 },
            "& .report > :last-child": { mb: 0 },
            minWidth: 0,
            overflowWrap: "anywhere",
            "& .report code": { wordBreak: "break-all" },
          }}
        >
          <MarkdownRenderer content={report} className="report" style={{ fontSize: theme.typography.body2.fontSize }} />
        </Box>
      </BoundedArea>
    </Box>
  );
}

function LaneView({ item }: { item: Extract<WorkItem, { type: "lane" }> }) {
  const t = useTranslations("chat");
  const { ordinals } = useContext(TurnContext);
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState(false);
  const id = `lane-${useId()}`;
  return (
    <Box data-testid="lane" sx={(theme) => ({ border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.md}px`, bgcolor: "background.paper", minWidth: 0 })}>
      <ButtonBase
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        sx={(theme) => ({ display: "flex", alignItems: "center", gap: 1, width: "100%", px: 1.25, py: 0.875, textAlign: "left", borderRadius: `${theme.tokens.radius.md}px`, ...focusRing(theme) })}
      >
        <CurriMark size="sm" />
        <Box
          component="span"
          title={t("parts.startedCurri")}
          sx={(theme) => ({ ...monoSx(theme), flex: "none", minWidth: 18, height: 18, px: 0.5, display: "grid", placeItems: "center", borderRadius: `${theme.tokens.radius.pill}px`, bgcolor: "primary.soft", border: 1, borderColor: "primary.line", color: "primary.text", typography: "caption" })}
        >
          {ordinals[item.key] ?? 2}
        </Box>
        <Typography variant="caption" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 500, color: "text.primary" }}>
          {item.title}
        </Typography>
        <Typography variant="caption" sx={(theme) => ({ ...noteSx(theme), color: "text.secondary" })}>
          {t("parts.steps", { count: item.steps })}
        </Typography>
        <StateMark state={item.state} />
        <Chevron open={open} />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box id={id} sx={{ px: 1.25, pb: 1.25, pt: 0.25 }}>
          <Box sx={{ ml: 1.25, pl: 1.5, borderLeft: 2, borderColor: "primary.line", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1.25 }}>
            <ItemList items={item.items} />
            {item.report && <ReportBlock report={item.report} />}
            {item.brief && (
              <Box>
                <Row label={t("parts.brief")} open={brief} onToggle={() => setBrief(!brief)} controls={`${id}-brief`} />
                <Collapse in={brief} unmountOnExit>
                  <BoundedArea id={`${id}-brief`} label={t("parts.brief")}>
                    <Typography variant="caption" component="div" sx={{ color: "text.secondary", fontWeight: 400, whiteSpace: "pre-wrap" }}>
                      {item.brief}
                    </Typography>
                  </BoundedArea>
                </Collapse>
              </Box>
            )}
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}

// ---------------------------------------------------------------- item list

function ItemView({ item }: { item: WorkItem }) {
  switch (item.type) {
    case "thinking":
      return <ThinkingRow item={item} />;
    case "skills":
      return <SkillsLine names={item.names} />;
    case "narration":
      return <Narration text={item.text} />;
    case "group":
      return <GroupRow item={item} />;
    case "step":
      return <StepRow step={item.step} />;
    case "preview":
      return <PreviewRow item={item} />;
    case "lane":
      return <LaneView item={item} />;
  }
}

/** Every kind of work item in order, each fading in as it arrives. */
export function ItemList({ items, listRef }: { items: WorkItem[]; listRef?: React.Ref<HTMLDivElement> }) {
  return (
    <Box ref={listRef} sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 0.5, minWidth: 0 }}>
      {items.map((item) => (
        <Appear key={item.key} id={`item-${item.key}`} itemKey={item.key}>
          <ItemView item={item} />
        </Appear>
      ))}
    </Box>
  );
}
