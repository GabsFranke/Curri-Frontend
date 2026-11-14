"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import Box from "@mui/material/Box";
import ChatTurn from "@/components/dashboard/chat/components/turn/ChatTurn";
import { buildTurns } from "@/components/dashboard/chat/components/turn/turnModel";
import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { startFreeHref } from "@/components/public";
import { FitWidth, tourFrameSx } from "./parts";

/** The chat panel's width in the workspace with a little more room for the answer. */
const CHAT_WIDTH = 440;

const AT = "2026-11-01T10:00:00.000Z";
const TOOL = "update_experience_data_tool";
const CALL_ID = "coaching-call-1";
const STEP = "Adding a result to your Northside Clinic entry";

const message = (id: string, role: ChatMessage["role"], content: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  role,
  content,
  timestamp: AT,
  agent_type: role === "USER" ? null : "curri",
  metadata: null,
  ...extra,
});

/**
 * The conversation as saved rows: two turns, the second with the profile edit
 * as a tool call and its result, so the chat draws its own work line and its
 * "Your profile" result card for it.
 */
const ROWS: ChatMessage[] = [
  message("u1", "USER", "My Northside Clinic entry feels thin. What would make it stronger?"),
  message("a1", "AGENT", "A result would help. Did your tests ever catch a problem before release?", {
    metadata: { key: "coaching-a1", type: "agent_response", call_id: "coaching-call-0" },
  }),
  message("u2", "USER", "The Jest suite caught a double-booking bug a week before launch."),
  message("t1", "TOOL_CALL", `Using tool: ${TOOL}`, {
    metadata: {
      key: "coaching-tool",
      type: "tool_call",
      call_id: CALL_ID,
      tool_name: TOOL,
      tool_input: {},
      tool_call_id: "coaching-tool",
      user_facing_msg: STEP,
    },
  }),
  message("r1", "TOOL_RESULT", "Experience item updated successfully", {
    elapsed_time: 4,
    metadata: {
      key: "coaching-tool",
      type: "tool_result",
      status: "ok",
      call_id: CALL_ID,
      tool_name: TOOL,
      tool_output: "Experience item updated successfully",
      tool_call_id: "coaching-tool",
    },
  }),
  message(
    "a2",
    "AGENT",
    "I added it to your Northside Clinic entry: Wrote the Jest suite for the booking flow, which caught a double-booking bug a week before launch.",
    { metadata: { key: "coaching-a2", type: "agent_response", call_id: "coaching-call-2" } }
  ),
];

const animateRow = () => false;

/**
 * A short coaching conversation drawn with the chat's own `ChatTurn`: Curri
 * asks for a result, and writes the answer into the profile (the work line
 * and the result card are the chat's). A recording of fixed rows: nothing is
 * requested, and the card's link goes to sign-up. Drawn at the chat's width
 * and scaled down on phones.
 */
export default function CoachingVisual() {
  const locale = useLocale();
  const turns = useMemo(
    () =>
      buildTurns(ROWS, { lastTurnRunning: false }).map((turn) => ({
        ...turn,
        results: turn.results.map((card) => ({ ...card, href: startFreeHref(locale) })),
      })),
    [locale]
  );

  return (
    <Box sx={(theme) => ({ ...tourFrameSx(theme), display: "flex", alignItems: "center" })}>
      <FitWidth width={CHAT_WIDTH}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          {turns.map((turn, index) => (
            <ChatTurn key={`turn-${index}`} turn={turn} plan={null} streamState="idle" animateRow={animateRow} />
          ))}
        </Box>
      </FitWidth>
    </Box>
  );
}
