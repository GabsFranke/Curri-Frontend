/**
 * The templates page: the feature page's layout with a carousel band of every
 * template, each card a link to the template's page, and the hero, steps and
 * FAQ from the page's content. Without the backend the page keeps its drawn
 * hero and loses the band.
 */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import type { PublicTemplate } from "@/components/features/types";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import { templatesContent } from "../../features/__tests__/englishContent.harness";
import TemplatesPage, { generateMetadata, revalidate } from "../page";

jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchAllPublicTemplates: jest.fn() }));
jest.mock("../../features/loadRelatedPosts", () => ({ loadRelatedPosts: jest.fn().mockResolvedValue([]) }));
jest.mock("@auth0/nextjs-auth0");
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [], total: 0, isLoading: false }) }));

const mockFetchAll = fetchAllPublicTemplates as jest.Mock;
const mockUseUser = useUser as jest.Mock;
const theme = createAppTheme("dark");

const image = (n: number, file: string) => `/features/professional-templates/images/key-${n}/${file}.webp`;
const template = (n: number, styles: string[] = ["Classic"]): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: `About ${n}`,
  styles,
  has_photo_spot: n === 0,
  card: image(n, "card"),
  pages: [image(n, "page-1"), image(n, "page-2")],
});

const LIST = [template(0), template(1), template(2), template(3)];

const renderPage = async () => render(<ThemeProvider theme={theme}>{await TemplatesPage()}</ThemeProvider>);

/** The band's marquee; its second copy is hidden from assistive tech, so queries by role see the first only. */
const marquee = () => screen.getByRole("region", { name: "Templates" });

beforeEach(() => {
  mockFetchAll.mockResolvedValue(LIST);
  mockUseUser.mockReturnValue({ user: undefined });
});

describe("TemplatesPage", () => {
  it("reads the templates in the page's locale", async () => {
    await renderPage();

    expect(mockFetchAll).toHaveBeenCalledWith("en");
  });

  it("is kept for five minutes and takes its metadata from the page's content", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ locale: "en" }) });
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

  it("keeps the drawn hero with fewer than three templates, and the band", async () => {
    mockFetchAll.mockResolvedValue([template(0, ["Modern"]), template(1, ["Photo"])]);
    await renderPage();

    expect(screen.getByRole("img", { name: /Classic, Modern and Compact/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "2 templates." })).toBeInTheDocument();
  });

  it("has the drawn hero and no band when the backend cannot be read", async () => {
    mockFetchAll.mockResolvedValue(null);
    await renderPage();

    expect(screen.getByRole("img", { name: /Classic, Modern and Compact/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^\d+ templates\.$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Templates" })).not.toBeInTheDocument();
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

describe("the templates band", () => {
  it("is the carousel: a marquee headed with the number of templates", async () => {
    await renderPage();

    expect(screen.getByRole("heading", { level: 2, name: "4 templates." })).toBeInTheDocument();
    expect(marquee()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("has one card link to each template's page in the first copy, in order", async () => {
    await renderPage();

    const cards = within(marquee()).getAllByRole("article");
    expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual(LIST.map((item) => item.name));
    for (const [n, card] of cards.entries()) {
      expect(within(card).getByRole("link", { name: `Template ${n}` })).toHaveAttribute("href", `/templates/key-${n}`);
    }
  });

  it("has no filter chips and no See all templates link", async () => {
    await renderPage();

    expect(screen.queryByRole("group", { name: "Filter by style" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "See all templates" })).not.toBeInTheDocument();
  });
});
