"use client";

import React, { useEffect, useId, useLayoutEffect, useMemo, useState } from "react";
import {
  Box,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import type { Application } from "@/lib/api/applications";
import { panelSx } from "../attention/NeedsAttentionCard";
import {
  buildJobSearchFlow,
  type FlowNodeId,
  type FlowTone,
  type JobSearchFlowNode,
} from "./jobSearchFlow";
import {
  flowLabelWidth,
  layoutJobSearchFlow,
  type FlowLinkLayout,
  type FlowNodeLayout,
} from "./jobSearchFlowLayout";

/** Most height of the chart (the SVG), labels included: a flow that fills the plot. */
export const SUMMARY_CHART_HEIGHT = 250;
/** Least height of the chart: a small flow (a few applications) is as tall as it needs, but not less. */
export const SUMMARY_CHART_MIN_HEIGHT = 140;

/** localStorage key of the collapsed summary, per viewer ("1" when collapsed). */
export const SUMMARY_COLLAPSED_KEY = "curri_applications_summary_collapsed";

/** Width of a node's bar. */
const NODE_WIDTH = 8;
/** Link washes: at rest, on the hovered or selected path, and off it. */
const LINK_OPACITY = { rest: 0.38, strong: 0.62, dim: 0.1 } as const;
/** Opacity of the bars and of the labels off the hovered or selected path (labels stay readable). */
const DIM_OPACITY = { bar: 0.3, label: 0.5 } as const;
const LABEL_FONT_SIZE = 12;
/** The smallest hit area of a node, around its bar. */
const MIN_HIT = 24;

type SummaryView = "chart" | "table";

export interface JobSearchSummaryProps {
  /** The applications in scope (the toolbar's filters applied, not the chart's own). */
  applications: readonly Pick<Application, "status" | "stage">[];
  /** The node that filters the board, or null for all applications. */
  selectedNodeId: FlowNodeId | null;
  /** A node was chosen as the board filter; null clears the filter (the selected node again, or Applications). */
  onSelectNode: (id: FlowNodeId | null) => void;
  /** What the applications are, under the title, while a filter narrows them ("Applications sent with Main CV"). */
  caption?: string;
  /** The line shown instead of the chart when there are no applications. */
  emptyMessage?: string;
}

/**
 * A node's solid colour from the palette roles: the status colour's text
 * shade, which reads at 4.5:1 on the card in every theme (so the bar keeps
 * well over 3:1); muted text for an outcome without a status colour.
 */
const toneColor = (theme: Theme, tone: FlowTone): string =>
  tone === "default" ? theme.palette.text.secondary : theme.palette[tone].text;

const applicationCount = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "application" : "applications"}`;

/** "38%", or "<1%" for a share that rounds to nothing. */
const share = (count: number, total: number) => {
  const percent = total > 0 ? Math.round((count / total) * 100) : 0;
  return percent === 0 && count > 0 ? "<1%" : `${percent}%`;
};

interface NodeFacts {
  node: JobSearchFlowNode;
  /** "13% of all", and from the second split on "38% of interviews". */
  shares: string[];
  /** The tooltip as one line, for the node's accessible name. */
  description: string;
}

function nodeFacts(node: JobSearchFlowNode, total: number, parent: JobSearchFlowNode | undefined): NodeFacts {
  const shares: string[] = [];
  if (node.column > 0) shares.push(`${share(node.count, total)} of all`);
  if (node.column > 1 && parent) shares.push(`${share(node.count, parent.count)} of ${parent.label.toLowerCase()}`);
  return { node, shares, description: [`${node.fullLabel}: ${applicationCount(node.count)}`, ...shares].join(", ") };
}

/** Tooltip body: the count leads, the outcome and the shares follow. */
function NodeTooltip({ facts, color }: { facts: NodeFacts; color: string }) {
  return (
    <Box sx={{ py: 0.25 }}>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
        {applicationCount(facts.node.count)}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        <Box component="span" aria-hidden sx={{ width: 10, height: 2, borderRadius: 1, bgcolor: color, flexShrink: 0 }} />
        <Typography component="span" variant="caption">
          {facts.node.fullLabel}
        </Typography>
      </Box>
      {facts.shares.length > 0 && (
        <Typography component="div" variant="caption" sx={{ opacity: 0.8 }}>
          {facts.shares.join(" · ")}
        </Typography>
      )}
    </Box>
  );
}

/** The width of the element, kept up to date (0 until measured). */
function useMeasuredWidth(element: HTMLElement | null): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!element) return;
    setWidth(Math.floor(element.clientWidth));
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

const readCollapsed = (): boolean => {
  try {
    return window.localStorage.getItem(SUMMARY_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
};

const writeCollapsed = (collapsed: boolean) => {
  try {
    window.localStorage.setItem(SUMMARY_COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    // Storage blocked: the summary still collapses, only for this visit.
  }
};

const isFocusVisible = (element: Element) => {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
};

/**
 * JobSearchSummary Component
 *
 * Where the user's applications went, as a flow from all applications to
 * each outcome (`buildJobSearchFlow`), in the page's summary panel with a
 * Chart / Table segment and a collapse button (collapsed is remembered per
 * viewer, and keeps only the header); the caption says what the applications
 * are while a filter narrows them.
 *
 * Chart: one 8px bar per outcome, its height proportional to its count,
 * labelled on its right (the outcome, then its count in mono); translucent
 * bands in the outcome's colour carry each split, and every highlight and
 * dim fades. Hovering a node or a band, or focusing
 * a node, shows a tooltip (count, outcome, share of all, and from the second
 * split on the share of its parent) and keeps that node's path (where its
 * applications came from and went) strong while the rest dims; the selected
 * node does the same while nothing is hovered.
 * Nodes are buttons: a click, Enter or Space selects one as the board
 * filter (again clears it; Applications always clears it). On a narrow card
 * the labels between the root and the leaves show in their tooltips only;
 * narrower still, the card shows the table. Table: the same outcomes, each
 * under the one it came from, with their counts and shares.
 */
export default function JobSearchSummary({
  applications,
  selectedNodeId,
  onSelectNode,
  caption,
  emptyMessage = "No applications to show yet.",
}: JobSearchSummaryProps) {
  const theme = useTheme();
  const titleId = useId();
  const contentId = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [view, setView] = useState<SummaryView>("chart");
  const [contentElement, setContentElement] = useState<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<FlowNodeId | null>(null);
  const [focusedId, setFocusedId] = useState<FlowNodeId | null>(null);
  const width = useMeasuredWidth(contentElement);

  // Read after mount: the server renders it expanded.
  useEffect(() => setCollapsed(readCollapsed()), []);

  const toggleCollapsed = () => {
    setCollapsed(!collapsed);
    writeCollapsed(!collapsed);
  };

  const flow = useMemo(() => buildJobSearchFlow(applications), [applications]);
  const total = flow.find((node) => node.parentId === null)?.count ?? 0;
  const facts = useMemo(() => {
    const byId = new Map(flow.map((node) => [node.id, node]));
    return new Map(
      flow.map((node) => [node.id, nodeFacts(node, total, node.parentId ? byId.get(node.parentId) : undefined)])
    );
  }, [flow, total]);
  // The table's rows as a tree: each node, then its children (the flow is in column order).
  const treeOrder = useMemo(() => {
    const childrenOf = (id: FlowNodeId | null) => flow.filter((node) => node.parentId === id);
    const walk = (node: JobSearchFlowNode): JobSearchFlowNode[] => [node, ...childrenOf(node.id).flatMap(walk)];
    return childrenOf(null).flatMap(walk);
  }, [flow]);
  const layout = useMemo(
    () => (width > 0 ? layoutJobSearchFlow(flow, { width, height: SUMMARY_CHART_HEIGHT, nodeWidth: NODE_WIDTH }) : null),
    [flow, width]
  );
  // Too narrow for the chart's labels: the table instead.
  const chartFits = layout?.fits ?? true;
  // As tall as the flow needs, within the limits; a flow shorter than the minimum sits in its middle.
  const chartHeight = layout ? Math.max(SUMMARY_CHART_MIN_HEIGHT, layout.height) : SUMMARY_CHART_HEIGHT;
  const chartOffset = layout ? (chartHeight - layout.height) / 2 : 0;

  // The path through the active node: its ancestors, itself and everything that flows on from it.
  const activeId = hoveredId ?? focusedId ?? selectedNodeId;
  const onPath = useMemo(() => {
    const active = activeId ? facts.get(activeId)?.node : undefined;
    if (!active) return null;
    const ids = new Set<FlowNodeId>();
    for (let id: FlowNodeId | null = active.id; id; id = facts.get(id)?.node.parentId ?? null) ids.add(id);
    // The flow is in column order: a node's parent is on the path before the node is looked at.
    for (const node of flow) {
      if (node.column > active.column && node.parentId && ids.has(node.parentId)) ids.add(node.id);
    }
    return ids;
  }, [activeId, facts, flow]);

  const select = (id: FlowNodeId) => {
    const isRoot = facts.get(id)?.node.parentId === null;
    onSelectNode(isRoot || selectedNodeId === id ? null : id);
  };

  const surface = theme.palette.background.paper;
  const fade = `${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`;
  const hasData = total > 0;

  const renderLink = (link: FlowLinkLayout) => {
    const target = facts.get(link.target);
    if (!target) return null;
    const color = toneColor(theme, target.node.tone);
    const strength = !onPath ? LINK_OPACITY.rest : onPath.has(link.target) ? LINK_OPACITY.strong : LINK_OPACITY.dim;
    return (
      <Tooltip
        key={`${link.source}-${link.target}`}
        title={<NodeTooltip facts={target} color={color} />}
        followCursor
        describeChild
      >
        <path
          d={link.path}
          fill={color}
          fillOpacity={strength}
          onMouseEnter={() => setHoveredId(link.target)}
          onMouseLeave={() => setHoveredId(null)}
          className="flow-link"
          data-testid={`flow-link-${link.target}`}
          aria-hidden
        />
      </Tooltip>
    );
  };

  const renderNode = ({ node, x0, x1, y0, y1, labelX, labelY, showLabel }: FlowNodeLayout) => {
    const nodeFact = facts.get(node.id);
    if (!nodeFact) return null;
    const color = toneColor(theme, node.tone);
    const isRoot = node.parentId === null;
    const selected = selectedNodeId === node.id && !isRoot;
    const dimmed = Boolean(onPath && !onPath.has(node.id));
    const count = node.count.toLocaleString("en-US");
    const centre = (y0 + y1) / 2;
    const hitTop = Math.min(y0, centre - MIN_HIT / 2);
    const hitBottom = Math.max(y1, centre + MIN_HIT / 2);
    const hitRight = showLabel ? labelX + flowLabelWidth(node) : x1 + 7;
    return (
      <Tooltip
        key={node.id}
        title={<NodeTooltip facts={nodeFact} color={color} />}
        // On keyboard focus the tooltip sits by the node; with a pointer it follows the cursor.
        followCursor={focusedId !== node.id}
        placement={focusedId === node.id ? "right" : "bottom"}
      >
        <g
          role="button"
          tabIndex={0}
          aria-label={nodeFact.description}
          aria-pressed={isRoot ? undefined : selected}
          // The tooltip repeats the name: no second label from it.
          aria-labelledby={undefined}
          className="flow-node"
          data-testid={`flow-node-${node.id}`}
          data-dimmed={dimmed || undefined}
          onClick={() => select(node.id)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            select(node.id);
          }}
          onMouseEnter={() => setHoveredId(node.id)}
          onMouseLeave={() => setHoveredId(null)}
          onFocus={(event) => setFocusedId(isFocusVisible(event.currentTarget) ? node.id : null)}
          onBlur={() => setFocusedId(null)}
        >
          <rect x={x0 - 7} y={hitTop} width={hitRight - x0 + 7} height={hitBottom - hitTop} fill="transparent" />
          <rect
            className="flow-node-ring"
            x={x0 - 3}
            y={y0 - 3}
            width={x1 - x0 + 6}
            height={y1 - y0 + 6}
            rx={4}
            fill="none"
            strokeWidth={2}
            stroke={theme.palette.text.primary}
            strokeOpacity={selected ? 1 : 0}
            data-selected={selected || undefined}
          />
          <rect
            className="flow-node-bar"
            x={x0}
            y={y0}
            width={x1 - x0}
            height={y1 - y0}
            rx={2}
            fill={color}
            opacity={dimmed ? DIM_OPACITY.bar : 1}
          />
          {showLabel && (
            <text
              className="flow-node-label"
              opacity={dimmed ? DIM_OPACITY.label : 1}
              x={labelX}
              y={labelY}
              dominantBaseline="central"
              fontSize={LABEL_FONT_SIZE}
              stroke={surface}
              strokeWidth={4}
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              <tspan fill={theme.palette.text.primary} fontWeight={500}>
                {node.label}
              </tspan>
              <tspan dx={5} fill={theme.palette.text.secondary} fontWeight={500} fontFamily={theme.tokens.font.mono}>
                {count}
              </tspan>
            </text>
          )}
        </g>
      </Tooltip>
    );
  };

  const chart = layout && (
    <svg
      width={width}
      height={chartHeight}
      role="group"
      aria-labelledby={titleId}
      style={{ display: "block", overflow: "visible", fontFamily: "inherit" }}
    >
      <g transform={chartOffset > 0 ? `translate(0 ${chartOffset})` : undefined}>
        <g>{layout.links.map(renderLink)}</g>
        <g>{layout.nodes.map(renderNode)}</g>
      </g>
    </svg>
  );

  const table = (
    <Table
      size="small"
      aria-labelledby={titleId}
      sx={{
        "& .MuiTableCell-root": { px: 0.5, py: 0.875, borderColor: "divider" },
        "& .MuiTableCell-head": { typography: "caption", fontWeight: 600, color: "text.secondary" },
      }}
    >
      <TableHead>
        <TableRow>
          <TableCell>Outcome</TableCell>
          <TableCell align="right">Applications</TableCell>
          <TableCell align="right">Share of all</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {treeOrder.map((node) => (
          <TableRow key={node.id} selected={node.id === selectedNodeId}>
            <TableCell>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, pl: node.column * 2 }}>
                <Box
                  component="span"
                  aria-hidden
                  sx={{ width: 10, height: 10, borderRadius: 0.5, flexShrink: 0, bgcolor: toneColor(theme, node.tone) }}
                />
                {node.fullLabel}
              </Box>
            </TableCell>
            <TableCell align="right" sx={{ fontFamily: theme.tokens.font.mono, fontVariantNumeric: "tabular-nums" }}>
              {node.count.toLocaleString("en-US")}
            </TableCell>
            <TableCell align="right" sx={{ fontFamily: theme.tokens.font.mono, fontVariantNumeric: "tabular-nums" }}>
              {share(node.count, total)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      // Collapsed, the panel is as tall as its header, not as its row.
      sx={[panelSx, { display: "flex", flexDirection: "column", alignSelf: collapsed ? "start" : undefined }]}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 32 }}>
        <Typography
          id={titleId}
          component="h2"
          variant="subtitle1"
          sx={{ flex: 1, minWidth: 0, fontWeight: 600, lineHeight: 1.4 }}
        >
          Job search summary
        </Typography>
        {!collapsed && hasData && chartFits && (
          <ToggleButtonGroup
            exclusive
            size="small"
            value={view}
            onChange={(_event, value: SummaryView | null) => value && setView(value)}
            aria-label="Show the summary as"
            sx={{
              flexShrink: 0,
              p: 0.375,
              gap: 0.25,
              borderRadius: `${theme.tokens.radius.md - 1}px`,
              border: 1,
              borderColor: "divider",
              bgcolor: "background.default",
              "& .MuiToggleButton-root": {
                textTransform: "none",
                minHeight: 28,
                px: 1.25,
                py: 0.25,
                border: 0,
                borderRadius: `${theme.tokens.radius.sm}px !important`,
                typography: "caption",
                fontWeight: 500,
                // The chosen view reads strongest (the theme's default action colour is brighter than its text in some dark themes).
                color: "text.secondary",
                transition: `background-color ${fade}, color ${fade}`,
                "&.Mui-selected, &.Mui-selected:hover": {
                  color: "text.primary",
                  bgcolor: "background.alternate",
                  boxShadow: `0 0 0 1px ${theme.palette.divider}`,
                },
              },
            }}
          >
            <ToggleButton value="chart">Chart</ToggleButton>
            <ToggleButton value="table">Table</ToggleButton>
          </ToggleButtonGroup>
        )}
        <Tooltip title={collapsed ? "Expand" : "Collapse"} describeChild>
          <IconButton
            size="small"
            aria-label="Job search summary"
            aria-expanded={!collapsed}
            aria-controls={contentId}
            onClick={toggleCollapsed}
            sx={{ color: "text.secondary", flexShrink: 0, mr: -0.5 }}
          >
            <ExpandMoreIcon
              fontSize="small"
              sx={{
                transition: `transform ${fade}`,
                transform: collapsed ? "rotate(-90deg)" : "none",
                "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              }}
            />
          </IconButton>
        </Tooltip>
      </Box>
      {caption && (
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {caption}
        </Typography>
      )}

      {!collapsed && (
        <Box
          ref={setContentElement}
          id={contentId}
          sx={{ mt: 1.5, flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}
        >
          {!hasData ? (
            <Typography variant="body2" color="text.secondary">
              {emptyMessage}
            </Typography>
          ) : view === "table" || !chartFits ? (
            table
          ) : (
            <Box
              sx={{
                height: chartHeight,
                "& .flow-node": { cursor: "pointer", outline: "none" },
                "& .flow-node-bar, & .flow-node-label": { transition: `opacity ${fade}` },
                "& .flow-node-ring": { transition: `stroke-opacity ${fade}` },
                "& .flow-link": { transition: `fill-opacity ${fade}` },
                "& .flow-node:focus-visible .flow-node-ring": { stroke: theme.palette.primary.main, strokeOpacity: 1 },
                "@media (prefers-reduced-motion: reduce)": {
                  "& .flow-node-bar, & .flow-node-label, & .flow-node-ring, & .flow-link": { transition: "none" },
                },
              }}
            >
              {chart}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
