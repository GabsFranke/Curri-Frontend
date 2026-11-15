import type { ApplicationStage, ApplicationStatus } from "../../cv-management/types";
import { t } from "./applicationsT.harness";
import { buildJobSearchFlow, flowNodeFullLabel, flowPath, matchesFlowNode, type FlowNodeId } from "../summary/jobSearchFlow";

const app = (status: ApplicationStatus, stage: ApplicationStage = "APPLIED") => ({ status, stage });

/** One application in each outcome, and a second one with no reply yet. */
const EVERY_OUTCOME = [
  app("APPLIED"),
  app("APPLIED"),
  app("REJECTED", "APPLIED"),
  app("WITHDRAWN", "APPLIED"),
  app("INTERVIEWING", "INTERVIEWING"),
  app("REJECTED", "INTERVIEWING"),
  app("WITHDRAWN", "INTERVIEWING"),
  app("ACCEPTED", "OFFER"),
  app("OFFER", "OFFER"),
  app("WITHDRAWN", "OFFER"),
  app("REJECTED", "OFFER"),
];

const counts = (applications: ReturnType<typeof app>[]) =>
  Object.fromEntries(buildJobSearchFlow(applications).map((node) => [node.id, node.count]));

describe("buildJobSearchFlow", () => {
  it("counts every node of the tree, in flow order, each under its parent", () => {
    const nodes = buildJobSearchFlow(EVERY_OUTCOME);

    expect(nodes.map((node) => [node.id, node.count, node.column, node.parentId])).toEqual([
      ["applications", 11, 0, null],
      ["no-reply", 2, 1, "applications"],
      ["interviews", 7, 1, "applications"],
      ["rejected-applied", 1, 1, "applications"],
      ["withdrawn-applied", 1, 1, "applications"],
      ["interviewing", 1, 2, "interviews"],
      ["offers", 4, 2, "interviews"],
      ["rejected-interview", 1, 2, "interviews"],
      ["withdrawn-interview", 1, 2, "interviews"],
      ["accepted", 1, 3, "offers"],
      ["deciding", 1, 3, "offers"],
      ["declined", 1, 3, "offers"],
      ["rescinded", 1, 3, "offers"],
    ]);
  });

  it("gives each node its labels and status tone", () => {
    const byId = Object.fromEntries(buildJobSearchFlow(EVERY_OUTCOME).map((node) => [node.id, node]));

    expect(byId["applications"]).toMatchObject({ label: "Applications", tone: "primary" });
    expect(byId["no-reply"]).toMatchObject({ label: "No reply yet", tone: "warning" });
    expect(byId["interviews"]).toMatchObject({ label: "Interviews", tone: "success" });
    expect(byId["rejected-applied"]).toMatchObject({ label: "Rejected", fullLabel: "Rejected after applying", tone: "error" });
    expect(byId["withdrawn-applied"]).toMatchObject({ label: "Withdrawn", fullLabel: "Withdrawn after applying", tone: "default" });
    expect(byId["offers"]).toMatchObject({ label: "Offers", tone: "info" });
    expect(byId["rejected-interview"]).toMatchObject({ fullLabel: "Rejected after interviews", tone: "error" });
    expect(byId["withdrawn-interview"]).toMatchObject({ fullLabel: "Withdrawn after interviews", tone: "default" });
    expect(byId["accepted"]).toMatchObject({ label: "Accepted", tone: "success" });
    expect(byId["deciding"]).toMatchObject({ label: "Deciding", fullLabel: "Offer received, not decided", tone: "info" });
    expect(byId["declined"]).toMatchObject({ label: "Declined", fullLabel: "Declined an offer", tone: "default" });
    expect(byId["rescinded"]).toMatchObject({ label: "Rescinded", fullLabel: "Offer rescinded", tone: "error" });
  });

  it("splits every parent fully among its children", () => {
    const nodes = buildJobSearchFlow(EVERY_OUTCOME);

    for (const parent of nodes) {
      const children = nodes.filter((node) => node.parentId === parent.id);
      if (children.length === 0) continue;
      expect(children.reduce((total, child) => total + child.count, 0)).toBe(parent.count);
    }
  });

  it("leaves out the nodes nobody is in", () => {
    expect(counts([app("APPLIED"), app("APPLIED"), app("INTERVIEWING", "INTERVIEWING")])).toEqual({
      applications: 3,
      "no-reply": 2,
      interviews: 1,
      interviewing: 1,
    });
  });

  it("gives no nodes without applications", () => {
    expect(buildJobSearchFlow([])).toEqual([]);
  });

  it("takes the stage of an open status from the status, whatever the row says", () => {
    expect(
      counts([app("INTERVIEWING", "APPLIED"), app("OFFER", "APPLIED"), app("ACCEPTED", "INTERVIEWING"), app("APPLIED", "OFFER")])
    ).toEqual({
      applications: 4,
      "no-reply": 1,
      interviews: 3,
      interviewing: 1,
      offers: 2,
      accepted: 1,
      deciding: 1,
    });
  });

  it("keeps the stage a closed application closed at", () => {
    expect(counts([app("REJECTED", "INTERVIEWING"), app("WITHDRAWN", "OFFER")])).toEqual({
      applications: 2,
      interviews: 2,
      "rejected-interview": 1,
      offers: 1,
      declined: 1,
    });
  });
});

