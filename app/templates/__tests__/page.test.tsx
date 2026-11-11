/**
 * The templates page: the feature page's layout with a gallery band of every
 * template, once each, with style chips that filter it through ?style=, a card
 * that opens the preview on a plain click while staying a link, and the hero,
 * steps and FAQ from the page's content. Without the backend the page keeps
 * its drawn hero and loses the gallery.
 */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import type { PublicTemplate } from "@/components/features/types";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import { templatesContent } from "../../features/featureContent";
import TemplatesPage, { metadata, revalidate } from "../page";

jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchAllPublicTemplates: jest.fn() }));
jest.mock("../../features/loadRelatedPosts", () => ({ loadRelatedPosts: jest.fn().mockResolvedValue([]) }));
jest.mock("@auth0/nextjs-auth0");
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [], total: 0, isLoading: false }) }));

// The address: a store next/navigation reads and the router writes, as Next keeps them in step.
let mockSearch = "";
const mockListeners = new Set<() => void>();
const mockReplace = jest.fn((url: string) => {
  mockSearch = url.split("?")[1] ?? "";
  mockListeners.forEach((listener) => listener());
});
jest.mock("next/navigation", () => {
  const { useSyncExternalStore } = jest.requireActual("react");
  const subscribe = (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  };
  return {
    usePathname: () => "/templates",
    useRouter: () => ({ replace: mockReplace }),
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => mockSearch, () => mockSearch)),
  };
});

const mockFetchAll = fetchAllPublicTemplates as jest.Mock;
const mockUseUser = useUser as jest.Mock;
const theme = createAppTheme("dark");

const image = (n: number, file: string) => `/features/professional-templates/images/key-${n}/${file}.webp`;
const template = (n: number, styles: string[]): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: `About ${n}`,
  styles,
  has_photo_spot: n === 0,
  card: image(n, "card"),
  pages: [image(n, "page-1"), image(n, "page-2")],
});

/** Four Modern, three 3D, two Photo: Modern and 3D get a chip, Photo does not. */
const LIST = [
  template(0, ["Modern", "3D"]),
  template(1, ["Modern", "3D"]),
  template(2, ["Modern", "3D", "Photo"]),
  template(3, ["Modern", "Photo"]),
];

const SIGN_UP = (id: string) =>
  `/auth/login?screen_hint=signup&returnTo=${encodeURIComponent(`/dashboard/my-cvs/new?templateId=${id}`)}`;

const renderPage = async () => render(<ThemeProvider theme={theme}>{await TemplatesPage()}</ThemeProvider>);

/** The gallery band, found by its heading. */
const band = () => screen.getByRole("heading", { level: 2, name: /^\d+ templates\.$/ }).closest("section") as HTMLElement;
const cards = () => within(band()).getAllByRole("article");
const chips = () => within(screen.getByRole("group", { name: "Filter by style" }));

beforeEach(() => {
  mockSearch = "";
  mockReplace.mockClear();
  mockFetchAll.mockResolvedValue(LIST);
  mockUseUser.mockReturnValue({ user: undefined });
});

