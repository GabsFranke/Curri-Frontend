"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import InputBase from "@mui/material/InputBase";
import Tooltip from "@mui/material/Tooltip";
import { alpha, type Theme } from "@mui/material/styles";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import CheckIcon from "@mui/icons-material/Check";
import KeyboardReturnIcon from "@mui/icons-material/KeyboardReturn";
import { REWRITE_INSTRUCTION_MAX_LENGTH } from "@/lib/api/cv";

export type LineAction = "rewrite" | "chat" | "bullet" | "delete" | "deleteEntry" | "done";

export interface LineToolbarProps {
  /** Where the edited line starts, in px from the canvas's top left. */
  top: number;
  left: number;
  /** A bullet (an item of a list) can be deleted and gets a new bullet after it. */
  isBullet: boolean;
  /** The line belongs to an entry that can be deleted as a whole (an experience, a degree). */
  canDeleteEntry: boolean;
  /** `instruction` comes with "rewrite": a quick choice key or the user's words. */
  onAction: (action: LineAction, instruction?: string) => void;
  /** A Curri run writes this CV: Rewrite with Curri waits, so its update can't wipe the rewrite. */
  rewriteDisabled?: boolean;
}

interface ToolbarButton {
  action: LineAction;
  label: string;
  /** The accessible name when it says more than the label. */
  name?: string;
  icon: ReactNode;
  bulletOnly?: boolean;
}

const BUTTONS: ToolbarButton[] = [
  { action: "rewrite", label: "Rewrite with Curri", icon: <AutoAwesomeIcon fontSize="inherit" /> },
  { action: "chat", label: "Add to chat", icon: <AddCommentOutlinedIcon fontSize="inherit" /> },
  { action: "bullet", label: "Bullet", name: "Add bullet", icon: <AddIcon fontSize="inherit" />, bulletOnly: true },
  { action: "delete", label: "Delete", icon: <DeleteOutlineIcon fontSize="inherit" />, bulletOnly: true },
];
const DONE: ToolbarButton = { action: "done", label: "Done", icon: <CheckIcon fontSize="inherit" /> };

/** The quick choices of Rewrite with Curri; the key is what the server knows them by. */
export const QUICK_REWRITES = [
  { key: "shorter", label: "Shorter" },
  { key: "stronger", label: "Stronger" },
  { key: "more_specific", label: "More specific" },
  { key: "fix_grammar", label: "Fix grammar" },
] as const;

/** A choice of the rewrite menu: a full-width row of body text. */
const menuItemSx = (theme: Theme) => ({
  justifyContent: "flex-start",
  width: "100%",
  px: 1.25,
  py: 0.75,
  typography: "body2",
  color: "text.primary",
  borderRadius: `${theme.tokens.radius.sm}px`,
  transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "&:hover": { bgcolor: "background.alternate" },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
});

