import type { Application } from "@/lib/api/applications";
import { nextApplicationStage } from "@/lib/applications/applicationStage";
import type { ApplicationStage } from "../../cv-management/types";
import type { ApplicationStatusColor } from "../applicationStatus";
import type { ApplicationsT } from "../applicationsT";

/**
 * The job search as a flow, from all applications to where each one is:
 *
 * ```
 * Applications ─┬─ No reply yet
 *               ├─ Interviews ─┬─ Interviewing
 *               │              ├─ Offers ─┬─ Accepted
 *               │              │          ├─ Deciding
 *               │              │          ├─ Declined
 *               │              │          └─ Rescinded
 *               │              ├─ Rejected (after interviews)
 *               │              └─ Withdrawn (after interviews)
 *               ├─ Rejected (after applying)
 *               └─ Withdrawn (after applying)
 * ```
 *
 * A parent's children split it: every application is in exactly one child.
 * Pure, so the chart, its table and the board's chart filter agree.
 */

export type FlowNodeId =
  | "applications"
  | "no-reply"
  | "interviews"
  | "rejected-applied"
  | "withdrawn-applied"
  | "interviewing"
  | "offers"
  | "rejected-interview"
  | "withdrawn-interview"
  | "accepted"
  | "deciding"
  | "declined"
  | "rescinded";

/** A node's colour: the app's status colours ("default" is the neutral grey), or primary for all applications. */
export type FlowTone = "primary" | ApplicationStatusColor;

export interface JobSearchFlowNode {
  id: FlowNodeId;
  /** Short, for the chart ("Rejected"), in English: the Applications page names a node with `flowNodeLabel`. */
  label: string;
  /** Says where it sits without the chart ("Rejected after interviews"), in English: see `flowNodeFullLabel`. */
  fullLabel: string;
  count: number;
  /** 0 for all applications, 1 to 3 down the flow. */
  column: number;
  parentId: FlowNodeId | null;
  tone: FlowTone;
}

type ApplicationStatusAndStage = Pick<Application, "status" | "stage">;

interface FlowNodeSpec extends Omit<JobSearchFlowNode, "count"> {
  matches: (status: Application["status"], stage: ApplicationStage) => boolean;
}

/** The tree in flow order: by column, each column in its parents' order. */
const FLOW: FlowNodeSpec[] = [
  {
    id: "applications", label: "Applications", fullLabel: "Applications",
    column: 0, parentId: null, tone: "primary",
    matches: () => true,
  },

  {
    id: "no-reply", label: "No reply yet", fullLabel: "No reply yet",
    column: 1, parentId: "applications", tone: "warning",
    matches: (status) => status === "APPLIED",
  },
  {
    id: "interviews", label: "Interviews", fullLabel: "Interviews",
    column: 1, parentId: "applications", tone: "success",
    matches: (_status, stage) => stage === "INTERVIEWING" || stage === "OFFER",
  },
  {
    id: "rejected-applied", label: "Rejected", fullLabel: "Rejected after applying",
    column: 1, parentId: "applications", tone: "error",
    matches: (status, stage) => status === "REJECTED" && stage === "APPLIED",
  },
  {
    id: "withdrawn-applied", label: "Withdrawn", fullLabel: "Withdrawn after applying",
    column: 1, parentId: "applications", tone: "default",
    matches: (status, stage) => status === "WITHDRAWN" && stage === "APPLIED",
  },

  {
    id: "interviewing", label: "Interviewing", fullLabel: "Interviewing",
    column: 2, parentId: "interviews", tone: "success",
    matches: (status) => status === "INTERVIEWING",
  },
  {
    id: "offers", label: "Offers", fullLabel: "Offers",
    column: 2, parentId: "interviews", tone: "info",
    matches: (_status, stage) => stage === "OFFER",
  },
  {
    id: "rejected-interview", label: "Rejected", fullLabel: "Rejected after interviews",
    column: 2, parentId: "interviews", tone: "error",
    matches: (status, stage) => status === "REJECTED" && stage === "INTERVIEWING",
  },
  {
    id: "withdrawn-interview", label: "Withdrawn", fullLabel: "Withdrawn after interviews",
    column: 2, parentId: "interviews", tone: "default",
    matches: (status, stage) => status === "WITHDRAWN" && stage === "INTERVIEWING",
  },

  {
    id: "accepted", label: "Accepted", fullLabel: "Accepted",
    column: 3, parentId: "offers", tone: "success",
    matches: (status) => status === "ACCEPTED",
  },
  {
    id: "deciding", label: "Deciding", fullLabel: "Offer received, not decided",
    column: 3, parentId: "offers", tone: "info",
    matches: (status) => status === "OFFER",
  },
  {
    id: "declined", label: "Declined", fullLabel: "Declined an offer",
    column: 3, parentId: "offers", tone: "default",
    matches: (status, stage) => status === "WITHDRAWN" && stage === "OFFER",
  },
  {
    id: "rescinded", label: "Rescinded", fullLabel: "Offer rescinded",
    column: 3, parentId: "offers", tone: "error",
    matches: (status, stage) => status === "REJECTED" && stage === "OFFER",
  },
];

