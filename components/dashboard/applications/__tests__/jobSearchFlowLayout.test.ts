import type { ApplicationStage, ApplicationStatus } from "../../cv-management/types";
import { buildJobSearchFlow } from "../summary/jobSearchFlow";
import { flowLabelWidth, layoutJobSearchFlow, type JobSearchFlowLayout } from "../summary/jobSearchFlowLayout";

const many = (n: number, status: ApplicationStatus, stage: ApplicationStage = "APPLIED") =>
  Array.from({ length: n }, () => ({ status, stage }));

const EVERY_OUTCOME = [
  ...many(9, "APPLIED"),
  ...many(4, "REJECTED", "APPLIED"),
  ...many(1, "WITHDRAWN", "APPLIED"),
  ...many(3, "INTERVIEWING", "INTERVIEWING"),
  ...many(3, "REJECTED", "INTERVIEWING"),
  ...many(1, "WITHDRAWN", "INTERVIEWING"),
  ...many(1, "ACCEPTED", "OFFER"),
  ...many(1, "OFFER", "OFFER"),
  ...many(1, "WITHDRAWN", "OFFER"),
  ...many(1, "REJECTED", "OFFER"),
];

/** Mostly unanswered: the small nodes take the minimum height. */
const SKEWED = [...many(400, "APPLIED"), ...many(1, "REJECTED", "APPLIED"), ...many(1, "ACCEPTED", "OFFER"), ...many(1, "OFFER", "OFFER")];

const SMALL = [...many(2, "APPLIED"), ...many(1, "INTERVIEWING", "INTERVIEWING")];

const SIZE = { width: 800, height: 280 };
const GAP = 18;
const PADDING = 10;

const layoutOf = (applications: { status: ApplicationStatus; stage: ApplicationStage }[], size = SIZE) =>
  layoutJobSearchFlow(buildJobSearchFlow(applications), size);

const byId = (layout: JobSearchFlowLayout) => new Map(layout.nodes.map((placed) => [placed.node.id, placed]));

const height = ({ y0, y1 }: { y0: number; y1: number }) => y1 - y0;

/** Where each label shown ends: clear of the next column's bars, the last column's within the width. */
const expectLabelsClear = (layout: JobSearchFlowLayout, width: number) => {
  const columns = [...new Set(layout.nodes.map(({ node }) => node.column))].sort((a, b) => a - b);
  columns.forEach((column, index) => {
    const next = layout.nodes.find(({ node }) => node.column === columns[index + 1]);
    for (const placed of layout.nodes.filter(({ node, showLabel }) => node.column === column && showLabel)) {
      const end = placed.labelX + flowLabelWidth(placed.node);
      if (next) expect(end).toBeLessThan(next.x0);
      else expect(end).toBeLessThanOrEqual(width + 1e-9);
    }
  });
};

