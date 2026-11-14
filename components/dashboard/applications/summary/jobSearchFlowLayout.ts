import type { FlowNodeId, JobSearchFlowNode } from "./jobSearchFlow";

/**
 * Where the job search flow's marks go: a Sankey for a tree. Pure, in SVG
 * user units (px), so it can be tested without a browser.
 */

export interface FlowLayoutOptions {
  width: number;
  height: number;
  /** Width of a node's bar. */
  nodeWidth?: number;
  /** Space between two nodes of a column (room for both labels). */
  nodeGap?: number;
  /** A node of one application stays visible. */
  minNodeHeight?: number;
  /** At most this many px per application, so a handful of applications does not fill the plot. */
  maxScale?: number;
  /** Room above and below the plot, so the labels of the top and bottom nodes fit. */
  paddingY?: number;
  /** Surface gap between two links that leave a node next to each other. */
  linkGap?: number;
}

export interface FlowNodeLayout {
  node: JobSearchFlowNode;
  /** The bar: left, right, top, bottom. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Where its label starts (left, vertical centre), right of the bar. */
  labelX: number;
  labelY: number;
  /** Its label shows beside the bar; false on a narrow card, where only its tooltip says it. */
  showLabel: boolean;
}

export interface FlowLinkLayout {
  source: FlowNodeId;
  target: FlowNodeId;
  /** The parent's right edge and the child's left edge. */
  x0: number;
  x1: number;
  /** The band's top and bottom at the parent (its slice) and at the child. */
  sy0: number;
  sy1: number;
  ty0: number;
  ty1: number;
  /** SVG path of the band: cubic curves on both edges. */
  path: string;
}

export interface JobSearchFlowLayout {
  nodes: FlowNodeLayout[];
  links: FlowLinkLayout[];
  /**
   * The height the flow needs, padding included: the given height when the
   * flow fills the plot, less when a few applications draw a small one (its
   * marks then start at the top padding). 0 without nodes.
   */
  height: number;
  /**
   * Every label shown keeps clear of the next column, and the last column's
   * of the right edge. False when the width is too small for that even with
   * the labels between the root and the leaves left to their tooltips: the
   * flow is better read as a table there.
   */
  fits: boolean;
}

const LABEL_OFFSET = 6;
/** Rough width of a label character (12px text). */
const LABEL_CHAR_WIDTH = 7;
/** Least room between the end of a label and the next column's bars. */
const LABEL_CLEARANCE = 8;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Roughly how wide a node's label is: its outcome, then its count ("Interviews 12"). */
export const flowLabelWidth = ({ label, count }: Pick<JobSearchFlowNode, "label" | "count">): number => {
  // The count's digits and the separators a locale puts between its thousands.
  const digits = String(count).length;
  return (label.length + 1 + digits + Math.floor((digits - 1) / 3)) * LABEL_CHAR_WIDTH;
};

/**
 * The largest scale (px per application) at which a column's bars, each at
 * least `minHeight`, fit `room`: bars that would be thinner take the minimum
 * (the smallest counts first) and the others share what is left.
 */
function columnScale(column: JobSearchFlowNode[], room: number, minHeight: number): number {
  const counts = column.map((node) => node.count).sort((a, b) => a - b);
  let rest = sum(counts);
  for (let pinned = 0; pinned < counts.length; pinned++) {
    const scale = (room - pinned * minHeight) / rest;
    if (counts[pinned] * scale >= minHeight) return scale;
    rest -= counts[pinned];
  }
  return 0;
}

/** A band from a parent's slice to a child's left edge. */
export function flowLinkPath({ x0, x1, sy0, sy1, ty0, ty1 }: Omit<FlowLinkLayout, "source" | "target" | "path">): string {
  const xm = (x0 + x1) / 2;
  return [
    `M${x0},${sy0}`,
    `C${xm},${sy0} ${xm},${ty0} ${x1},${ty0}`,
    `L${x1},${ty1}`,
    `C${xm},${ty1} ${xm},${sy1} ${x0},${sy1}`,
    "Z",
  ].join(" ");
}

/**
 * Lays the flow out: only the columns that have nodes, spread over the width
 * minus the room the last column's labels take on the right. Each column is
 * at least as far from the next as its widest label needs, and the columns
 * share the rest evenly; when that does not fit, the labels between the root
 * and the leaves (Interviews, Offers) are left to their tooltips, and when
 * even that does not fit, the layout says so (`fits`). Bar heights are
 * proportional to the count on one scale (at least `minNodeHeight`, at most
 * `maxScale` px per application); each parent's children as a group, centred
 * on the parent, then kept inside the plot and clear of the column's other
 * groups. The parent's right edge is sliced in child order, one slice per
 * child, and each link runs from its slice to the child's left edge. A flow
 * shorter than the plot moves up to the top padding and reports the height
 * it uses (`height`), so the chart can be as tall as its content.
 */