describe("TemplatesPage", () => {
  it("is kept for five minutes and takes its metadata from the page's content", () => {
    expect(revalidate).toBe(300);
    expect(metadata.title).toBe(templatesContent.seo.title);
    expect(metadata.alternates?.canonical).toBe("https://curri-ai.com/templates");
    expect(metadata.openGraph?.url).toBe("https://curri-ai.com/templates");
  });

  it("has one h1 reading exactly Resume templates, with no eyebrow", async () => {
    await renderPage();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Resume templates$/);
  });

  it("shows three real templates in the hero, a 3D one in the middle", async () => {
    mockFetchAll.mockResolvedValue([template(5, ["Classic"]), template(6, ["Classic"]), template(7, ["3D"]), template(8, ["Classic"])]);
    await renderPage();

    expect(
      screen.getByRole("img", { name: "The same CV in three templates: Template 5, Template 7 and Template 6" })
    ).toBeInTheDocument();
  });

  it("keeps the drawn hero with fewer than three templates, and the gallery band", async () => {
    mockFetchAll.mockResolvedValue([template(0, ["Modern"]), template(1, ["Photo"])]);
    await renderPage();

    expect(screen.getByRole("img", { name: /Classic, Modern and Compact/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "2 templates." })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter by style" })).not.toBeInTheDocument();
  });

  it("has the drawn hero and no gallery band when the backend cannot be read", async () => {
    mockFetchAll.mockResolvedValue(null);
    await renderPage();

    expect(screen.getByRole("img", { name: /Classic, Modern and Compact/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^\d+ templates\.$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Resume templates");
    expect(screen.getByRole("heading", { level: 2, name: templatesContent.stepsTitle })).toBeInTheDocument();
  });

  it("shows the steps and the FAQ from the page's content", async () => {
    await renderPage();

    for (const step of templatesContent.steps) expect(screen.getByText(step.title)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: templatesContent.faqTitle })).toBeInTheDocument();
    for (const { question } of templatesContent.faqs) expect(screen.getByText(question)).toBeInTheDocument();
  });
});

describe("the gallery band", () => {
  it("heads the band with the number of templates and shows each template once", async () => {
    await renderPage();

    expect(screen.getByRole("heading", { level: 2, name: "4 templates." })).toBeInTheDocument();
    expect(cards()).toHaveLength(4);
    expect(cards().map((card) => card.getAttribute("aria-label"))).toEqual(LIST.map((item) => item.name));
  });

  it("links each card to its template's page, with alt text on its preview", async () => {
    await renderPage();

    const first = cards()[0];
    expect(within(first).getByRole("link", { name: "Template 0" })).toHaveAttribute("href", "/templates/key-0");
    expect(within(first).getByRole("link", { name: "Open Template 0" })).toHaveAttribute("href", "/templates/key-0");
    expect(within(first).getByRole("img", { name: "Template 0 resume template" })).toHaveAttribute("src", image(0, "card"));
    // The first three styles show as tags.
    expect(within(first).getByRole("list", { name: "Tags" })).toHaveTextContent("Modern3D");
  });

  it("sends a visitor through sign-up with Use this template", async () => {
    await renderPage();

    expect(within(cards()[1]).getByRole("link", { name: "Use this template" })).toHaveAttribute("href", SIGN_UP("tpl-1"));
  });

  it("links Use this template to New CV for a signed-in user", async () => {
    mockUseUser.mockReturnValue({ user: { sub: "auth0|1" } });
    await renderPage();

    expect(within(cards()[1]).getByRole("link", { name: "Use this template" })).toHaveAttribute(
      "href",
      "/dashboard/my-cvs/new?templateId=tpl-1"
    );
  });

  it("loads the first four previews at once and the rest lazily", async () => {
    mockFetchAll.mockResolvedValue([...LIST, template(4, ["Modern"])]);
    await renderPage();

    const loading = (n: number) => within(cards()[n]).getByRole("img", { name: `Template ${n} resume template` }).getAttribute("loading");
    expect([0, 3, 4].map(loading)).toEqual(["eager", "eager", "lazy"]);
  });

  it("offers All and a chip for each style with three or more templates, most used first, with its count", async () => {
    await renderPage();

    const buttons = chips().getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["All", "Modern4", "3D3"]);
    expect(buttons.map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
  });

  it("shows only a style's templates when its chip is chosen, and writes ?style= without scrolling", async () => {
    await renderPage();

    fireEvent.click(chips().getByRole("button", { name: /^3D/ }));

    expect(mockReplace).toHaveBeenCalledWith("/templates?style=3d", { scroll: false });
    expect(cards().map((card) => card.getAttribute("aria-label"))).toEqual(["Template 0", "Template 1", "Template 2"]);
    expect(chips().getByRole("button", { name: /^3D/ })).toHaveAttribute("aria-pressed", "true");
    expect(chips().getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(chips().getByRole("button", { name: "All" }));

    expect(mockReplace).toHaveBeenLastCalledWith("/templates", { scroll: false });
    expect(cards()).toHaveLength(4);
  });

  it("starts filtered when the address names a style, and shows all for an unknown one", async () => {
    mockSearch = "style=3d";
    const { unmount } = await renderPage();

    expect(cards()).toHaveLength(3);
    expect(chips().getByRole("button", { name: /^3D/ })).toHaveAttribute("aria-pressed", "true");
    unmount();

    mockSearch = "style=nonsense";
    await renderPage();

    expect(cards()).toHaveLength(4);
    expect(chips().getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  });

  it("opens the preview on a plain click while the card stays a link, and steps through the filtered list", async () => {
    mockSearch = "style=3d";
    await renderPage();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const link = within(cards()[1]).getByRole("link", { name: "Template 1" });
    expect(link).toHaveAttribute("href", "/templates/key-1");
    fireEvent.click(link);

    const dialog = screen.getByRole("dialog", { name: "Template 1" });
    expect(within(dialog).getByText("2 of 3")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Use this template" })).toHaveAttribute("href", SIGN_UP("tpl-1"));
    expect(within(dialog).getByRole("link", { name: "Template page" })).toHaveAttribute("href", "/templates/key-1");
    expect(Array.from(dialog.querySelectorAll("img")).map((img) => img.getAttribute("src"))).toEqual([
      image(1, "page-1"),
      image(1, "page-2"),
    ]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Next template" }));
    expect(screen.getByRole("dialog", { name: "Template 2" })).toBeInTheDocument();
  });

  it("leaves a ctrl, cmd, shift or middle click to the browser", async () => {
    await renderPage();

    const link = within(cards()[0]).getByRole("link", { name: "Template 0" });
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      // fireEvent returns false when a handler called preventDefault.
      expect(fireEvent.click(link, modifier)).toBe(true);
    }
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fireEvent.click(link)).toBe(false);
  });
});
