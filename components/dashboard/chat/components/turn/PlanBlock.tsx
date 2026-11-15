"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import type { TodoItem } from "@/hooks/useTodoState";
import { Check } from "./CurriRow";
import { planSteps } from "./turnModel";

const spin = keyframes`to { transform: rotate(360deg); }`;

/** A step's mark: an empty ring while waiting, a spinning ring while running (a still one once the turn is over), a check when done. */
function StepStatus({ status, live }: { status: TodoItem["status"]; live: boolean }) {
  const t = useTranslations("chat");
  return (
    <Box role="img" aria-label={t(`plan.status.${status}`)} sx={{ display: "grid", placeItems: "center", width: 16 }}>
      {status === "completed" ? (
        <Check size={14} />
      ) : (
        <Box
          data-spinning={status === "in_progress" && live ? "true" : "false"}
          sx={{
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
          }}
        />
      )}
    </Box>
  );
}

const depthOf = (id: string) => id.split(".").length - 1;

/**
 * Curri's plan, compact, at the top of the fold: each leaf step goes from
 * waiting to running to done, indented under its parent step.
 */
export default function PlanBlock({ todos, running }: { todos: TodoItem[]; /** Curri still works on the turn. */ running: boolean }) {
  const t = useTranslations("chat");
  const steps = planSteps(todos);
  const done = steps.filter((todo) => todo.status === "completed").length;
  const parentIds = new Set(todos.filter((todo) => todo.id.includes(".")).map((todo) => todo.id.split(".").slice(0, -1).join(".")));

  return (
    <Box component="section" aria-label={t("plan.title")}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 1 }}>
        <Typography variant="caption" component="h3" sx={{ fontWeight: 600, m: 0 }}>
          {t("plan.title")}
        </Typography>
        <Typography variant="caption" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, color: "text.secondary" })}>
          <span aria-hidden="true">
            {done}/{steps.length}
          </span>
          <Box component="span" sx={visuallyHidden}>{t("plan.progress", { done, total: steps.length })}</Box>
        </Typography>
      </Box>
      <Box component="ol" sx={{ listStyle: "none", m: 0, mt: 0.75, p: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 0.75 }}>
        {todos.map((todo) => {
          const isParent = parentIds.has(todo.id);
          const leaves = isParent ? steps.filter((step) => step.id.startsWith(`${todo.id}.`)) : [];
          return (
            <Box component="li" key={todo.id} data-status={isParent ? "parent" : todo.status} sx={{ pl: depthOf(todo.id) * 2.25 }}>
              <Box sx={{ display: "grid", gridTemplateColumns: isParent ? "minmax(0, 1fr) auto" : "16px minmax(0, 1fr)", gap: 1, alignItems: "start" }}>
                {!isParent && <StepStatus status={todo.status} live={running} />}
                <Typography
                  variant="body2"
                  sx={{
                    minWidth: 0,
                    fontWeight: isParent ? 500 : 400,
                    color: todo.status === "pending" || todo.status === "cancelled" ? "text.secondary" : "text.primary",
                    textDecoration: todo.status === "cancelled" ? "line-through" : "none",
                  }}
                >
                  {todo.content?.trim() || t("plan.step", { id: todo.id })}
                </Typography>
                {isParent && (
                  <Typography variant="caption" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, color: "text.secondary" })}>
                    {leaves.filter((leaf) => leaf.status === "completed").length}/{leaves.length}
                  </Typography>
                )}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