describe("layoutJobSearchFlow", () => {
  it("lays out nothing without nodes", () => {
    expect(layoutJobSearchFlow([], SIZE)).toEqual({ nodes: [], links: [], height: 0, fits: true });
  });

  it("reports the height a small flow needs, its marks moved up to the top padding", () => {
    const small = layoutOf(SMALL);
    const top = Math.min(...small.nodes.map((placed) => placed.y0));
    const bottom = Math.max(...small.nodes.map((placed) => placed.y1));

    // Three applications: a 72px root bar, well under the 260px plot.
    expect(top).toBe(PADDING);
    expect(small.height).toBe(bottom + PADDING);
    expect(small.height).toBeLessThan(SIZE.height / 2);
    for (const link of small.links) {
      expect(Math.min(link.sy0, link.ty0)).toBeGreaterThanOrEqual(PADDING);
      expect(Math.max(link.sy1, link.ty1)).toBeLessThanOrEqual(small.height - PADDING);
    }

    // A flow that fills the plot needs all of it.
    expect(layoutOf(EVERY_OUTCOME).height).toBe(SIZE.height);
  });

  it("spreads the columns that have nodes over the width, leaving the last column's labels room", () => {
    const full = byId(layoutOf(EVERY_OUTCOME));
    expect(full.get("applications")?.x0).toBe(0);
    // "Rescinded 1", the widest label of the last column, ends at the right edge.
    const rescinded = full.get("rescinded")!;
    expect(rescinded.labelX + flowLabelWidth(rescinded.node)).toBeCloseTo(SIZE.width, 6);
    expect(new Set([...full.values()].map((placed) => placed.x0)).size).toBe(4);
    expect([...full.values()].every((placed) => placed.showLabel)).toBe(true);

    // Two columns only: the second one moves to the right edge.
    const small = byId(layoutOf([...many(2, "APPLIED"), ...many(1, "REJECTED")]));
    const noReply = small.get("no-reply")!;
    expect(noReply.labelX + flowLabelWidth(noReply.node)).toBeCloseTo(SIZE.width, 6);
    expect(noReply.x1 - noReply.x0).toBe(10);
  });

  it("keeps every label clear of the next column on a 480px card", () => {
    const layout = layoutOf(EVERY_OUTCOME, { width: 480, height: 280 });

    expect(layout.fits).toBe(true);
    expect(layout.nodes.every((placed) => placed.showLabel)).toBe(true);
    expectLabelsClear(layout, 480);
  });

  it("leaves the labels between the root and the leaves to their tooltips when only the others fit", () => {
    // Interviews is the widest label of its column.
    const applications = [
      ...many(1, "REJECTED", "APPLIED"),
      ...many(30, "INTERVIEWING", "INTERVIEWING"),
      ...many(5, "OFFER", "OFFER"),
    ];
    const narrow = layoutOf(applications, { width: 450, height: 280 });

    expect(narrow.fits).toBe(true);
    expect(narrow.nodes.filter((placed) => !placed.showLabel).map((placed) => placed.node.id)).toEqual([
      "interviews",
      "offers",
    ]);
    expectLabelsClear(narrow, 450);
    // A little wider, every label shows.
    expect(layoutOf(applications, { width: 480, height: 280 }).nodes.every((placed) => placed.showLabel)).toBe(true);
  });

  it("does not fit every outcome on a 300px card, too narrow even for the root's and the leaves' labels", () => {
    expect(layoutOf(EVERY_OUTCOME, { width: 300, height: 280 }).fits).toBe(false);

    // Two columns still fit.
    const twoColumns = layoutOf([...many(2, "APPLIED"), ...many(1, "REJECTED")], { width: 300, height: 280 });
    expect(twoColumns.fits).toBe(true);
    expectLabelsClear(twoColumns, 300);
  });

  it("makes bar heights proportional to the count, on one scale", () => {
    const layout = layoutOf(EVERY_OUTCOME);
    // The smallest bar (one application) is taller than the 3px minimum here.
    const scales = layout.nodes.map((placed) => height(placed) / placed.node.count);

    for (const scale of scales) expect(scale).toBeCloseTo(scales[0], 6);
    // The fullest column fills the plot.
    const column1 = layout.nodes.filter(({ node }) => node.column === 1);
    const used = column1.reduce((total, placed) => total + height(placed), 0) + (column1.length - 1) * GAP;
    expect(used).toBeCloseTo(SIZE.height - 2 * PADDING, 6);
  });

  it("keeps the smallest bars at 3px", () => {
    const placed = byId(layoutOf(SKEWED));

    expect(height(placed.get("rejected-applied")!)).toBe(3);
    expect(height(placed.get("deciding")!)).toBe(3);
    expect(height(placed.get("no-reply")!)).toBeGreaterThan(150);
  });

  it("gives an application at most 24px, so a few do not fill the plot", () => {
    const placed = byId(layoutOf(SMALL));

    expect(height(placed.get("applications")!)).toBe(72);
    expect(height(placed.get("no-reply")!)).toBe(48);
    expect(height(placed.get("interviewing")!)).toBe(24);
  });

  it.each([
    ["every outcome", EVERY_OUTCOME, SIZE],
    ["a skewed search", SKEWED, SIZE],
    ["three applications", SMALL, SIZE],
    ["a narrow, short card", EVERY_OUTCOME, { width: 420, height: 200 }],
  ])("never overlaps two nodes of a column, and keeps them in the plot (%s)", (_label, applications, size) => {
    const layout = layoutOf(applications, size);

    for (const column of [0, 1, 2, 3]) {
      const placed = layout.nodes.filter(({ node }) => node.column === column).sort((a, b) => a.y0 - b.y0);
      for (const node of placed) {
        expect(node.y0).toBeGreaterThanOrEqual(PADDING - 1e-9);
        expect(node.y1).toBeLessThanOrEqual(size.height - PADDING + 1e-9);
        expect(node.labelY).toBe((node.y0 + node.y1) / 2);
      }
      for (let i = 1; i < placed.length; i++) {
        expect(placed[i].y0 - placed[i - 1].y1).toBeGreaterThanOrEqual(GAP - 1e-9);
        // Two labels of a column (12px text) never touch.
        expect(placed[i].labelY - placed[i - 1].labelY).toBeGreaterThanOrEqual(GAP);
      }
    }
  });

  it("centres a group of children on its parent when it fits", () => {
    const placed = byId(layoutOf(EVERY_OUTCOME));
    const offers = placed.get("offers")!;
    const children = ["accepted", "deciding", "declined", "rescinded"].map((id) => placed.get(id as never)!);
    const groupCentre = (children[0].y0 + children[children.length - 1].y1) / 2;

    expect(groupCentre).toBeCloseTo((offers.y0 + offers.y1) / 2, 6);
  });

  it("runs each link from its slice of the parent's right edge to the child's left edge", () => {
    for (const applications of [EVERY_OUTCOME, SKEWED, SMALL]) {
      const layout = layoutOf(applications);
      const placed = byId(layout);
      expect(layout.links).toHaveLength(layout.nodes.length - 1);

      for (const link of layout.links) {
        const parent = placed.get(link.source)!;
        const child = placed.get(link.target)!;
        expect(child.node.parentId).toBe(parent.node.id);
        expect(link.x0).toBe(parent.x1);
        expect(link.x1).toBe(child.x0);
        expect(link.sy0).toBeGreaterThanOrEqual(parent.y0);
        expect(link.sy1).toBeLessThanOrEqual(parent.y1 + 1e-9);
        expect(link.sy1).toBeGreaterThan(link.sy0);
        expect(link.ty0).toBeGreaterThanOrEqual(child.y0);
        expect(link.ty1).toBeLessThanOrEqual(child.y1);
        expect(link.path.startsWith(`M${link.x0},${link.sy0} C`)).toBe(true);
      }
    }
  });

  it("slices a parent in child order, each slice in proportion to its child, with no overlap", () => {
    const layout = layoutOf(EVERY_OUTCOME);
    const placed = byId(layout);
    const fromInterviews = layout.links.filter((link) => link.source === "interviews");
    const interviews = placed.get("interviews")!;

    expect(fromInterviews.map((link) => link.target)).toEqual([
      "interviewing",
      "offers",
      "rejected-interview",
      "withdrawn-interview",
    ]);
    for (let i = 1; i < fromInterviews.length; i++) {
      expect(fromInterviews[i].sy0).toBeGreaterThanOrEqual(fromInterviews[i - 1].sy1);
    }
    // 4 of the 11 interviews go on to offers: the slice and its 1px insets.
    const offers = fromInterviews[1];
    expect(offers.sy1 - offers.sy0 + 2).toBeCloseTo((height(interviews) * 4) / 11, 6);
  });
});
