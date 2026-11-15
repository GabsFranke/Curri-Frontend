"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import { useTheme, type Theme } from "@mui/material/styles";
import type { Application } from "@/lib/api/applications";
import {
  FLOW_DIM_OPACITY,
  FLOW_LABEL_FONT_SIZE,
  FLOW_LINK_OPACITY,
  FLOW_NODE_WIDTH,
  flowToneColor,
} from "@/components/dashboard/applications/summary/flowStyle";
import { buildJobSearchFlow, flowPath, type FlowNodeId } from "@/components/dashboard/applications/summary/jobSearchFlow";
import { layoutJobSearchFlow } from "@/components/dashboard/applications/summary/jobSearchFlowLayout";
import { REDUCED_MOTION, createLoop, ignoreStop, usePrefersReducedMotion, watchVisibility } from "../motion";
import { widgetFrameSx } from "./frame";

/** A sample search: how many applications have each status, at the stage they reached. */
const SAMPLE: [Application["status"], Application["stage"], number][] = [
  ["APPLIED", "APPLIED", 9],
  ["INTERVIEWING", "INTERVIEWING", 3],
  ["REJECTED", "INTERVIEWING", 2],
  ["REJECTED", "APPLIED", 4],
  ["WITHDRAWN", "APPLIED", 1],
];

const SAMPLE_APPLICATIONS = SAMPLE.flatMap(([status, stage, count]) =>
  Array.from({ length: count }, () => ({ status, stage }))
);

/**
 * The chart's own size in SVG units. It scales to fit the widget, so at
 * about 360px wide its labels are the Applications page's 12px; this is the
 * least width at which the sample's labels all fit.
 */
const CHART_WIDTH = 360;

/** What the loop highlights in turn, as hovering a node does on the Applications page; null is the chart at rest. */
const TOUR: (FlowNodeId | null)[] = [null, "interviews", "interviewing", "no-reply"];

const flowSx = (theme: Theme) => {
  const rem = theme.typography.pxToRem;
  const fade = `${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`;
  return {
    ...widgetFrameSx(theme),
    display: "flex",
    flexDirection: "column",
    gap: 1.5,
    [REDUCED_MOTION]: { "& *": { transition: "none !important" } },
    "& .head": { display: "flex", flexDirection: "column", gap: "2px", lineHeight: 1.35 },
    "& .head b": { fontWeight: 600, fontSize: rem(13) },
    "& .head span": { color: "text.secondary", fontSize: rem(12) },
    "& svg": { display: "block", flex: "1 1 0", minHeight: 0, width: "100%", overflow: "visible" },
    "& .flow-bar, & .flow-label": { transition: `opacity ${fade}` },
    "& .flow-link": { transition: `fill-opacity ${fade}` },
  } as const;
};

/**
 * Step 3: the Applications page's job search summary, on a sample search.
 * The chart at rest shows on the first paint; while the widget is in view,
 * it highlights one path after another, and hovering a node or a band
 * highlights its path, as on the Applications page.
 */
export default function FlowWidget() {
  const t = useTranslations("marketing");
  const tApplications = useTranslations("app.applications");
  const { FLOW, LAYOUT } = useMemo(() => {
    const flow = buildJobSearchFlow(SAMPLE_APPLICATIONS, tApplications);
    return {
      FLOW: flow,
      LAYOUT: layoutJobSearchFlow(flow, { width: CHART_WIDTH, height: 180, nodeWidth: FLOW_NODE_WIDTH }),
    };
  }, [tApplications]);
  const TOTAL = FLOW[0]?.count ?? 0;
  const reduced = usePrefersReducedMotion();
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [hoveredId, setHoveredId] = useState<FlowNodeId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (reduced || !root) {
      setStep(0);
      return;
    }
    let visible = false;
    const unwatch = watchVisibility(root, 0.15, (next) => {
      visible = next;
    });
    const loop = createLoop(() => visible);
    const run = async () => {
      for (let next = 0; ; ) {
        await loop.wait(TOUR[next] === null ? 1800 : 2400);
        next = (next + 1) % TOUR.length;
        setStep(next);
      }
    };
    run().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced]);

  const activeId = hoveredId ?? TOUR[step];
  const onPath = flowPath(FLOW, activeId);
  const active = FLOW.find((node) => node.id === activeId);
  const surface = theme.palette.background.paper;

  return (
    <Box ref={rootRef} aria-hidden sx={flowSx}>
      <div className="head">
        <b>{t("landing.widgets.flow.title")}</b>
        <span>
          {active && active.parentId
            ? t("landing.widgets.flow.node", { label: active.fullLabel, count: active.count, total: TOTAL })
            : t("landing.widgets.flow.total", { count: TOTAL })}
        </span>
      </div>
      <svg viewBox={`0 0 ${CHART_WIDTH} ${LAYOUT.height}`} preserveAspectRatio="xMidYMid meet">
        <g>
          {LAYOUT.links.map((link) => {
            const target = FLOW.find((node) => node.id === link.target);
            if (!target) return null;
            const strength = !onPath
              ? FLOW_LINK_OPACITY.rest
              : onPath.has(link.target)
                ? FLOW_LINK_OPACITY.strong
                : FLOW_LINK_OPACITY.dim;
            return (
              <path
                key={link.target}
                className="flow-link"
                d={link.path}
                fill={flowToneColor(theme, target.tone)}
                fillOpacity={strength}
                onMouseEnter={() => setHoveredId(link.target)}
                onMouseLeave={() => setHoveredId(null)}
              />
            );
          })}
        </g>
        <g>
          {LAYOUT.nodes.map(({ node, x0, x1, y0, y1, labelX, labelY, showLabel }) => {
            const dimmed = Boolean(onPath && !onPath.has(node.id));
            return (
              <g
                key={node.id}
                data-testid={`flow-node-${node.id}`}
                data-dimmed={dimmed || undefined}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <rect
                  className="flow-bar"
                  x={x0}
                  y={y0}
                  width={x1 - x0}
                  height={y1 - y0}
                  rx={2}
                  fill={flowToneColor(theme, node.tone)}
                  opacity={dimmed ? FLOW_DIM_OPACITY.bar : 1}
                />
                {showLabel && (
                  <text
                    className="flow-label"
                    opacity={dimmed ? FLOW_DIM_OPACITY.label : 1}
                    x={labelX}
                    y={labelY}
                    dominantBaseline="central"
                    fontSize={FLOW_LABEL_FONT_SIZE}
                    stroke={surface}
                    strokeWidth={4}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    <tspan fill={theme.palette.text.primary} fontWeight={500}>
                      {node.label}
                    </tspan>
                    <tspan dx={5} fill={theme.palette.text.secondary} fontWeight={500} fontFamily={theme.tokens.font.mono}>
                      {node.count}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </Box>
  );
}
