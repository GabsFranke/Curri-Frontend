import { formatCredit, getShellRoute } from "../shellRoutes";

describe("getShellRoute", () => {
  it.each([
    ["/dashboard/jobs-for-you", "jobs", false, null],
    ["/dashboard/my-cvs", "cvs", false, null],
    ["/dashboard/my-cvs/cv-1", "cvs-workspace", true, "cv-1"],
    ["/dashboard/cv-templates/tpl-1", "templates-workspace", true, "tpl-1"],
    ["/dashboard/applications", "applications", false, null],
    ["/dashboard/billing", "billing", false, null],
  ])("%s is %s", (pathname, key, isWorkspace, entityId) => {
    expect(getShellRoute(pathname)).toEqual(
      expect.objectContaining({ key, isWorkspace, entityId })
    );
  });

  it("matches sections regardless of case and keeps an id as written", () => {
    expect(getShellRoute("/dashboard/My-CVs")).toEqual(
      expect.objectContaining({ key: "cvs", isWorkspace: false })
    );
    expect(getShellRoute("/Dashboard/MY-CVS/Cv-ABC")).toEqual(
      expect.objectContaining({ key: "cvs-workspace", isWorkspace: true, entityId: "Cv-ABC" })
    );
  });

  it("treats New CV as a plain page of CVs, not a workspace with the id new", () => {
    for (const pathname of ["/dashboard/my-cvs/new", "/dashboard/My-CVs/New"]) {
      expect(getShellRoute(pathname)).toEqual({
        key: "cvs-new",
        section: "cvs",
        isWorkspace: false,
        entityId: null,
        pageLabel: "New CV",
      });
    }
    expect(getShellRoute("/dashboard/my-cvs/newer")).toEqual(
      expect.objectContaining({ key: "cvs-workspace", isWorkspace: true, entityId: "newer" })
    );
    expect(getShellRoute("/dashboard/cv-templates/new")).toEqual(
      expect.objectContaining({ key: "templates-workspace", isWorkspace: true, entityId: "new" })
    );
  });

  it("puts a page outside the sections in none", () => {
    expect(getShellRoute("/dashboard/elsewhere")).toEqual(
      expect.objectContaining({ section: null, isWorkspace: false })
    );
  });
});

describe("formatCredit", () => {
  it("shows dollars and cents", () => {
    expect(formatCredit(482)).toBe("$4.82");
    expect(formatCredit(0)).toBe("$0.00");
    expect(formatCredit(123456)).toBe("$1,234.56");
  });
});
