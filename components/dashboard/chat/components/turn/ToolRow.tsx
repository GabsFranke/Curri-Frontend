"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import PriorityHighRoundedIcon from "@mui/icons-material/PriorityHighRounded";
import type { Theme } from "@mui/material/styles";
import { ChatMessage } from "../../types/chat.types";
import { getToolLabel } from "../messages/toolLabelUtils";
import { Check, Spinner } from "./CurriRow";
import { PLAN_TOOL, type ToolRunState } from "./turnModel";

/** The tool's name: its metadata, else the last word of the call's text. */
export function toolNameOf(toolCall: ChatMessage): string {
  if (typeof toolCall.metadata?.tool_name === "string") return toolCall.metadata.tool_name;
  if (typeof toolCall.content !== "string") return "Tool";
  const trailing = toolCall.content.match(/([a-z_]+)$/);
  if (trailing) return trailing[1];
  const using = toolCall.content.match(/Using tool:\s*([a-zA-Z_]+)/);
  return using ? using[1] : "unknown_tool";
}

/**
 * What the row says: the step's own `user_facing_msg` (a failed step's from
 * its result), the plan's write or update, else the tool's name in words.
 */
export function toolRowLabel(toolCall: ChatMessage, toolResult: ChatMessage | undefined, state: ToolRunState): string {
  // A step its run left unfinished: what it was doing, marked stopped.
  if (state === "stopped") return `${toolRowLabel(toolCall, toolResult, "loading").replace(/(\.\.\.|…)$/, "")} (stopped)`;
  let userFacing = typeof toolCall.metadata?.user_facing_msg === "string" ? toolCall.metadata.user_facing_msg : undefined;
  const output = toolResult?.metadata?.tool_output;
  if (state === "error" && output && typeof output === "object") {
    const fromResult = (output as Record<string, unknown>).user_facing_msg;
    if (typeof fromResult === "string" && fromResult.trim() !== "") userFacing = fromResult;
  }
  if (userFacing && userFacing.trim() !== "") return userFacing;

  const name = toolNameOf(toolCall);
  if (name === PLAN_TOOL) {
    const isMerge = (toolCall.metadata?.tool_input as { merge?: boolean } | undefined)?.merge === true;
    if (state === "loading") return isMerge ? "Updating todo..." : "Writing todo...";
    if (state === "error") return isMerge ? "Failed to update todo" : "Failed to write todo";
    return isMerge ? "Updated todo" : "Wrote todo";
  }
  return getToolLabel(name, state, toolCall.metadata?.tool_input);
}

/** One block of the details: a caption, then the text in mono. */
function DetailBlock({ title, children, tone = "default" }: { title: string; children: React.ReactNode; tone?: "default" | "error" }) {
  return (
    <Box sx={{ "& + &": { mt: 1.25 } }}>
      <Typography variant="caption" component="div" sx={{ color: "text.secondary", mb: 0.5 }}>
        {title}
      </Typography>
      <Box
        component="pre"
        sx={(theme) => ({
          ...theme.typography.caption,
          fontWeight: 400,
          fontFamily: theme.tokens.font.mono,
          m: 0,
          p: 1,
          maxHeight: 150,
          overflow: "auto",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          borderRadius: `${theme.tokens.radius.sm}px`,
          border: 1,
          borderColor: tone === "error" ? "error.line" : "divider",
          bgcolor: tone === "error" ? "error.soft" : "background.default",
          color: tone === "error" ? "error.text" : "text.primary",
        })}
      >
        {children}
      </Box>
    </Box>
  );
}

const asText = (data: unknown) => {
  if (typeof data !== "object" || data === null) return String(data);
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
};

/** A failed step's error: its output's text or `error`, else the result's text. */
function errorText(toolResult: ChatMessage): string {
  const output = toolResult.metadata?.tool_output;
  if (typeof output === "string") return output;
  if (output && typeof output === "object" && (output as Record<string, unknown>).error) {
    return String((output as Record<string, unknown>).error);
  }
  if (typeof toolResult.content === "string") return toolResult.content;
  return "An error occurred while executing this tool.";
}

