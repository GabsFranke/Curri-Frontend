"use client";

import { useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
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
import { keepFocus, pillButtonSx, pillDangerButtonSx, pillQuestionSx, pillSx } from "./toolbarPill";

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
  /** The action, and the key of its label in the messages. */
  action: Exclude<LineAction, "deleteEntry">;
  /** The accessible name when it says more than the label (the key of its message). */
  name?: "addBullet";
  icon: ReactNode;
  bulletOnly?: boolean;
}

const BUTTONS: ToolbarButton[] = [
  { action: "rewrite", icon: <AutoAwesomeIcon fontSize="inherit" /> },
  { action: "chat", icon: <AddCommentOutlinedIcon fontSize="inherit" /> },
  { action: "bullet", name: "addBullet", icon: <AddIcon fontSize="inherit" />, bulletOnly: true },
  { action: "delete", icon: <DeleteOutlineIcon fontSize="inherit" />, bulletOnly: true },
];
const DONE: ToolbarButton = { action: "done", icon: <CheckIcon fontSize="inherit" /> };

/** The quick choices of Rewrite with Curri; the key is what the server knows them by, `message` the key of its label. */
export const QUICK_REWRITES = [
  { key: "shorter", message: "shorter" },
  { key: "stronger", message: "stronger" },
  { key: "more_specific", message: "moreSpecific" },
  { key: "fix_grammar", message: "fixGrammar" },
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
  const t = useTranslations("cv.lineToolbar");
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
        aria-label={button.name && t(button.name)}
        aria-expanded={isRewrite ? rewriting : undefined}
        aria-controls={isRewrite && rewriting ? menuId : undefined}
        startIcon={button.icon}
        onMouseDown={keepFocus}
        disabled={isRewrite && rewriteDisabled}
        onClick={() => (isRewrite ? setRewriting((open) => !open) : onAction(button.action))}
        sx={(theme) => ({
          ...pillButtonSx(theme),
          ...(isRewrite && rewriting && { bgcolor: alpha(theme.palette.common.white, 0.12) }),
        })}
      >
        {t(`buttons.${button.action}`)}
      </Button>
    );
    if (!isRewrite || !rewriteDisabled) return control;
    // A disabled button gets no pointer events: the span carries the tooltip.
    return (
      <Tooltip key={button.action} title={t("writingTooltip")} describeChild>
        <span>{control}</span>
      </Tooltip>
    );
  };

  return (
    <Box
      role="toolbar"
      data-toolbar="line"
      aria-label={t("ariaLabel")}
      onKeyDown={handleKeyDown}
      sx={(theme) => pillSx(theme, top, left)}
    >
      {confirming ? (
        <Box role="group" aria-labelledby={questionId} sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
          <Box
            component="span"
            id={questionId}
            sx={pillQuestionSx}
          >
            {t("deleteQuestion")}
          </Box>
          <Button
            size="small"
            variant="text"
            color="inherit"
            onMouseDown={keepFocus}
            onClick={() => onAction("deleteEntry")}
            sx={pillDangerButtonSx}
          >
            {t("delete")}
          </Button>
          <Button
            size="small"
            variant="text"
            color="inherit"
            autoFocus
            onClick={() => setConfirming(false)}
            sx={pillButtonSx}
          >
            {t("keep")}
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
              sx={pillButtonSx}
            >
              {t("deleteEntry")}
            </Button>
          )}
          {actionButton(DONE)}
        </>
      )}
      {rewriting && !confirming && (
        <Box
          id={menuId}
          role="group"
          aria-label={t("rewriteGroup")}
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
              {t(`quick.${choice.message}`)}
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
              placeholder={t("placeholder")}
              inputProps={{
                "aria-label": t("inputLabel"),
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