export function layoutJobSearchFlow(
  nodes: readonly JobSearchFlowNode[],
  {
    width,
    height,
    nodeWidth = 10,
    nodeGap = 18,
    minNodeHeight = 3,
    maxScale = 24,
    paddingY = 10,
    linkGap = 2,
  }: FlowLayoutOptions
): JobSearchFlowLayout {
  if (nodes.length === 0) return { nodes: [], links: [], height: 0, fits: true };

  const columnNumbers = [...new Set(nodes.map((node) => node.column))].sort((a, b) => a - b);
  const columns = columnNumbers.map((column) => nodes.filter((node) => node.column === column));
  const plotTop = paddingY;
  const plotHeight = Math.max(0, height - 2 * paddingY);
  const plotBottom = plotTop + plotHeight;

  // The room right of a column's bars that its labels take (those `shown`).
  const labelRoom = (column: JobSearchFlowNode[], shown: (node: JobSearchFlowNode) => boolean) =>
    LABEL_OFFSET + Math.max(0, ...column.filter(shown).map(flowLabelWidth));
  const gapCount = columns.length - 1;
  // From the first column's left edge to the last one's: the last column's labels end at the right edge.
  const span = Math.max(0, width - labelRoom(columns[gapCount], () => true) - nodeWidth);
  const leastGaps = (shown: (node: JobSearchFlowNode) => boolean) =>
    columns.slice(0, gapCount).map((column) => nodeWidth + labelRoom(column, shown) + LABEL_CLEARANCE);
  const parents = new Set(nodes.map((node) => node.parentId));
  const isBetween = (node: JobSearchFlowNode) => node.parentId !== null && parents.has(node.id);
  const allLabels = sum(leastGaps(() => true)) <= span;
  const showLabel = (node: JobSearchFlowNode) => allLabels || !isBetween(node);
  const least = leastGaps(showLabel);
  const fits = sum(least) <= span;
  // Each gap gets what its labels need and an even share of the rest (even gaps when they do not fit).
  const gaps = fits
    ? least.map((gap) => gap + (span - sum(least)) / gapCount)
    : least.map(() => span / gapCount);
  const columnX = gaps.reduce((xs, gap) => [...xs, xs[xs.length - 1] + gap], [0]);
  // One scale for every column: the one that fits the fullest column.
  const scale = Math.max(
    0,
    Math.min(
      maxScale,
      ...columns.map((column) => columnScale(column, plotHeight - (column.length - 1) * nodeGap, minNodeHeight))
    )
  );
  const barHeight = (node: JobSearchFlowNode) => Math.max(minNodeHeight, node.count * scale);

  const placed = new Map<FlowNodeId, FlowNodeLayout>();
  const place = (node: JobSearchFlowNode, x0: number, y0: number) => {
    const y1 = y0 + barHeight(node);
    placed.set(node.id, {
      node,
      x0,
      x1: x0 + nodeWidth,
      y0,
      y1,
      labelX: x0 + nodeWidth + LABEL_OFFSET,
      labelY: (y0 + y1) / 2,
      showLabel: showLabel(node),
    });
  };

  columns.forEach((column, index) => {
    const x0 = columnX[index];
    // One group per parent, in the column's order; roots (and orphans) group around the plot's centre.
    const groups = new Map<FlowNodeId | null, JobSearchFlowNode[]>();
    for (const node of column) {
      const key = node.parentId !== null && placed.has(node.parentId) ? node.parentId : null;
      groups.set(key, [...(groups.get(key) ?? []), node]);
    }
    const stacks = [...groups.entries()].map(([parentId, members]) => {
      const size = sum(members.map(barHeight)) + (members.length - 1) * nodeGap;
      const parent = parentId !== null ? placed.get(parentId) : undefined;
      const centre = parent ? (parent.y0 + parent.y1) / 2 : plotTop + plotHeight / 2;
      const top = Math.min(Math.max(centre - size / 2, plotTop), plotBottom - size);
      return { members, size, top };
    });

    // Groups keep clear of each other: pushed down in order, then back up from the bottom.
    stacks.sort((a, b) => a.top - b.top);
    for (let i = 1; i < stacks.length; i++) {
      stacks[i].top = Math.max(stacks[i].top, stacks[i - 1].top + stacks[i - 1].size + nodeGap);
    }
    for (let i = stacks.length - 1; i >= 0; i--) {
      const limit = i === stacks.length - 1 ? plotBottom : stacks[i + 1].top - nodeGap;
      stacks[i].top = Math.min(stacks[i].top, limit - stacks[i].size);
    }

    for (const { members, top } of stacks) {
      let y = top;
      for (const node of members) {
        place(node, x0, y);
        y += barHeight(node) + nodeGap;
      }
    }
  });

  // A flow shorter than the plot (a few applications) moves up to the top padding.
  const shift = Math.min(...[...placed.values()].map((layout) => layout.y0)) - plotTop;
  const bottom = Math.max(...[...placed.values()].map((layout) => layout.y1)) - shift;
  if (shift > 0) {
    for (const layout of placed.values()) {
      layout.y0 -= shift;
      layout.y1 -= shift;
      layout.labelY -= shift;
    }
  }

  const links: FlowLinkLayout[] = [];
  for (const parent of placed.values()) {
    let cursor = parent.y0;
    for (const child of nodes.filter((node) => node.parentId === parent.node.id)) {
      const target = placed.get(child.id);
      if (!target) continue;
      const slice = ((parent.y1 - parent.y0) * child.count) / parent.node.count;
      // Bands that leave the bar side by side are kept apart by a surface gap, when thick enough to spare it.
      const inset = slice > 2 * linkGap ? linkGap / 2 : 0;
      const targetInset = target.y1 - target.y0 > 2 * linkGap ? linkGap / 2 : 0;
      const band = {
        x0: parent.x1,
        x1: target.x0,
        sy0: cursor + inset,
        sy1: cursor + slice - inset,
        ty0: target.y0 + targetInset,
        ty1: target.y1 - targetInset,
      };
      links.push({ source: parent.node.id, target: child.id, ...band, path: flowLinkPath(band) });
      cursor += slice;
    }
  }

  return {
    nodes: nodes.flatMap((node) => placed.get(node.id) ?? []),
    links,
    height: Math.min(height, bottom + paddingY),
    fits,
  };
}
