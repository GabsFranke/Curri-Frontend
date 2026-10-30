"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { TodoItem } from "@/hooks/useTodoState";
import { keyframes } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import { Check } from "./CurriRow";
import { planSteps } from "./turnModel";

const spin = keyframes`to { transform: rotate(360deg); }`;

const STATUS_NAMES: Record<TodoItem["status"], string> = {
  pending: "Waiting",
  in_progress: "Running",
  completed: "Done",
  cancelled: "Cancelled",
};

/**
 * A step's mark: an empty ring while waiting, a spinning ring while running
 * (a still one once the turn is over), a check when done.
 */
function StepStatus({ status, live }: { status: TodoItem["status"]; live: boolean }) {
  if (status === "completed") {
    return (
      <Box role="img" aria-label={STATUS_NAMES[status]} sx={{ display: "grid", placeItems: "center", width: 16 }}>
        <Check size={14} />
      </Box>
    );
  }
  return (
    <Box role="img" aria-label={STATUS_NAMES[status]} sx={{ display: "grid", placeItems: "center", width: 16 }}>
      <Box
        data-spinning={status === "in_progress" && live ? "true" : "false"}
        sx={(theme) => ({
          width: 14,
          height: 14,
          borderRadius: "50%",
          border: "1.5px solid",
          borderColor: status === "in_progress" ? "primary.main" : "divider",
          ...(status === "in_progress" && live && {
            borderTopColor: "transparent",
            animation: `${spin} 0.8s linear infinite`,
            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
          }),
          ...(status === "cancelled" && { borderStyle: "dashed" }),
          transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        })}
      />
    </Box>
  );
}

const depthOf = (id: string) => id.split(".").length - 1;

/**
 * Curri's plan, inline in the turn that wrote it: each leaf step goes from
 * waiting to running to done, indented under its parent step.
 */
export default function PlanCard({ todos, isRunning = true }: { todos: TodoItem[]; /** Curri still works on the turn. */ isRunning?: boolean }) {
  const isDev = process.env.NODE_ENV === "development";
  const steps = planSteps(todos);
  const done = steps.filter((todo) => todo.status === "completed").length;
  const parentIds = new Set(
    todos.filter((todo) => todo.id.includes(".")).map((todo) => todo.id.split(".").slice(0, -1).join("."))
  );

  return (
    <Box
      component="section"
      aria-label="Plan"
      sx={(theme) => ({
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.lg}px`,
        bgcolor: "background.paper",
        px: 1.5,
        py: 1.25,
      })}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 1 }}>
        <Typography variant="caption" component="h3" sx={{ fontWeight: 600, m: 0 }}>
          Plan
        </Typography>
        <Typography variant="caption" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, color: "text.secondary" })}>
          <span aria-hidden="true">
            {done}/{steps.length}
          </span>
          <Box component="span" sx={visuallyHidden}>{`${done} of ${steps.length} steps done`}</Box>
        </Typography>
      </Box>
      <Box component="ol" sx={{ listStyle: "none", m: 0, mt: 1, p: 0, display: "grid", gap: 1 }}>
        {todos.map((todo) => {
          const isParent = parentIds.has(todo.id);
          const leaves = isParent ? steps.filter((step) => step.id.startsWith(`${todo.id}.`)) : [];
          const label = todo.content?.trim() || `Step ${todo.id}`;
          return (
            <Box component="li" key={todo.id} data-status={isParent ? "parent" : todo.status} sx={{ pl: depthOf(todo.id) * 2.25 }}>
              <Box sx={{ display: "grid", gridTemplateColumns: isParent ? "minmax(0, 1fr) auto" : "16px minmax(0, 1fr)", gap: 1, alignItems: "center" }}>
                {!isParent && <StepStatus status={todo.status} live={isRunning} />}
                <Typography
                  variant="body2"
                  sx={{
                    minWidth: 0,
                    fontWeight: isParent ? 500 : 400,
                    color: todo.status === "pending" || todo.status === "cancelled" ? "text.secondary" : "text.primary",
                    textDecoration: todo.status === "cancelled" ? "line-through" : "none",
                  }}
                >
                  {label}
                </Typography>
                {isParent && (
                  <Typography variant="caption" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, color: "text.secondary" })}>
                    {leaves.filter((leaf) => leaf.status === "completed").length}/{leaves.length}
                  </Typography>
                )}
              </Box>
              {isDev && (todo.owner || todo.details) && (
                <Typography variant="caption" component="div" sx={{ color: "text.secondary", fontWeight: 400, pl: isParent ? 0 : 3 }}>
                  {[todo.owner && `Owner: ${todo.owner}`, todo.details].filter(Boolean).join(" · ")}
                </Typography>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