export interface ToolRowProps {
  toolCall: ChatMessage;
  toolResult?: ChatMessage;
  state: ToolRunState;
}

/**
 * One tool step: its mark (running, done or failed) and its label. A step
 * with an input or output opens to the call, its input and its output or
 * error; the plan's own steps never do, the plan card shows them.
 */
export default function ToolRow({ toolCall, toolResult, state }: ToolRowProps) {
  const [open, setOpen] = useState(false);
  const name = toolNameOf(toolCall);
  const label = toolRowLabel(toolCall, toolResult, state);
  const isPlan = name === PLAN_TOOL;
  const input = toolCall.metadata?.tool_input;
  const output = toolResult?.metadata?.tool_output;
  const hasInput = !isPlan && input != null;
  const hasOutput = !isPlan && output != null;
  const expandable = hasInput || hasOutput;
  const detailsId = `tool-details-${String(toolCall.metadata?.tool_call_id ?? toolCall.id)}`;

  const mark =
    state === "loading" ? (
      <Spinner />
    ) : state === "success" ? (
      <Check />
    ) : state === "stopped" ? (
      <Box component="span" aria-hidden="true" sx={{ flex: "none", width: 13, height: 13, borderRadius: "50%", border: "1.5px dashed", borderColor: "text.secondary" }} />
    ) : (
      <Box
        component="span"
        aria-hidden="true"
        sx={{ flex: "none", display: "grid", placeItems: "center", width: 13, height: 13, borderRadius: "50%", bgcolor: "error.main", color: "error.contrastText", typography: "caption" }}
      >
        <PriorityHighRoundedIcon fontSize="inherit" />
      </Box>
    );

  const row = (
    <>
      {mark}
      <Typography variant="caption" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 400, color: state === "error" ? "error.text" : "text.secondary", textAlign: "left" }}>
        {label}
      </Typography>
      {expandable && (
        <ExpandMoreIcon
          fontSize="small"
          aria-hidden="true"
          sx={(theme) => ({
            color: "text.secondary",
            transform: open ? "rotate(180deg)" : "none",
            transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          })}
        />
      )}
    </>
  );

  const rowSx = (theme: Theme) => ({
    display: "flex",
    alignItems: "center",
    gap: 1,
    width: "100%",
    minHeight: 30,
    px: 1.25,
    py: 0.5,
    borderRadius: `${theme.tokens.radius.sm + 2}px`,
    border: 1,
    borderColor: state === "error" ? "error.line" : "divider",
    bgcolor: "background.paper",
  });

  return (
    <Box data-testid="tool-row" data-state={state}>
      {expandable ? (
        <ButtonBase
          aria-expanded={open}
          aria-controls={open ? detailsId : undefined}
          aria-label={`${label}${state === "error" ? " (failed)" : ""}: ${open ? "hide" : "show"} details`}
          onClick={() => setOpen(!open)}
          sx={(theme) => ({
            ...rowSx(theme),
            "&:hover": { borderColor: "text.secondary" },
            "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          })}
        >
          {row}
        </ButtonBase>
      ) : (
        <Box sx={rowSx}>{row}</Box>
      )}
      {expandable && (
        <Collapse in={open} unmountOnExit>
          <Box id={detailsId} sx={(theme) => ({ mt: 0.75, p: 1.25, border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.md}px`, bgcolor: "background.paper" })}>
            <DetailBlock title="Tool Call">
              {typeof toolCall.content === "string" ? toolCall.content : JSON.stringify(toolCall.content)}
            </DetailBlock>
            {hasInput && <DetailBlock title="Input">{asText(input)}</DetailBlock>}
            {toolResult && state === "error" && (
              <DetailBlock title="Error" tone="error">
                {errorText(toolResult)}
              </DetailBlock>
            )}
            {toolResult && state !== "error" && hasOutput && <DetailBlock title="Output">{asText(output)}</DetailBlock>}
          </Box>
        </Collapse>
      )}
    </Box>
  );
}