/** A button of the ink pill: white text, a faint white fill on hover and a white focus ring. */
const buttonSx = (theme: Theme) => ({
  typography: "caption",
  fontWeight: 600,
  lineHeight: 1.2,
  px: 1,
  py: 0.625,
  minWidth: 0,
  gap: 0.25,
  borderRadius: `${theme.tokens.radius.sm}px`,
  color: "common.white",
  whiteSpace: "nowrap",
  transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "& .MuiButton-startIcon": { mr: 0.5, ml: 0, "& svg": { fontSize: theme.typography.pxToRem(13) } },
  "&:hover": { bgcolor: alpha(theme.palette.common.white, 0.12) },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.common.white}`, outlineOffset: -2 },
});

/** Keeps the focus in the page, so the line stays in edit mode. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * The small bar over the CV line being edited. Its buttons keep the focus in
 * the page (mousedown is cancelled), so the line stays in edit mode. Tab from
 * the line reaches it; Escape closes it. Delete entry asks first, inline.
 * Rewrite with Curri opens a small menu under the bar: quick choices, or
 * the user's own words run with Enter.
 */
export default function LineToolbar({
  top,
  left,
  isBullet,
  canDeleteEntry,
  onAction,
  rewriteDisabled = false,
}: LineToolbarProps) {
  const [confirming, setConfirming] = useState(false);
  const [menuOpen, setRewriting] = useState(false);
  const rewriting = menuOpen && !rewriteDisabled;
  const [instruction, setInstruction] = useState("");
  const questionId = useId();
  const menuId = useId();
  const entryRef = useRef<HTMLButtonElement>(null);
  const rewriteRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  // Keep or Escape on the confirm puts the focus back on Delete entry.
  useEffect(() => {
    if (!confirming && wasConfirming.current) entryRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  // Opens over the line when there is room for it, under the line otherwise.
  const opensAbove = (theme: Theme) => top > parseFloat(theme.spacing(6));

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (confirming) setConfirming(false);
    else if (rewriting) {
      // The menu closes; the focus goes back to the button that opened it.
      setRewriting(false);
      rewriteRef.current?.focus();
    } else onAction("done");
  };

  const submitInstruction = (event: FormEvent) => {
    event.preventDefault();
    const words = instruction.trim();
    if (words) onAction("rewrite", words);
  };

  const actionButton = (button: ToolbarButton) => {
    const isRewrite = button.action === "rewrite";
    const control = (
      <Button
        key={button.action}
        ref={isRewrite ? rewriteRef : undefined}
        size="small"
        variant="text"
        color="inherit"
        aria-label={button.name}
        aria-expanded={isRewrite ? rewriting : undefined}
        aria-controls={isRewrite && rewriting ? menuId : undefined}
        startIcon={button.icon}
        onMouseDown={keepFocus}
        disabled={isRewrite && rewriteDisabled}
        onClick={() => (isRewrite ? setRewriting((open) => !open) : onAction(button.action))}
        sx={(theme) => ({
          ...buttonSx(theme),
          ...(isRewrite && rewriting && { bgcolor: alpha(theme.palette.common.white, 0.12) }),
        })}
      >
        {button.label}
      </Button>
    );
    if (!isRewrite || !rewriteDisabled) return control;
    // A disabled button gets no pointer events: the span carries the tooltip.
    return (
      <Tooltip key={button.action} title="Curri is writing this CV. Rewrite a line once it's done." describeChild>
        <span>{control}</span>
      </Tooltip>
    );
  };

  return (
    <Box
      role="toolbar"
      aria-label="Line"
      onKeyDown={handleKeyDown}
      sx={(theme) => ({
        position: "absolute",
        top: Math.max(0, top),
        left: `max(${theme.spacing(0.5)}, ${left}px)`,
        transform: opensAbove(theme) ? `translateY(calc(-100% - ${theme.spacing(0.75)}))` : "none",
        zIndex: theme.zIndex.speedDial,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 0.25,
        p: 0.375,
        maxWidth: `calc(100% - ${theme.spacing(1)})`,
        // The dark ink pill over the line, the same in every theme.
        borderRadius: `${theme.tokens.radius.md}px`,
        bgcolor: theme.tokens.paper.ink,
        color: "common.white",
        boxShadow: theme.tokens.shadow.lg,
        animation: `curri-line-toolbar-in ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "@keyframes curri-line-toolbar-in": {
          from: {
            opacity: 0,
            transform: opensAbove(theme) ? `translateY(calc(-100% - ${theme.spacing(0.25)}))` : `translateY(${theme.spacing(0.25)})`,
          },
        },
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      })}
    >
      {confirming ? (
        <Box role="group" aria-labelledby={questionId} sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
          <Box
            component="span"
            id={questionId}
            sx={(theme) => ({ px: 1, color: alpha(theme.palette.common.white, 0.72), typography: "caption" })}
          >
            Delete this entry?
          </Box>
          <Button
            size="small"
            variant="text"
            color="inherit"
            onMouseDown={keepFocus}
            onClick={() => onAction("deleteEntry")}
            sx={(theme) => ({ ...buttonSx(theme), color: "error.light" })}
          >
            Delete
          </Button>
          <Button
            size="small"
            variant="text"
            color="inherit"
            autoFocus
            onClick={() => setConfirming(false)}
            sx={buttonSx}
          >
            Keep
          </Button>
        </Box>
      ) : (
        <>
          {BUTTONS.filter((button) => isBullet || !button.bulletOnly).map(actionButton)}
          {canDeleteEntry && (
            <Button
              ref={entryRef}
              size="small"
              variant="text"
              color="inherit"
              startIcon={<DeleteSweepOutlinedIcon fontSize="inherit" />}
              onMouseDown={keepFocus}
              onClick={() => setConfirming(true)}
              sx={buttonSx}
            >
              Delete entry
            </Button>
          )}
          {actionButton(DONE)}
        </>
      )}
      {rewriting && !confirming && (
        <Box
          id={menuId}
          role="group"
          aria-label="Rewrite with Curri"
          sx={(theme) => ({
            position: "absolute",
            top: `calc(100% + ${theme.spacing(0.75)})`,
            left: 0,
            width: theme.spacing(32),
            maxWidth: `calc(100vw - ${theme.spacing(2)})`,
            p: 0.5,
            display: "flex",
            flexDirection: "column",
            gap: 0.25,
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.lg}px`,
            bgcolor: "background.paper",
            color: "text.primary",
            boxShadow: theme.tokens.shadow.md,
          })}
        >
          {QUICK_REWRITES.map((choice, index) => (
            <ButtonBase
              key={choice.key}
              autoFocus={index === 0}
              onClick={() => onAction("rewrite", choice.key)}
              sx={menuItemSx}
            >
              {choice.label}
            </ButtonBase>
          ))}
          <Box
            component="form"
            onSubmit={submitInstruction}
            sx={(theme) => ({
              display: "flex",
              alignItems: "center",
              mt: 0.25,
              pt: 0.75,
              px: 0.5,
              pb: 0.25,
              borderTop: 1,
              borderColor: "divider",
              "& .MuiInputBase-root": {
                flex: 1,
                gap: 0.5,
                px: 0.75,
                border: 1,
                borderColor: "divider",
                borderRadius: `${theme.tokens.radius.sm}px`,
                typography: "body2",
              },
              "& .MuiInputBase-root.Mui-focused": { borderColor: "primary.main" },
            })}
          >
            <InputBase
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              placeholder="Or tell Curri what to change"
              inputProps={{
                "aria-label": "Tell Curri what to change",
                maxLength: REWRITE_INSTRUCTION_MAX_LENGTH,
                enterKeyHint: "go",
              }}
              endAdornment={<KeyboardReturnIcon aria-hidden fontSize="inherit" sx={{ color: "text.secondary" }} />}
            />
          </Box>
        </Box>
      )}
    </Box>
  );
}
