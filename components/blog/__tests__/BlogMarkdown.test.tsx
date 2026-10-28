/**
 * The blog's markdown renderer. react-markdown is ESM only and mapped to a
 * stand-in in Jest, so these tests read the options BlogMarkdown gives it and
 * render its element components directly.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import Markdown, { type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { BlogImage } from "@/types/blog.types";
import BlogMarkdown from "../BlogMarkdown";

jest.mock("react-markdown", () => ({ __esModule: true, default: jest.fn(() => null) }));
jest.mock("next/link", () => {
  const { forwardRef } = jest.requireActual("react");
  return {
    __esModule: true,
    default: forwardRef(function MockNextLink(
      { href, children, ...rest }: { href: string; children: React.ReactNode },
      ref: React.Ref<HTMLAnchorElement>
    ) {
      return (
        <a ref={ref} href={href} data-next-link="" {...rest}>
          {children}
        </a>
      );
    }),
  };
});

const mockMarkdown = Markdown as unknown as jest.Mock;

const images: BlogImage[] = [
  { url: "/blog/images/tailor-your-cv/editor.png", alt: "The CV editor", width: 1440, height: 900 },
];

type ElementComponent = React.ComponentType<Record<string, unknown>>;

/** The options BlogMarkdown passed to react-markdown, and its component for `tag`. */
function renderMarkdown(markdown = "## Hello") {
  render(<BlogMarkdown markdown={markdown} images={images} />);
  const options = mockMarkdown.mock.calls[mockMarkdown.mock.calls.length - 1][0] as Options;
  const component = (tag: string) => (options.components as Record<string, ElementComponent>)[tag];
  return { options, component };
}

