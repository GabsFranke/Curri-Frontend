import { useTemplateGalleryStore } from "../templateGalleryStore";

describe("templateGalleryStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useTemplateGalleryStore.setState({ sort: "newest", groupBy: "styles", collapsedGroups: [] });
  });

  it("starts newest first, by style, with nothing collapsed", () => {
    const { sort, groupBy, collapsedGroups } = useTemplateGalleryStore.getState();
    expect({ sort, groupBy, collapsedGroups }).toEqual({ sort: "newest", groupBy: "styles", collapsedGroups: [] });
  });

  it("keeps the sort, the grouping and the collapsed groups in the browser", () => {
    const { setSort, setGroupBy, toggleGroupCollapsed } = useTemplateGalleryStore.getState();
    setSort("name_desc");
    setGroupBy("none");
    toggleGroupCollapsed("ats");
    toggleGroupCollapsed("yours");

    const stored = JSON.parse(localStorage.getItem("template-gallery-storage") as string).state;
    expect(stored).toEqual({ sort: "name_desc", groupBy: "none", collapsedGroups: ["ats", "yours"] });
  });

  it("opens a collapsed group again", () => {
    const { toggleGroupCollapsed } = useTemplateGalleryStore.getState();
    toggleGroupCollapsed("ats");
    toggleGroupCollapsed("ats");

    expect(useTemplateGalleryStore.getState().collapsedGroups).toEqual([]);
  });

  it("turns a stored Groups choice, or anything unknown, into Styles", async () => {
    for (const stored of ["groups", "bogus"]) {
      localStorage.setItem(
        "template-gallery-storage",
        JSON.stringify({ state: { sort: "name_asc", groupBy: stored, collapsedGroups: ["ats"] }, version: 0 })
      );
      await useTemplateGalleryStore.persist.rehydrate();
      const { sort, groupBy, collapsedGroups } = useTemplateGalleryStore.getState();
      expect({ sort, groupBy, collapsedGroups }).toEqual({ sort: "name_asc", groupBy: "styles", collapsedGroups: ["ats"] });
    }
  });

  it("keeps a stored Photo or None choice", async () => {
    for (const stored of ["photo", "none"]) {
      localStorage.setItem(
        "template-gallery-storage",
        JSON.stringify({ state: { sort: "newest", groupBy: stored, collapsedGroups: [] }, version: 0 })
      );
      await useTemplateGalleryStore.persist.rehydrate();
      expect(useTemplateGalleryStore.getState().groupBy).toBe(stored);
    }
  });
});
