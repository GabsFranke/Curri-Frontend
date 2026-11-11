/**
 * The templates page: its h1, a row per style used by three or more
 * templates, every template in All templates, each card linking to the
 * template's page, and the hero with the closing call when the backend
 * cannot be read.
 */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { PublicTemplate } from "@/components/features/types";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import TemplatesPage, { metadata, revalidate } from "../page";

jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchAllPublicTemplates: jest.fn() }));

const mockFetchAll = fetchAllPublicTemplates as jest.Mock;
const theme = createAppTheme("dark");

const template = (n: number, styles: string[]): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: null,
  styles,
  has_photo_spot: false,
  card: `/features/professional-templates/images/key-${n}/card.webp`,
  pages: [],
});

/** Four Modern, three 3D, two Photo: Modern and 3D get a section, Photo does not. */
const LIST = [
  template(0, ["Modern", "3D"]),
  template(1, ["Modern", "3D"]),
  template(2, ["Modern", "3D", "Photo"]),
  template(3, ["Modern", "Photo"]),
];

const renderPage = async () => render(<ThemeProvider theme={theme}>{await TemplatesPage()}</ThemeProvider>);

beforeEach(() => mockFetchAll.mockResolvedValue(LIST));

describe("TemplatesPage", () => {
  it("is kept for five minutes and has the brief's metadata", () => {
    expect(revalidate).toBe(300);
    expect(metadata.title).toBe("Resume Templates");
    expect(metadata.alternates?.canonical).toBe("https://curri-ai.com/templates");
    expect(metadata.openGraph?.title).toBe("Resume Templates");
    expect(metadata.twitter?.title).toBe("Resume Templates");
    expect(String(metadata.description)).toMatch(/^Browse every Curri resume template/);
  });

  it("has one h1 reading exactly Resume templates", async () => {
    await renderPage();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Resume templates$/);
  });

  it("has a section per style with three or more templates, most used first, with an h2 and an anchor id", async () => {
    const { container } = await renderPage();

    const h2s = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(h2s).toEqual(["Modern resume templates", "3D resume templates", "All templates", "Make a CV with any template."]);
    expect(container.querySelector("#style-modern")).toBeInTheDocument();
    expect(container.querySelector("#style-3d")).toBeInTheDocument();
    expect(container.querySelector("#style-photo")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Photo resume templates" })).not.toBeInTheDocument();
  });

  it("links the styles with their counts under the lede", async () => {
    await renderPage();

    const nav = screen.getByRole("navigation", { name: "Template styles" });
    expect(within(nav).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Modern4", "#style-modern"],
      ["3D3", "#style-3d"],
    ]);
  });

  it("shows each template in its style rows and in All templates, linking to its page with alt text", async () => {
    await renderPage();

    const modern = screen.getByRole("region", { name: "Modern templates" });
    expect(within(modern).getAllByRole("article")).toHaveLength(4);
    const all = screen.getByRole("heading", { name: "All templates" }).closest("section") as HTMLElement;
    expect(within(all).getAllByRole("article")).toHaveLength(4);
    const first = within(all).getAllByRole("article")[0];
    expect(within(first).getByRole("link", { name: "Template 0" })).toHaveAttribute("href", "/templates/key-0");
    expect(within(first).getByRole("link", { name: "Open Template 0" })).toHaveAttribute("href", "/templates/key-0");
    expect(within(first).getByRole("img", { name: "Template 0 resume template" })).toHaveAttribute(
      "src",
      "/features/professional-templates/images/key-0/card.webp"
    );
  });

  it("loads the first few previews at once and the rest lazily", async () => {
    await renderPage();

    const images = screen.getAllByRole("img", { name: "Template 0 resume template" });
    expect(images[0]).toHaveAttribute("loading", "eager");
    const last = screen.getAllByRole("img", { name: "Template 3 resume template" }).at(-1);
    expect(last).toHaveAttribute("loading", "lazy");
  });

  it("ends with the call to start free", async () => {
    await renderPage();

    expect(screen.getByRole("heading", { level: 2, name: "Make a CV with any template." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Start free with \$\d+ credit$/ })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
  });

  it("keeps the hero and the closing call, with a line saying so, when the backend cannot be read", async () => {
    mockFetchAll.mockResolvedValue(null);
    await renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Resume templates");
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "All templates" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Make a CV with any template." })).toBeInTheDocument();
  });

  it("has no style rows when no style has three templates", async () => {
    mockFetchAll.mockResolvedValue([template(0, ["Modern"]), template(1, ["Photo"])]);
    await renderPage();

    expect(screen.queryByRole("navigation", { name: "Template styles" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "All templates",
      "Make a CV with any template.",
    ]);
  });
});
