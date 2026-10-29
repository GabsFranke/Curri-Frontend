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
  it("shows the CVs in recency groups, Latest first", async () => {
    await renderGallery();

    const regions = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
    expect(regions).toEqual(["Latest", "Last 30 days", "Older"]);
    expect(within(group("Latest")).getByText("Latest one")).toBeInTheDocument();
    expect(within(group("Latest")).getByText("Latest two")).toBeInTheDocument();
    expect(within(group("Last 30 days")).getByText("Month one")).toBeInTheDocument();
    expect(within(group("Older")).getByText("Old one")).toBeInTheDocument();
  });

  it("offers New CV in the header, a link to the New CV page", async () => {
    await renderGallery();

    const newCv = screen.getByRole("link", { name: "New CV" });
    expect(newCv).toHaveAttribute("href", "/dashboard/my-cvs/new");
    expect(newCv.closest("header")).toHaveTextContent("My CVs");
  });

  it("hides archived CVs until Show asks for them", async () => {
    await renderGallery();

    expect(screen.queryByText("Archived one")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show 1 archived" }));

    expect(await screen.findByText("Archived one")).toBeInTheDocument();
    expect(useCVManagementStore.getState().gallery.filters.status).toEqual([CvStatus.ARCHIVED]);
    expect(screen.queryByRole("button", { name: /^Show \d+ archived$/ })).not.toBeInTheDocument();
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

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Search CVs" }), { key: "a", ctrlKey: true });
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
      expect(within(menu).getByRole("group", { name: "Delete this CV?" })).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      fireEvent.keyDown(menu, { key: "a", ctrlKey: true });
      expect(selectedCount()).toBe("1 selected");

      fireEvent.keyDown(menu, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      expect(selectedCount()).toBe("1 selected");
      expect(mockApi.deleteCv).not.toHaveBeenCalled();
    });

    it("in the tags dialog", async () => {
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

  it("asks before deleting, listing five names and how many more, and says their applications stay", async () => {
    // Two of the seven CVs were sent: three applications in all.
    const many = Array.from({ length: 7 }, (_, i) =>
      cv(`c${i + 1}`, `CV number ${i + 1}`, { updated_at: daysAgo(1), application_count: i < 2 ? i + 1 : 0 })
    );
    await renderGallery(many);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select all in Latest" }));
    fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("dialog", { name: "Delete 7 CVs?" });
    for (let i = 1; i <= 5; i += 1) expect(within(dialog).getByText(`CV number ${i}`)).toBeInTheDocument();
    expect(within(dialog).queryByText("CV number 6")).not.toBeInTheDocument();
    expect(within(dialog).getByText("and 2 more")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Their 3 applications stay on the Applications page, without a CV\./)
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/can't undo this/)).toBeInTheDocument();

    // Keys in the dialog are not the gallery's: Esc closes the dialog, the selection stays.
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(bulkBar() as HTMLElement).getByText("7 selected")).toBeInTheDocument();

    fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" }));
    const again = await screen.findByRole("dialog", { name: "Delete 7 CVs?" });
    await act(async () => {
      fireEvent.click(within(again).getByRole("button", { name: "Delete" }));
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledTimes(1);
    expect(mockApi.bulkCvAction).toHaveBeenCalledWith(
      "delete",
      many.map((item) => item.id),
      undefined
    );
    await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    // The dialog and the bar are gone: the focus is back on the gallery, not the page.
    await waitFor(() =>
      expect(document.activeElement).toContainElement(screen.getByRole("textbox", { name: "Search CVs" }))
    );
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
      fireEvent.click(screen.getByRole("checkbox", { name: "Select all in Latest" }));

      fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Archive" }));

      expect(bulkBar()).toHaveAttribute("aria-busy", "true");
      expect(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" })).toBeDisabled();
      await act(async () => finish());
      await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    });

    it("says Deleting... with a spinner on the delete dialog's button", async () => {
      await renderGallery();
      fireEvent.click(screen.getByRole("checkbox", { name: "Select all in Latest" }));
      fireEvent.click(within(bulkBar() as HTMLElement).getByRole("button", { name: "Delete" }));
      const dialog = await screen.findByRole("dialog", { name: "Delete 2 CVs?" });

      fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

      expect(within(dialog).getByRole("button", { name: "Deleting..." })).toBeDisabled();
      expect(within(dialog).getByRole("progressbar")).toBeInTheDocument();
      await act(async () => finish());
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
  });

  it("brings the focus back to the gallery when a bar action ends the selection", async () => {
    await renderGallery();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all in Latest" }));
    const favorite = within(bulkBar() as HTMLElement).getByRole("button", { name: "Favorite" });
    favorite.focus();

    await act(async () => {
      fireEvent.click(favorite);
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledWith("favorite", ["l1", "l2"], undefined);
    await waitFor(() => expect(bulkBar()).not.toBeInTheDocument());
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toContainElement(screen.getByRole("textbox", { name: "Search CVs" }));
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

  it("groups by the option chosen in the Group by menu", async () => {
    await renderGallery();

    fireEvent.click(screen.getByRole("button", { name: /^Group/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Status" }));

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

    fireEvent.click(screen.getByRole("button", { name: /^Group/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Seniority" }));
    await waitFor(() =>
      expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual([
        "Senior",
        "No target role",
      ])
    );

    fireEvent.click(screen.getByRole("button", { name: /^Group/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Role" }));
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
          tags: ["remote", "react", "urgent"],
        }),
      ]);
      const card = screen.getByRole("article", { name: "Finalized one" });
      expect(within(card).getByRole("button", { name: "Open Finalized one" })).toBeInTheDocument();
      expect(within(card).getByText("Finalized").querySelector("[data-status]")).toHaveAttribute("data-status", "Finalized");
      expect(within(card).getByLabelText("3 applications")).toBeInTheDocument();
      expect(within(within(card).getByRole("list", { name: "Tags" })).getAllByRole("listitem").map((tag) => tag.textContent)).toEqual([
        "remote",
        "react",
        "+1",
      ]);
    });

    it("adds the CV to the chat from its button and from its menu", async () => {
      useChatContextStore.getState().reset();
      await renderGallery();
      const card = screen.getByRole("article", { name: "Latest one" });

      fireEvent.click(within(card).getByRole("button", { name: "Add to chat" }));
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

    it("downloads a finalized CV's PDF and duplicates and archives from the menu", async () => {
      mockApi.getCvDownloadUrl.mockResolvedValue({ data: { downloadUrl: "https://files.example/cv.pdf?sig=1" } });
      mockApi.duplicateCv.mockResolvedValue({});
      mockApi.archiveCv.mockResolvedValue({});
      await renderGallery([cv("f1", "Finalized one", { status: CvStatus.FINALIZED })]);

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
      const confirm = within(menu).getByRole("group", { name: "Delete this CV?" });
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
        within(within(menu).getByRole("group", { name: "Delete this CV?" })).getByRole("menuitem", { name: "Delete" })
      );
      await waitFor(() => expect(mockApi.deleteCv).toHaveBeenCalledWith("l1"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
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
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all in Latest" }));

    const bar = bulkBar() as HTMLElement;
    expect(within(bar).queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(bar).getByRole("button", { name: "Archive" }));
    });

    expect(mockApi.bulkCvAction).toHaveBeenCalledWith("archive", ["l1", "l2"], undefined);
  });
});