describe("matchesFlowNode", () => {
  it("agrees with the counts of every node", () => {
    for (const node of buildJobSearchFlow(EVERY_OUTCOME)) {
      expect(EVERY_OUTCOME.filter((application) => matchesFlowNode(node.id, application))).toHaveLength(node.count);
    }
  });

  it.each<[FlowNodeId, ReturnType<typeof app>, boolean]>([
    ["applications", app("WITHDRAWN", "OFFER"), true],
    ["interviews", app("REJECTED", "INTERVIEWING"), true],
    ["interviews", app("REJECTED", "APPLIED"), false],
    ["offers", app("ACCEPTED", "OFFER"), true],
    ["offers", app("INTERVIEWING", "OFFER"), false],
    ["rejected-interview", app("REJECTED", "OFFER"), false],
    ["rescinded", app("REJECTED", "OFFER"), true],
    ["deciding", app("OFFER", "APPLIED"), true],
  ])("%s holds %j: %s", (nodeId, application, expected) => {
    expect(matchesFlowNode(nodeId, application)).toBe(expected);
  });

  it("matches nothing for an unknown node", () => {
    expect(matchesFlowNode("nope" as FlowNodeId, app("APPLIED"))).toBe(false);
  });
});

describe("flowNodeFullLabel", () => {
  it("names any node, with or without applications in it", () => {
    expect(flowNodeFullLabel("rejected-interview", t)).toBe("Rejected after interviews");
    expect(flowNodeFullLabel("deciding", t)).toBe("Offer received, not decided");
    expect(flowNodeFullLabel("offers", t)).toBe("Offers");
  });
});

describe("flowPath", () => {
  const flow = buildJobSearchFlow(EVERY_OUTCOME);

  it("holds a node's ancestors, the node and everything that flows on from it", () => {
    expect([...(flowPath(flow, "interviews") ?? [])].sort()).toEqual(
      [
        "applications",
        "interviews",
        "interviewing",
        "offers",
        "rejected-interview",
        "withdrawn-interview",
        "accepted",
        "deciding",
        "declined",
        "rescinded",
      ].sort()
    );
    expect([...(flowPath(flow, "deciding") ?? [])].sort()).toEqual(["applications", "deciding", "interviews", "offers"]);
  });

  it("is null for no node and for a node not in the flow", () => {
    expect(flowPath(flow, null)).toBeNull();
    expect(flowPath(buildJobSearchFlow([app("APPLIED")]), "offers")).toBeNull();
  });
});
