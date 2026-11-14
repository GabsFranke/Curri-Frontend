/**
 * One template's page: metadata, h1, the two pages on paper, the facts built
 * only from the template's data, the other templates, the structured data,
 * and a 404 for an unknown key.
 */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { PublicTemplate } from "@/components/features/types";
import { fetchAllPublicTemplates, fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";
import TemplatePage, { generateMetadata, revalidate } from "../page";

jest.mock("@/lib/templates/publicTemplatesServer", () => ({
  fetchAllPublicTemplates: jest.fn(),
  fetchPublicTemplate: jest.fn(),
}));
jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: undefined }) }));

const mockFetchOne = fetchPublicTemplate as jest.Mock;
const mockFetchAll = fetchAllPublicTemplates as jest.Mock;
const theme = createAppTheme("dark");

const images = (key: string) => `/features/professional-templates/images/${key}`;
const template = (n: number, styles: string[], extra: Partial<PublicTemplate> = {}): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: `Description of template ${n}.`,
  styles,
  has_photo_spot: false,
  card: `${images(`key-${n}`)}/card.webp`,
  pages: [`${images(`key-${n}`)}/page-1.webp`, `${images(`key-${n}`)}/page-2.webp`],
  ...extra,
});

const props = (key: string) => ({ params: Promise.resolve({ locale: "en", key }) });
const renderPage = async (key = "key-0") =>
  render(<ThemeProvider theme={theme}>{await TemplatePage(props(key))}</ThemeProvider>);

const jsonLd = (container: HTMLElement) =>
  [...container.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent ?? ""));

const OTHERS = [template(1, ["Classic"]), template(2, ["Modern"]), template(3, ["Modern", "Photo"])];

beforeEach(() => {
  mockFetchOne.mockReset();
  mockFetchAll.mockReset();
  mockFetchOne.mockResolvedValue(template(0, ["Modern", "Photo"], { has_photo_spot: true }));
  mockFetchAll.mockResolvedValue([template(0, ["Modern", "Photo"]), ...OTHERS]);
});

describe("the page's locale", () => {
  it("is what the template, the others and the metadata are read in", async () => {
    const es = { params: Promise.resolve({ locale: "es", key: "key-0" }) };

    await generateMetadata(es);
    await TemplatePage(es);

    expect(mockFetchOne).toHaveBeenCalledWith("key-0", "es");
    expect(mockFetchAll).toHaveBeenCalledWith("es");
  });
});

describe("generateMetadata", () => {
  it("titles, describes and addresses the template", async () => {
    const metadata = await generateMetadata(props("key-0"));

    expect(metadata.title).toBe("Template 0 Resume Template");
    expect(metadata.description).toBe("Description of template 0.");
    expect(metadata.alternates?.canonical).toBe("https://curri-ai.com/templates/key-0");
    expect(metadata.openGraph).toMatchObject({ title: "Template 0 Resume Template", description: "Description of template 0." });
    expect(metadata.twitter).toMatchObject({ title: "Template 0 Resume Template", description: "Description of template 0." });
  });

  it("cuts a long description at a word boundary within 160 characters, with no ellipsis", async () => {
    mockFetchOne.mockResolvedValue(template(0, [], { description: "lorem ipsum ".repeat(30).trim() }));

    const description = String((await generateMetadata(props("key-0"))).description);

    expect(description.length).toBeLessThanOrEqual(160);
    expect(description).toMatch(/(lorem|ipsum)$/);
    expect(description).not.toMatch(/[…]|\.\.\.$/);
  });

  it("is not indexed for an unknown key", async () => {
    mockFetchOne.mockResolvedValue(null);

    await expect(generateMetadata(props("gone"))).resolves.toMatchObject({ robots: { index: false, follow: false } });
  });

  // The page reaches its error page; a rejected metadata would render no robots tag at all.
  it("is not indexed when the template cannot be read", async () => {
    mockFetchOne.mockRejectedValue(new Error("Public template request failed with 503"));

    await expect(generateMetadata(props("key-0"))).resolves.toMatchObject({ robots: { index: false, follow: false } });
  });
});

