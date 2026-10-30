import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SWRConfig } from "swr";
import { useRouter, usePathname } from "next/navigation";
import CVGalleryView from "../CVGalleryView";
import { CvMetadata, CvStatus } from "../../cv-view/types/cv.types";
import { APPLICATIONS_PATH, MY_CVS_PATH, cvPath } from "../../cv-management/cvRoutes";
import { fetcherCvs } from "@/lib/swrFetchers";
import { defaultGalleryState, useCVManagementStore } from "@/store/cvManagementStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { useChatContextStore } from "@/store/chatContextStore";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

jest.mock("next/navigation", () => ({ useRouter: jest.fn(), usePathname: jest.fn() }));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/hooks/useCvThumbnail", () => ({ useCvThumbnail: () => ({ thumbnailUrl: undefined }) }));

const mockApi = {
  bulkCvAction: jest.fn(),
  deleteCv: jest.fn(),
  archiveCv: jest.fn(),
  duplicateCv: jest.fn(),
  updateCvMetadata: jest.fn(),
  getCvDownloadUrl: jest.fn(),
};
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));

const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;
const mockPush = jest.fn();

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

const cv = (id: string, name: string, fields: Partial<CvMetadata> = {}): CvMetadata => ({
  id,
  auth0_user_id: "user-1",
  cv_name: name,
  status: CvStatus.DRAFT,
  created_at: daysAgo(100),
  updated_at: daysAgo(1),
  ...fields,
});

const CVS = [
  cv("l1", "Latest one", { updated_at: daysAgo(1) }),
  cv("l2", "Latest two", { updated_at: daysAgo(2), status: CvStatus.FINALIZED }),
  cv("ar", "Archived one", { updated_at: daysAgo(3), status: CvStatus.ARCHIVED }),
  cv("m1", "Month one", { updated_at: daysAgo(15) }),
  cv("o1", "Old one", { updated_at: daysAgo(60) }),
];

/** Renders the gallery and waits for the first CV (`shownName`) to show. */
const renderGallery = async (cvs: CvMetadata[] = CVS, shownName = cvs[0].cv_name ?? "") => {
  mockFetcherCvs.mockResolvedValue(cvs);
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <CVGalleryView />
    </SWRConfig>
  );
  await screen.findByText(shownName);
};

const group = (label: string) => screen.getByRole("region", { name: label });
/** Grouped by recency, as the View menu can set it (the default is one grid). */
const groupByRecency = () => useCVManagementStore.setState({ gallery: { ...defaultGalleryState, groupBy: "recency" } });
const selectLatestTwo = () => {
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Latest one" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Latest two" }));
};
/** Opens the View menu and returns its panel. */
const openView = () => {
  fireEvent.click(screen.getByRole("button", { name: /^View/ }));
  return screen.getByRole("dialog", { name: "View" });
};
const closeView = (panel: HTMLElement) => {
  fireEvent.keyDown(panel, { key: "Escape" });
};
const chipIn = (panel: HTMLElement, section: string, name: string) =>
  within(within(panel).getByRole("group", { name: section })).getByRole("button", { name });
const tile = (name: string) => screen.getByRole("button", { name: `Open ${name}` });
const bulkBar = () => screen.queryByRole("toolbar", { name: "Selected CVs" });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
  useCVManagementStore.setState({ selectedCvId: null, gallery: defaultGalleryState });
  useCvViewStore.setState({ openCvIds: [], tabHistory: [], cvGenerationStatus: {} });
  mockApi.bulkCvAction.mockImplementation((_action: string, ids: string[]) =>
    Promise.resolve({ succeeded: ids, failed: [] })
  );
});