const SPECS = new Map(FLOW.map((spec) => [spec.id, spec]));

/**
 * The stage the flow uses: an open status says it outright (whatever the
 * row's `stage`), a closed one keeps the stage it closed at.
 */
const flowStage = ({ status, stage }: ApplicationStatusAndStage): ApplicationStage =>
  nextApplicationStage(status, stage ?? "APPLIED");

/** The key of a node's messages (`app.applications.flow.<key>.label` and `.full`). */
const FLOW_KEYS = {
  applications: "applications",
  "no-reply": "noReply",
  interviews: "interviews",
  "rejected-applied": "rejectedApplied",
  "withdrawn-applied": "withdrawnApplied",
  interviewing: "interviewing",
  offers: "offers",
  "rejected-interview": "rejectedInterview",
  "withdrawn-interview": "withdrawnInterview",
  accepted: "accepted",
  deciding: "deciding",
  declined: "declined",
  rescinded: "rescinded",
} as const satisfies Record<FlowNodeId, string>;

/** A node's short label for the chart, in the site language. */
export const flowNodeLabel = (nodeId: FlowNodeId, t: ApplicationsT): string => t(`flow.${FLOW_KEYS[nodeId]}.label`);

/** A node's full label, also for a node nobody is in now (e.g. the board's chart filter chip). */
export const flowNodeFullLabel = (nodeId: FlowNodeId, t: ApplicationsT): string => t(`flow.${FLOW_KEYS[nodeId]}.full`);

/**
 * Whether an application is in a node: on the path to it and, for a leaf,
 * at it. The board's chart filter is this predicate; an unknown id matches
 * nothing.
 */
export function matchesFlowNode(nodeId: FlowNodeId, application: ApplicationStatusAndStage): boolean {
  const spec = SPECS.get(nodeId);
  if (!spec) return false;
  const stage = flowStage(application);
  return spec.matches(application.status, stage) && (spec.parentId === null || matchesFlowNode(spec.parentId, application));
}

/**
 * The path through a node: its ancestors, itself and every node its
 * applications went on to. Null for no node or one not in the flow.
 */
export function flowPath(flow: readonly JobSearchFlowNode[], nodeId: FlowNodeId | null): Set<FlowNodeId> | null {
  const byId = new Map(flow.map((node) => [node.id, node]));
  const active = nodeId ? byId.get(nodeId) : undefined;
  if (!active) return null;
  const ids = new Set<FlowNodeId>();
  for (let id: FlowNodeId | null = active.id; id; id = byId.get(id)?.parentId ?? null) ids.add(id);
  // The flow is in column order: a node's parent is on the path before the node is looked at.
  for (const node of flow) {
    if (node.column > active.column && node.parentId && ids.has(node.parentId)) ids.add(node.id);
  }
  return ids;
}

/**
 * The flow's nodes in flow order (by column), with their counts; nodes nobody is in are left out. With
 * `t` the labels are in the site language, else the English ones.
 */
export function buildJobSearchFlow(applications: readonly ApplicationStatusAndStage[], t?: ApplicationsT): JobSearchFlowNode[] {
  return FLOW.map(({ matches: _matches, ...node }) => ({
    ...node,
    ...(t && { label: flowNodeLabel(node.id, t), fullLabel: flowNodeFullLabel(node.id, t) }),
    count: applications.filter((application) => matchesFlowNode(node.id, application)).length,
  })).filter((node) => node.count > 0);
}