describe("TemplatePage", () => {
  it("is kept for five minutes", () => {
    expect(revalidate).toBe(300);
  });

  it("calls notFound() for an unknown key", async () => {
    mockFetchOne.mockResolvedValue(null);

    await expect(TemplatePage(props("gone"))).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("lets a backend failure reach the error page", async () => {
    const error = new Error("Public template request failed with 503");
    mockFetchOne.mockRejectedValue(error);

    await expect(TemplatePage(props("key-0"))).rejects.toBe(error);
  });

  it("has one h1, the breadcrumb and the description", async () => {
    await renderPage();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Template 0 resume template$/);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Templates", "/templates"],
    ]);
    expect(crumbs).toHaveTextContent("Template 0");
    expect(screen.getByText("Description of template 0.")).toBeInTheDocument();
  });

  it("shows both pages with their alt text, the first loaded at once", async () => {
    await renderPage();

    const one = screen.getByRole("img", { name: "Template 0 resume template, page 1" });
    expect(one).toHaveAttribute("src", `${images("key-0")}/page-1.webp`);
    expect(one).toHaveAttribute("loading", "eager");
    expect(screen.getByRole("img", { name: "Template 0 resume template, page 2" })).toHaveAttribute("loading", "lazy");
  });

  it("falls back to the card image when no page exists yet", async () => {
    mockFetchOne.mockResolvedValue(template(0, ["Modern"], { pages: [] }));
    await renderPage();

    expect(screen.getByRole("img", { name: "Template 0 resume template, page 1" })).toHaveAttribute("src", `${images("key-0")}/card.webp`);
    expect(screen.queryByRole("img", { name: /page 2/ })).not.toBeInTheDocument();
  });

  it("lists the styles as plain text with no links, and shows the photo spot", async () => {
    await renderPage();

    const facts = screen.getByText("Styles").closest("dl") as HTMLElement;
    expect(within(facts).getByText("Styles").nextSibling).toHaveTextContent("Modern, Photo");
    expect(within(facts).queryByRole("link")).not.toBeInTheDocument();
    expect(within(facts).getByText("Photo spot").nextSibling).toHaveTextContent("Yes");
    expect(within(facts).queryByText(/3D pictures drawn/)).not.toBeInTheDocument();
    expect(within(facts).queryByText(/applicant tracking/)).not.toBeInTheDocument();
  });

  it("says No for a template without a photo spot", async () => {
    mockFetchOne.mockResolvedValue(template(0, ["Modern"], { has_photo_spot: false }));
    await renderPage();

    expect(screen.getByText("Photo spot").nextSibling).toHaveTextContent("No");
  });

  it("states the 3D and ATS facts only when those styles are present", async () => {
    mockFetchOne.mockResolvedValue(template(0, ["3D", "ATS"]));
    await renderPage();

    expect(screen.getByText("3D pictures drawn from the template's scene")).toBeInTheDocument();
    expect(screen.getByText("Built for applicant tracking systems")).toBeInTheDocument();
  });

  it("never infers ATS from the description or the other styles", async () => {
    mockFetchOne.mockResolvedValue(template(0, ["Classic"], { description: "A clean, ATS-friendly layout." }));
    await renderPage();

    expect(screen.queryByText("Built for applicant tracking systems")).not.toBeInTheDocument();
  });

  it("has Use this template, going through sign-up for a visitor, and the price line", async () => {
    await renderPage();

    expect(screen.getByRole("link", { name: "Use this template" })).toHaveAttribute("href", expect.stringContaining("/auth/login"));
    expect(screen.getByRole("link", { name: "Use this template" }).getAttribute("href")).toContain("tpl-0");
    expect(screen.getByText(/^No subscription needed\. About \$[\d.]+ per CV with /)).toBeInTheDocument();
  });

  it("shows other templates sharing the first style, not itself, linking to their pages", async () => {
    await renderPage();

    expect(screen.getByRole("heading", { level: 2, name: "More Modern templates" })).toBeInTheDocument();
    const cards = screen.getAllByRole("article");
    expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual(["Template 2", "Template 3"]);
    expect(within(cards[0]).getByRole("link", { name: "Template 2" })).toHaveAttribute("href", "/templates/key-2");
    expect(screen.getByRole("link", { name: "All templates" })).toHaveAttribute("href", "/templates");
  });

  it("shows at most six, and the newest others when none share the first style", async () => {
    mockFetchOne.mockResolvedValue(template(0, ["Unique"]));
    mockFetchAll.mockResolvedValue([template(0, ["Unique"]), ...Array.from({ length: 8 }, (_, n) => template(n + 1, ["Classic"]))]);
    await renderPage();

    expect(screen.getByRole("heading", { level: 2, name: "More templates" })).toBeInTheDocument();
    expect(screen.getAllByRole("article").map((card) => card.getAttribute("aria-label"))).toEqual(
      [1, 2, 3, 4, 5, 6].map((n) => `Template ${n}`)
    );
  });

  it("leaves out the other templates when the list cannot be read, keeping the All templates link", async () => {
    mockFetchAll.mockResolvedValue(null);
    await renderPage();

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All templates" })).toBeInTheDocument();
  });

  it("adds a breadcrumb list and a web page with the first page as its main image", async () => {
    const { container } = await renderPage();

    const [breadcrumb, webPage] = jsonLd(container);
    expect(breadcrumb).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [
        { position: 1, name: "Home", item: "https://curri-ai.com" },
        { position: 2, name: "Templates", item: "https://curri-ai.com/templates" },
        { position: 3, name: "Template 0", item: "https://curri-ai.com/templates/key-0" },
      ],
    });
    expect(webPage).toMatchObject({
      "@type": "WebPage",
      url: "https://curri-ai.com/templates/key-0",
      primaryImageOfPage: { "@type": "ImageObject", url: `https://curri-ai.com${images("key-0")}/page-1.webp` },
    });
  });

  it("uses the card as the structured data image when there are no pages", async () => {
    mockFetchOne.mockResolvedValue(template(0, [], { pages: [] }));
    const { container } = await renderPage();

    expect(jsonLd(container)[1].primaryImageOfPage.url).toBe(`https://curri-ai.com${images("key-0")}/card.webp`);
  });

  // JSON.parse accepts a bare "<", so this reads the raw script text.
  it("never lets a name or description close a structured data script", async () => {
    const hostile = "</script><img src=x onerror=alert(1)>";
    mockFetchOne.mockResolvedValue(template(0, ["Modern"], { name: `Bad ${hostile}`, description: hostile }));
    const { container } = await renderPage();

    const scripts = [...container.querySelectorAll('script[type="application/ld+json"]')];
    expect(scripts).toHaveLength(2);
    for (const script of scripts) {
      expect(script.innerHTML).not.toMatch(/<\/script/i);
      expect(JSON.stringify(JSON.parse(script.textContent ?? ""))).toContain(hostile);
    }
  });
});