describe("CVGalleryView", () => {
  it("shows every CV in one grid, newest first, without group headings by default", async () => {
    await renderGallery();

    expect(screen.queryAllByRole("region")).toHaveLength(0);
    expect(screen.getAllByRole("article").map((card) => card.getAttribute("aria-label"))).toEqual([
      "Latest one",
      "Latest two",
      "Month one",
      "Old one",
    ]);
  });

  it("shows the CVs in recency groups, Latest first, when grouped by recency", async () => {
    groupByRecency();
    await renderGallery();

    const regions = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
    expect(regions).toEqual(["Latest", "Last 30 days", "Older"]);
    expect(within(group("Latest")).getByText("Latest one")).toBeInTheDocument();
    expect(within(group("Latest")).getByText("Latest two")).toBeInTheDocument();
    expect(within(group("Last 30 days")).getByText("Month one")).toBeInTheDocument();
    expect(within(group("Older")).getByText("Old one")).toBeInTheDocument();
  });

  it("titles the page CVs with its one sentence, and offers New CV, a link to the New CV page", async () => {
    await renderGallery();

    const newCv = screen.getByRole("link", { name: "New CV" });
    expect(newCv).toHaveAttribute("href", "/dashboard/my-cvs/new");
    const header = newCv.closest("header") as HTMLElement;
    expect(within(header).getByRole("heading", { level: 1 })).toHaveTextContent(/^CVs$/);
    expect(header).toHaveTextContent("Every CV you made, with the job it was for and where you sent it.");
  });

  it("shows a CV's applications: the Applications page filtered to it", async () => {
    await renderGallery();

    const card = screen.getByText("Latest one").closest("article") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: /^More for / }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Applications" }));

    expect(mockPush).toHaveBeenCalledWith(`${APPLICATIONS_PATH}?cv=l1`);
  });

  it("opens a CV on a click, and toggles it while selecting", async () => {
    await renderGallery();

    fireEvent.click(tile("Latest one"));
    expect(mockPush).toHaveBeenCalledWith(cvPath("l1"));
    expect(useCVManagementStore.getState().selectedCvId).toBe("l1");
    expect(bulkBar()).not.toBeInTheDocument();

    mockPush.mockClear();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Latest two" }));
    fireEvent.click(tile("Latest one"));

    expect(mockPush).not.toHaveBeenCalled();
    expect(within(bulkBar() as HTMLElement).getByText("2 selected")).toBeInTheDocument();
  });

  it("selects a group with its checkbox and shows the bulk bar", async () => {
    groupByRecency();
    await renderGallery();
    const latestAll = screen.getByRole("checkbox", { name: "Select all in Latest" });

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Latest one" }));
    expect(latestAll).toHaveAttribute("data-indeterminate", "true");
    expect(within(bulkBar() as HTMLElement).getByText("1 selected")).toBeInTheDocument();

    fireEvent.click(latestAll);
    expect(latestAll).toBeChecked();
    expect(within(bulkBar() as HTMLElement).getByText("2 selected")).toBeInTheDocument();

    fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Clear selection" }));
    expect(bulkBar()).not.toBeInTheDocument();
  });

  it("titles each group with a heading that holds its collapse button", async () => {
    groupByRecency();
    await renderGallery();

    const heading = screen.getByRole("heading", { level: 3, name: "Older 1" });
    const toggle = within(heading).getByRole("button", { name: "Older 1" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(toggle).queryByRole("heading")).not.toBeInTheDocument();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Old one")).not.toBeInTheDocument();
  });

  it("drops a collapsed group's CVs from the selection", async () => {
    groupByRecency();
    await renderGallery();
    fireEvent.keyDown(tile("Latest one"), { key: "a", ctrlKey: true });
    expect(within(bulkBar() as HTMLElement).getByText("4 selected")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Older/ }));

    expect(screen.queryByText("Old one")).not.toBeInTheDocument();
    expect(within(bulkBar() as HTMLElement).getByText("3 selected")).toBeInTheDocument();
    expect(useCVManagementStore.getState().gallery.collapsedGroups).toEqual(["recency:older"]);
  });

  it("selects every shown CV with Ctrl+A and clears with Esc, but not while typing in the search", async () => {
    await renderGallery();

    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Search CVs" }), { key: "a", ctrlKey: true });
    expect(bulkBar()).not.toBeInTheDocument();

    fireEvent.keyDown(tile("Old one"), { key: "a", metaKey: true });
    expect(within(bulkBar() as HTMLElement).getByText("4 selected")).toBeInTheDocument();

    fireEvent.keyDown(tile("Old one"), { key: "Escape" });
    expect(bulkBar()).not.toBeInTheDocument();
  });

  describe("leaves keys pressed outside the gallery itself alone", () => {
    // `hidden`: an open menu or dialog hides the rest of the page from the accessibility tree.
    const selectedCount = () =>
      within(screen.getByRole("toolbar", { name: "Selected CVs", hidden: true })).getByText(/selected$/)
        .textContent;

    const selectOne = async () => {
      await renderGallery();
      fireEvent.click(screen.getByRole("checkbox", { name: "Select Latest one" }));
      expect(selectedCount()).toBe("1 selected");
    };

    const openTileMenu = (name: string) => {
      const card = screen.getByText(name).closest("article") as HTMLElement;
      fireEvent.click(within(card).getByRole("button", { name: /^More for / }));
      return screen.getByRole("menu");
    };

    it("in a tile's menu", async () => {
      await selectOne();
      const menu = openTileMenu("Latest two");

      fireEvent.keyDown(menu, { key: "a", ctrlKey: true });
      expect(selectedCount()).toBe("1 selected");

      fireEvent.keyDown(menu, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      expect(selectedCount()).toBe("1 selected");
    });

    it("in a tile's inline delete confirmation", async () => {
      await selectOne();
      const menu = openTileMenu("Latest two");
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      // Confirmed in the menu: no dialog.
      expect(within(menu).getByRole("group", { name: 'Delete "Latest two"?' })).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      fireEvent.keyDown(menu, { key: "a", ctrlKey: true });
      expect(selectedCount()).toBe("1 selected");

      fireEvent.keyDown(menu, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      expect(selectedCount()).toBe("1 selected");
      expect(mockApi.deleteCv).not.toHaveBeenCalled();
    });

    it("in the tags panel", async () => {
      await selectOne();
      fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Tags" }));
      const dialog = await screen.findByRole("dialog", { name: "Tags for 1 CV" });
      const input = within(dialog).getByRole("combobox", { name: "Tags to add" });

      fireEvent.change(input, { target: { value: "remote" } });
      fireEvent.keyDown(input, { key: "a", ctrlKey: true });
      fireEvent.keyDown(dialog, { key: "a", ctrlKey: true });
      expect(selectedCount()).toBe("1 selected");

      fireEvent.keyDown(dialog, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(selectedCount()).toBe("1 selected");
      expect(mockApi.bulkCvAction).not.toHaveBeenCalled();
    });
  });

  describe("the tags panel", () => {
    // `hidden`: the open panel hides the rest of the page from the accessibility tree.
    const tagsButton = () =>
      within(screen.getByRole("toolbar", { name: "Selected CVs", hidden: true })).getByRole("button", {
        name: "Tags",
        hidden: true,
      });
    const openTags = async () => {
      await renderGallery([
        cv("t1", "Tagged one", { tags: ["remote", "react"] }),
        cv("t2", "Tagged two", { tags: ["remote"] }),
        cv("t3", "Untagged"),
      ]);
      fireEvent.click(screen.getByRole("checkbox", { name: "Select Tagged one" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Select Tagged two" }));
      // A click focuses the button in a browser; the panel gives focus back to it.
      act(() => tagsButton().focus());
      fireEvent.click(tagsButton());
      return screen.findByRole("dialog", { name: "Tags for 2 CVs" });
    };

    it("hangs from the Tags button, takes focus on open and gives it back on Escape", async () => {
      const panel = await openTags();

      expect(within(panel).getByRole("combobox", { name: "Tags to add" })).toHaveFocus();

      fireEvent.keyDown(panel, { key: "Escape" });
      await waitFor(() => expect(panel).not.toBeInTheDocument());
      expect(tagsButton()).toHaveFocus();
      expect(mockApi.bulkCvAction).not.toHaveBeenCalled();
    });

    it("adds the typed tag to the selected CVs and closes", async () => {
      const panel = await openTags();
      const input = within(panel).getByRole("combobox", { name: "Tags to add" });

      expect(within(panel).getByRole("button", { name: "Add" })).toBeDisabled();
      fireEvent.change(input, { target: { value: " urgent " } });
      await act(async () => {
        fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
      });

      expect(mockApi.bulkCvAction).toHaveBeenCalledWith("add_tags", ["t1", "t2"], ["urgent"]);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("offers only the tags on the selection to remove", async () => {
      const panel = await openTags();

      fireEvent.click(within(panel).getByRole("button", { name: "Remove tags" }));
      fireEvent.mouseDown(within(panel).getByRole("combobox", { name: "Tags to remove" }));
      const options = within(await screen.findByRole("listbox")).getAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual(["react", "remote"]);

      fireEvent.click(options[1]);
      await act(async () => {
        fireEvent.click(within(panel).getByRole("button", { name: "Remove" }));
      });
      expect(mockApi.bulkCvAction).toHaveBeenCalledWith("remove_tags", ["t1", "t2"], ["remote"]);
    });

    it("closes with Cancel without a request", async () => {
      const panel = await openTags();

      fireEvent.click(within(panel).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(mockApi.bulkCvAction).not.toHaveBeenCalled();
    });
  });

  it("asks in the bar before deleting, saying their applications stay, with no dialog", async () => {
    // Two of the three CVs were sent: three applications in all.
    const sent = [
      cv("c1", "CV number 1", { updated_at: daysAgo(1), application_count: 1 }),
      cv("c2", "CV number 2", { updated_at: daysAgo(1), application_count: 2 }),
      cv("c3", "CV number 3", { updated_at: daysAgo(1) }),
    ];
    await renderGallery(sent);

    fireEvent.keyDown(tile("CV number 1"), { key: "a", ctrlKey: true });
    fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" }));

    const confirm = within(bulkBar() as HTMLElement).getByRole("group", { name: "Delete 3 CVs?" });
    expect(confirm).toHaveAccessibleDescription(
      "Their 3 applications stay on the Applications page, without a CV. You can't undo this."
    );
    expect(within(confirm).getByRole("button", { name: "Keep" })).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Esc in the confirm closes only the confirm: the selection stays, focus back on Delete.
    fireEvent.keyDown(within(confirm).getByRole("button", { name: "Keep" }), { key: "Escape" });
    expect(within(bulkBar() as HTMLElement).queryByRole("group")).not.toBeInTheDocument();
    expect(within(bulkBar() as HTMLElement).getByText("3 selected")).toBeInTheDocument();
    expect(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" })).toHaveFocus();
    expect(mockApi.bulkCvAction).not.toHaveBeenCalled();

    fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" }));
    await act(async () => {
      fireEvent.click(
        within(within(bulkBar() as HTMLElement).getByRole("group")).getByRole("button", { name: "Delete" })
      );
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledTimes(1);
    expect(mockApi.bulkCvAction).toHaveBeenCalledWith(
      "delete",
      sent.map((item) => item.id),
      undefined
    );
    await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    // The bar is gone: the focus is back on the gallery, not the page.
    await waitFor(() =>
      expect(document.activeElement).toContainElement(screen.getByRole("searchbox", { name: "Search CVs" }))
    );
  });

  it("says when there are no CVs yet, with one way to make one", async () => {
    mockFetcherCvs.mockResolvedValue([]);
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <CVGalleryView />
      </SWRConfig>
    );

    expect(await screen.findByRole("heading", { name: "No CVs yet" })).toBeInTheDocument();
    expect(screen.queryByText("No CVs Found")).not.toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: "New CV" });
    // The header's New CV and the empty state's one action.
    expect(links).toHaveLength(2);
    links.forEach((link) => expect(link).toHaveAttribute("href", "/dashboard/my-cvs/new"));
  });

  describe("while a bulk action runs", () => {
    let finish: () => void = () => undefined;
    beforeEach(() => {
      mockApi.bulkCvAction.mockImplementation(
        (_action: string, ids: string[]) =>
          new Promise((resolve) => (finish = () => resolve({ succeeded: ids, failed: [] })))
      );
    });

    it("shows it on the bar, whose buttons wait", async () => {
      await renderGallery();
      selectLatestTwo();

      fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Archive" }));

      expect(bulkBar()).toHaveAttribute("aria-busy", "true");
      expect(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" })).toBeDisabled();
      await act(async () => finish());
      await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    });

    it("shows a confirmed delete running on the bar, whose buttons wait", async () => {
      await renderGallery();
      selectLatestTwo();
      fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" }));

      fireEvent.click(within(within(bulkBar() as HTMLElement).getByRole("group")).getByRole("button", { name: "Delete" }));

      expect(bulkBar()).toHaveAttribute("aria-busy", "true");
      expect(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" })).toBeDisabled();
      await act(async () => finish());
      await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    });
  });

  it("brings the focus back to the gallery when a bar action ends the selection", async () => {
    await renderGallery();
    selectLatestTwo();
    const favorite = within(bulkBar() as HTMLElement).getByRole("button", { name: "Favorite" });
    favorite.focus();

    await act(async () => {
      fireEvent.click(favorite);
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledWith("favorite", ["l1", "l2"], undefined);
    await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toContainElement(screen.getByRole("searchbox", { name: "Search CVs" }));
  });

  it("cuts a Shift range at the tile that was clicked when a CV shows in two tag groups", async () => {
    useCVManagementStore.setState({ gallery: { ...defaultGalleryState, groupBy: "tag" } });
    // Newest first: Z, X, Y. Groups backend: [X, Y], remote: [Z, X].
    await renderGallery(
      [
        cv("z", "CV Z", { updated_at: daysAgo(1), tags: ["remote"] }),
        cv("x", "CV X", { updated_at: daysAgo(2), tags: ["backend", "remote"] }),
        cv("y", "CV Y", { updated_at: daysAgo(3), tags: ["backend"] }),
      ],
      "CV Z"
    );

    const remote = group("remote");
    fireEvent.click(within(remote).getByRole("checkbox", { name: "Select CV Z" }));
    fireEvent.click(within(remote).getByRole("checkbox", { name: "Select CV X" }), { shiftKey: true });

    expect(within(bulkBar() as HTMLElement).getByText("2 selected")).toBeInTheDocument();
    expect(within(group("backend")).getByRole("checkbox", { name: "Select CV Y" })).not.toBeChecked();
    expect(within(group("backend")).getByRole("checkbox", { name: "Select CV X" })).toBeChecked();
  });

  it("groups by the option chosen in the View menu", async () => {
    await renderGallery();

    const panel = openView();
    expect(chipIn(panel, "Group by", "None")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(chipIn(panel, "Group by", "Status"));
    expect(chipIn(panel, "Group by", "Status")).toHaveAttribute("aria-pressed", "true");
    closeView(panel);

    await waitFor(() =>
      expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual([
        "Draft",
        "Finalized",
      ])
    );
    expect(useCVManagementStore.getState().gallery.groupBy).toBe("status");
    // The CV List panel's own sort and filters are untouched.
    expect(useCVManagementStore.getState().filters.status).toEqual([]);
  });

  it("shows a tile's target seniority and role, and groups by them", async () => {
    await renderGallery([
      cv("s1", "Senior CV", { seniority: "senior", role_category: "devops_platform" }),
      cv("n1", "Plain CV"),
    ]);

    const tileOf = (name: string) => screen.getByText(name).closest("article") as HTMLElement;
    expect(within(tileOf("Senior CV")).getByText("Senior")).toBeInTheDocument();
    expect(within(tileOf("Senior CV")).getByText("DevOps and platform")).toBeInTheDocument();
    expect(within(tileOf("Plain CV")).queryByText("Senior")).not.toBeInTheDocument();

    let panel = openView();
    fireEvent.click(chipIn(panel, "Group by", "Seniority"));
    closeView(panel);
    await waitFor(() =>
      expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual([
        "Senior",
        "No target role",
      ])
    );

    panel = openView();
    fireEvent.click(chipIn(panel, "Group by", "Role"));
    closeView(panel);
    await waitFor(() =>
      expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual([
        "DevOps and platform",
        "Unclassified",
      ])
    );
  });

  describe("a card", () => {
    const menuOf = (name: string) => {
      const card = screen.getByRole("article", { name });
      fireEvent.click(within(card).getByRole("button", { name: `More for ${name}` }));
      return screen.getByRole("menu");
    };
    const menuLabels = (menu: HTMLElement) =>
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent);

    it("shows the first page, the status, the date, the applications sent and the tags", async () => {
      await renderGallery([
        cv("f1", "Finalized one", {
          status: CvStatus.FINALIZED,
          application_count: 3,
          tags: ["remote", "react", "urgent", "go"],
        }),
      ]);
      const card = screen.getByRole("article", { name: "Finalized one" });
      expect(within(card).getByRole("button", { name: "Open Finalized one" })).toBeInTheDocument();
      // "Status · date", then how many applications were sent with it.
      const status = within(card).getByText(/^Finalized · /);
      expect(status).toHaveTextContent(/^Finalized · [A-Z][a-z]{2} \d{1,2}(, \d{4})?$/);
      expect(status.querySelector("[data-status]")).toHaveAttribute("data-status", "Finalized");
      expect(within(card).getByText("3 sent")).toBeInTheDocument();
      const tags = within(within(card).getByRole("list", { name: "Tags" })).getAllByRole("listitem");
      expect(tags.map((tag) => tag.textContent)).toEqual(["remote", "react", "+2 more tags"]);
      // The "+N" lists the hidden tags.
      fireEvent.mouseOver(tags[2]);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("urgent, go");
      expect(tags[2]).toHaveAttribute("tabindex", "0");
    });

    it("opens the CV from its name too", async () => {
      await renderGallery();
      const card = screen.getByRole("article", { name: "Latest one" });

      fireEvent.click(within(card).getByRole("button", { name: "Latest one" }));

      expect(mockPush).toHaveBeenCalledWith(cvPath("l1"));
    });

    it("selects a range with Shift on a page, as with the checkboxes", async () => {
      await renderGallery();

      fireEvent.click(tile("Latest one"), { shiftKey: true });
      expect(mockPush).not.toHaveBeenCalled();
      expect(within(bulkBar() as HTMLElement).getByText("1 selected")).toBeInTheDocument();

      fireEvent.click(tile("Old one"), { shiftKey: true });
      expect(within(bulkBar() as HTMLElement).getByText("4 selected")).toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: "Select Month one" })).toBeChecked();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("draws a CV without a thumbnail as a page with its job title and company", async () => {
      await renderGallery([cv("p1", "Plain one", { job_title: "Platform Engineer", company_name: "Acme" })]);
      const page = within(screen.getByRole("article", { name: "Plain one" })).getByRole("button", { name: "Open Plain one" });

      expect(page.querySelector('[data-text="Platform Engineer"]')).toBeInTheDocument();
      expect(page.querySelector('[data-text="Acme"]')).toBeInTheDocument();
    });

    it("says a CV with no applications was sent 0 times, and calls a preview-ready CV Ready", async () => {
      await renderGallery([cv("r1", "Ready one", { status: CvStatus.PREVIEW_READY })]);
      const card = screen.getByRole("article", { name: "Ready one" });

      expect(within(card).getByText(/^Ready · /)).toBeInTheDocument();
      expect(within(card).getByText("0 sent")).toBeInTheDocument();
    });

    it("has no open-in-a-tab marker, even for a CV open in the workspace", async () => {
      useCvViewStore.setState({ openCvIds: ["l1"] });
      await renderGallery();

      expect(screen.queryByRole("img", { name: "Open in a tab" })).not.toBeInTheDocument();
    });

    it("clamps the name to two lines and shows it whole in a tooltip only when cut", async () => {
      const long = "Senior Staff Platform Engineer for Payments Infrastructure at Example Corporation";
      await renderGallery([cv("n1", long), cv("n2", "Short")], long);
      const heading = (name: string) => within(screen.getByRole("article", { name })).getByRole("heading", { level: 3 });
      // jsdom lays nothing out: the long title's clamped text reports more content than its two lines.
      const clamped = heading(long).querySelector("span") as HTMLElement;
      expect(clamped).toHaveTextContent(long);
      Object.defineProperty(clamped, "scrollHeight", { configurable: true, value: 60 });
      Object.defineProperty(clamped, "clientHeight", { configurable: true, value: 36 });

      fireEvent.mouseOver(heading("Short"));
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

      fireEvent.mouseOver(heading(long));
      expect(await screen.findByRole("tooltip")).toHaveTextContent(long);
    });

    it("toggles the favorite from its heart", async () => {
      mockApi.updateCvMetadata.mockResolvedValue({});
      await renderGallery([cv("h1", "Hearted one"), cv("h2", "Loved one", { is_favorite: true })]);
      const heart = within(screen.getByRole("article", { name: "Hearted one" })).getByRole("button", { name: "Add to favorites" });
      expect(heart).toHaveAttribute("aria-pressed", "false");
      expect(
        within(screen.getByRole("article", { name: "Loved one" })).getByRole("button", { name: "Remove from favorites" })
      ).toHaveAttribute("aria-pressed", "true");

      await act(async () => {
        fireEvent.click(heart);
      });

      expect(mockApi.updateCvMetadata).toHaveBeenCalledWith("h1", { is_favorite: true });
    });

    it("names the CV and its applications in the inline delete confirm", async () => {
      await renderGallery([cv("s1", "Sent one", { application_count: 2 })]);

      const menu = menuOf("Sent one");
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));

      expect(within(menu).getByRole("group", { name: 'Delete "Sent one"?' })).toHaveAccessibleDescription(
        "Its 2 applications stay on the Applications page, without the CV. You can't undo this."
      );
    });

    it("adds the CV to the chat from its button and from its menu", async () => {
      useChatContextStore.getState().reset();
      await renderGallery();
      const card = screen.getByRole("article", { name: "Latest one" });

      fireEvent.click(within(card).getByRole("button", { name: "Add Latest one to chat" }));
      expect(useChatContextStore.getState().activeContext).toMatchObject({
        id: "cv-l1",
        type: "cv",
        label: "Latest one",
        data: { cvId: "l1" },
      });
      expect(mockPush).not.toHaveBeenCalled();

      useChatContextStore.getState().reset();
      fireEvent.click(within(menuOf("Latest one")).getByRole("menuitem", { name: "Add to chat" }));
      expect(useChatContextStore.getState().activeContext).toMatchObject({ id: "cv-l1", type: "cv" });
    });

    it("has the standard menu: Open, Add to chat, Download PDF, Duplicate, Applications, Archive, then Delete", async () => {
      await renderGallery();
      const menu = menuOf("Latest one");
      expect(menuLabels(menu)).toEqual([
        "Open",
        "Add to chat",
        "Download PDF",
        "Duplicate",
        "Applications",
        "Archive",
        "Delete",
      ]);
      // A draft has no PDF yet.
      expect(within(menu).getByRole("menuitem", { name: "Download PDF" })).toHaveAttribute("aria-disabled", "true");

      fireEvent.click(within(menu).getByRole("menuitem", { name: "Open" }));
      expect(mockPush).toHaveBeenCalledWith(cvPath("l1"));
    });

    it("downloads an archived CV's PDF, which archiving keeps", async () => {
      useCVManagementStore.setState({
        gallery: { ...defaultGalleryState, filters: { ...defaultGalleryState.filters, status: [CvStatus.ARCHIVED] } },
      });
      mockApi.getCvDownloadUrl.mockResolvedValue({ data: { downloadUrl: "https://files.example/cv.pdf?sig=1" } });
      await renderGallery([
        cv("a1", "Archived one", { status: CvStatus.ARCHIVED, pdf_storage_location_key: "pdfs/a1.pdf" }),
        cv("a2", "Archived bare", { status: CvStatus.ARCHIVED }),
      ]);

      // Without a stored PDF there is nothing to download.
      expect(within(menuOf("Archived bare")).getByRole("menuitem", { name: "Download PDF" })).toHaveAttribute(
        "aria-disabled",
        "true"
      );
      fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

      const download = within(menuOf("Archived one")).getByRole("menuitem", { name: "Download PDF" });
      expect(download).not.toHaveAttribute("aria-disabled");
      fireEvent.click(download);
      await waitFor(() => expect(mockApi.getCvDownloadUrl).toHaveBeenCalledWith("a1"));
    });

    it("downloads a finalized CV's PDF and duplicates and archives from the menu", async () => {
      mockApi.getCvDownloadUrl.mockResolvedValue({ data: { downloadUrl: "https://files.example/cv.pdf?sig=1" } });
      mockApi.duplicateCv.mockResolvedValue({});
      mockApi.archiveCv.mockResolvedValue({});
      await renderGallery([cv("f1", "Finalized one", { status: CvStatus.FINALIZED, pdf_storage_location_key: "pdfs/f1.pdf" })]);

      fireEvent.click(within(menuOf("Finalized one")).getByRole("menuitem", { name: "Download PDF" }));
      await waitFor(() => expect(mockApi.getCvDownloadUrl).toHaveBeenCalledWith("f1"));

      fireEvent.click(within(menuOf("Finalized one")).getByRole("menuitem", { name: "Duplicate" }));
      await waitFor(() => expect(mockApi.duplicateCv).toHaveBeenCalledWith("f1"));

      fireEvent.click(within(menuOf("Finalized one")).getByRole("menuitem", { name: "Archive" }));
      await waitFor(() => expect(mockApi.archiveCv).toHaveBeenCalledWith("f1"));
    });

    it("keeps the CV when the inline confirm says Keep", async () => {
      await renderGallery();

      const menu = menuOf("Latest one");
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      const confirm = within(menu).getByRole("group", { name: 'Delete "Latest one"?' });
      fireEvent.click(within(confirm).getByRole("menuitem", { name: "Keep" }));
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      expect(mockApi.deleteCv).not.toHaveBeenCalled();
    });

    it("deletes only after the inline confirm, with no dialog", async () => {
      mockApi.deleteCv.mockResolvedValue({});
      await renderGallery();

      const menu = menuOf("Latest one");
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      expect(mockApi.deleteCv).not.toHaveBeenCalled();
      fireEvent.click(
        within(within(menu).getByRole("group", { name: 'Delete "Latest one"?' })).getByRole("menuitem", { name: "Delete" })
      );
      await waitFor(() => expect(mockApi.deleteCv).toHaveBeenCalledWith("l1"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("the toolbar", () => {
    it("filters by status with one chip pressed at a time: All, Draft, Ready, Finalized, Archived", async () => {
      await renderGallery();
      const chips = within(screen.getByRole("group", { name: "Status" })).getAllByRole("button");
      expect(chips.map((chip) => chip.textContent)).toEqual(["All", "Draft", "Ready", "Finalized", "Archived"]);
      expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(screen.getByRole("button", { name: "Finalized" }));
      await waitFor(() => expect(screen.queryByText("Latest one")).not.toBeInTheDocument());
      expect(screen.getByText("Latest two")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Finalized" })).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(screen.getByRole("button", { name: "Archived" }));
      expect(await screen.findByText("Archived one")).toBeInTheDocument();
      expect(screen.queryByText("Latest two")).not.toBeInTheDocument();
      expect(useCVManagementStore.getState().gallery.filters.status).toEqual([CvStatus.ARCHIVED]);

      fireEvent.click(screen.getByRole("button", { name: "All" }));
      expect(await screen.findByText("Latest one")).toBeInTheDocument();
      expect(screen.queryByText("Archived one")).not.toBeInTheDocument();
      expect(useCVManagementStore.getState().gallery.filters.status).toEqual([]);
    });

    it("searches the name, job title and company, and Clear search shows every CV again at once", async () => {
      await renderGallery([
        cv("a", "Alpha", { job_title: "Platform Engineer" }),
        cv("b", "Bravo", { company_name: "Acme" }),
        cv("c", "Charlie", { tags: ["acme"] }),
      ], "Alpha");
      const card = (name: string) => screen.queryByRole("article", { name });
      const search = screen.getByRole("searchbox", { name: "Search CVs" });
      expect(search).toHaveAttribute("placeholder", "Search by name, job title or company");
      expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

      fireEvent.change(search, { target: { value: "acme" } });
      await waitFor(() => expect(card("Alpha")).not.toBeInTheDocument());
      expect(card("Bravo")).toBeInTheDocument();
      // The tags aren't searched: the View menu filters by them.
      expect(card("Charlie")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
      expect(search).toHaveValue("");
      expect(search).toHaveFocus();
      expect(useCVManagementStore.getState().gallery.filters.searchQuery).toBe("");
      expect(await screen.findByRole("article", { name: "Alpha" })).toBeInTheDocument();
      expect(card("Charlie")).toBeInTheDocument();
    });

    it("counts a CV that failed as a draft", async () => {
      await renderGallery([cv("d1", "Draft one"), cv("e1", "Failed one", { status: CvStatus.ERROR }), cv("f1", "Final one", { status: CvStatus.FINALIZED })]);

      fireEvent.click(screen.getByRole("button", { name: "Draft" }));

      await waitFor(() => expect(screen.queryByText("Final one")).not.toBeInTheDocument());
      expect(screen.getByText("Draft one")).toBeInTheDocument();
      expect(screen.getByText("Failed one")).toBeInTheDocument();
    });

    it("sorts, orders and filters by favorites and tags from the one View menu", async () => {
      await renderGallery([
        cv("a", "Alpha", { updated_at: daysAgo(3), tags: ["remote"] }),
        cv("b", "Bravo", { updated_at: daysAgo(1), is_favorite: true }),
        cv("c", "Charlie", { updated_at: daysAgo(2), tags: ["remote"] }),
      ], "Alpha");
      // The page sits behind the open View menu (hidden from the accessibility tree meanwhile).
      const names = () => screen.getAllByRole("article", { hidden: true }).map((card) => card.getAttribute("aria-label"));
      expect(names()).toEqual(["Bravo", "Charlie", "Alpha"]);

      const panel = openView();
      fireEvent.click(chipIn(panel, "Sort by", "Name"));
      await waitFor(() => expect(names()).toEqual(["Alpha", "Bravo", "Charlie"]));
      fireEvent.click(chipIn(panel, "Order", "Z to A"));
      await waitFor(() => expect(names()).toEqual(["Charlie", "Bravo", "Alpha"]));

      fireEvent.click(chipIn(panel, "Tags", "remote"));
      await waitFor(() => expect(names()).toEqual(["Charlie", "Alpha"]));
      fireEvent.click(chipIn(panel, "Tags", "remote"));
      fireEvent.click(within(panel).getByRole("switch", { name: "Favorites only" }));
      await waitFor(() => expect(names()).toEqual(["Bravo"]));

      fireEvent.keyDown(panel, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "View" })).not.toBeInTheDocument());
      expect(screen.getByRole("button", { name: "View, 1 filter on" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Remove Favorites" }));
      await waitFor(() => expect(names()).toHaveLength(3));
    });
  });

  it("restores an archived CV from its menu with one bulk call", async () => {
    useCVManagementStore.setState({
      gallery: { ...defaultGalleryState, filters: { ...defaultGalleryState.filters, status: [CvStatus.ARCHIVED] } },
    });
    await renderGallery([cv("ar", "Archived one", { status: CvStatus.ARCHIVED })]);

    const card = screen.getByText("Archived one").closest("article") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: /^More for / }));
    const menu = screen.getByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Archive" })).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Restore" }));
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledWith("restore", ["ar"], undefined);
  });

  it("archives only the selected CVs that are not archived yet", async () => {
    await renderGallery();
    selectLatestTwo();

    const bar = bulkBar() as HTMLElement;
    expect(within(bar).queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(bar).getByRole("button", { name: "Archive" }));
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledWith("archive", ["l1", "l2"], undefined);
  });
});
