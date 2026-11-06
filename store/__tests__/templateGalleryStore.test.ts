import { useTemplateGalleryStore } from "../templateGalleryStore";

describe("templateGalleryStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useTemplateGalleryStore.setState({ sort: "newest", groupBy: "groups", collapsedGroups: [] });
  });

  it("starts newest first, in groups, with nothing collapsed", () => {
    const { sort, groupBy, collapsedGroups } = useTemplateGalleryStore.getState();
    expect({ sort, groupBy, collapsedGroups }).toEqual({ sort: "newest", groupBy: "groups", collapsedGroups: [] });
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
});