describe("BlogMarkdown", () => {
  it("renders the markdown with GitHub-flavored markdown and drops raw HTML", () => {
    const { options } = renderMarkdown("Hi <script>alert(1)</script> <b>bold</b>");

    expect(options.children).toBe("Hi <script>alert(1)</script> <b>bold</b>");
    expect(options.skipHtml).toBe(true);
    expect(options.remarkPlugins).toEqual([remarkGfm]);
    // No rehype-raw or other HTML plugin, and react-markdown's default URL check (no javascript: links).
    expect(options.rehypePlugins).toBeUndefined();
    expect(options.urlTransform).toBeUndefined();
    expect(options.allowElement).toBeUndefined();
  });

  it("renders a heading 1 of the body as an h2: the post's title is the page's only H1", () => {
    const { component } = renderMarkdown();
    const H1 = component("h1");
    const H3 = component("h3");

    render(
      <>
        <H1>Section</H1>
        <H3>Subsection</H3>
      </>
    );

    expect(screen.getByRole("heading", { level: 2, name: "Section" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Subsection" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("steps the section headings down from the title with the theme's heading styles", () => {
    const { component } = renderMarkdown();
    const [H2, H3, H4] = ["h2", "h3", "h4"].map(component);

    render(
      <>
        <H2>Section</H2>
        <H3>Subsection</H3>
        <H4>Detail</H4>
      </>
    );

    expect(screen.getByRole("heading", { level: 2 })).toHaveClass("MuiTypography-h3");
    expect(screen.getByRole("heading", { level: 3 })).toHaveClass("MuiTypography-h4");
    expect(screen.getByRole("heading", { level: 4 })).toHaveClass("MuiTypography-h5");
  });

  it("keeps ids, aria and data attributes, so footnote links reach their notes and back", () => {
    const { component } = renderMarkdown();
    const [A, Li, H2] = ["a", "li", "h2"].map(component);

    render(
      <>
        <A href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">
          1
        </A>
        <H2 id="footnote-label">Footnotes</H2>
        <ol>
          <Li id="user-content-fn-1">
            Note.{" "}
            <A href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1">
              back
            </A>
          </Li>
        </ol>
        <A href="/pricing" id="pricing-link" data-kind="site" className="dropped" node={{ type: "element" }}>
          Pricing
        </A>
      </>
    );

    const reference = screen.getByRole("link", { name: "1" });
    expect(reference).toHaveAttribute("id", "user-content-fnref-1");
    expect(reference).toHaveAttribute("data-footnote-ref");
    expect(reference).toHaveAttribute("aria-describedby", "footnote-label");
    expect(reference).not.toHaveAttribute("target");
    expect(screen.getByRole("heading", { level: 2, name: "Footnotes" })).toHaveAttribute("id", "footnote-label");
    expect(screen.getByRole("listitem")).toHaveAttribute("id", "user-content-fn-1");
    const backReference = screen.getByRole("link", { name: "Back to reference 1" });
    expect(backReference).toHaveAttribute("href", "#user-content-fnref-1");
    expect(backReference).toHaveAttribute("data-footnote-backref");
    const site = screen.getByRole("link", { name: "Pricing" });
    expect(site).toHaveAttribute("data-next-link");
    expect(site).toHaveAttribute("id", "pricing-link");
    expect(site).toHaveAttribute("data-kind", "site");
    expect(site).not.toHaveClass("dropped");
    expect(site).not.toHaveAttribute("node");
  });

  it("links a page of the site with next/link, in the same tab", () => {
    const A = renderMarkdown().component("a");

    render(<A href="/features/resume-builder">the resume builder</A>);

    const link = screen.getByRole("link", { name: "the resume builder" });
    expect(link).toHaveAttribute("href", "/features/resume-builder");
    expect(link).toHaveAttribute("data-next-link");
    expect(link).not.toHaveAttribute("target");
  });

  it.each([
    ["another site", "https://example.com/guide"],
    ["a protocol-relative URL", "//example.com/guide"],
  ])("opens %s in a new tab with a plain link", (_label, href) => {
    const A = renderMarkdown().component("a");

    render(<A href={href}>elsewhere</A>);

    const link = screen.getByRole("link", { name: "elsewhere" });
    expect(link).toHaveAttribute("href", href);
    expect(link).not.toHaveAttribute("data-next-link");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps a link to a section of the post in the same tab", () => {
    const A = renderMarkdown().component("a");

    render(<A href="#step-2">step 2</A>);

    const link = screen.getByRole("link", { name: "step 2" });
    expect(link).not.toHaveAttribute("data-next-link");
    expect(link).not.toHaveAttribute("target");
  });

  it("gives a stored image its width and height, loads it lazily and lets it open full size", () => {
    const Img = renderMarkdown().component("img");

    render(<Img src="/blog/images/tailor-your-cv/editor.png" alt="Editing a CV" />);

    const image = screen.getByRole("img", { name: "Editing a CV" });
    expect(image.tagName).toBe("IMG");
    expect(screen.getByRole("button", { name: "Open image full size: Editing a CV" })).toContainElement(image);
    expect(image).toHaveAttribute("src", "/blog/images/tailor-your-cv/editor.png");
    expect(image).toHaveAttribute("width", "1440");
    expect(image).toHaveAttribute("height", "900");
    expect(image).toHaveAttribute("loading", "lazy");
  });

  it("falls back to the stored alt text when the markdown has none", () => {
    const Img = renderMarkdown().component("img");

    render(<Img src="/blog/images/tailor-your-cv/editor.png" alt="" />);

    expect(screen.getByRole("img", { name: "The CV editor" })).toBeInTheDocument();
  });

  it("leaves an image that is not stored with the post unsized", () => {
    const Img = renderMarkdown().component("img");

    render(<Img src="/blog/images/other-post/chart.png" alt="A chart" />);

    const image = screen.getByRole("img", { name: "A chart" });
    expect(image).not.toHaveAttribute("width");
    expect(image).not.toHaveAttribute("height");
    expect(image).toHaveAttribute("loading", "lazy");
  });

  it("renders a table as the site's table, header cells as th, with the column alignment", () => {
    const { component } = renderMarkdown();
    const [Table, Thead, Tbody, Tr, Th, Td] = ["table", "thead", "tbody", "tr", "th", "td"].map(component);

    render(
      <Table>
        <Thead>
          <Tr>
            <Th>Plan</Th>
            <Th style={{ textAlign: "right" }}>Price</Th>
          </Tr>
        </Thead>
        <Tbody>
          <Tr>
            <Td>Free</Td>
            <Td style={{ textAlign: "right" }}>$0</Td>
          </Tr>
        </Tbody>
      </Table>
    );

    expect(screen.getByRole("columnheader", { name: "Price" })).toHaveStyle({ textAlign: "right" });
    expect(screen.getByRole("columnheader", { name: "Plan" }).tagName).toBe("TH");
    expect(screen.getByRole("cell", { name: "$0" })).toHaveStyle({ textAlign: "right" });
    expect(screen.getByRole("cell", { name: "Free" }).tagName).toBe("TD");
  });
});
