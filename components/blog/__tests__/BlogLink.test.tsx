import type { ReactElement } from "react";
import { render as rtlRender, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import BlogLink from "../BlogLink";

// Two live locales, and the real locale-aware navigation (the jest config maps it to an English-only stand-in).
jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);

// The real link reads the visitor's locale (Spanish here) from the provider.
const render = (ui: ReactElement) =>
  rtlRender(
    <NextIntlClientProvider locale="es" messages={{}}>
      {ui}
    </NextIntlClientProvider>
  );

const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

describe("BlogLink", () => {
  it("keeps a path that names its locale there, without prefixing it twice", () => {
    render(
      <>
        <BlogLink href="/es/features/resume-builder">builder</BlogLink>
        <BlogLink href="/es">home</BlogLink>
        <BlogLink href="/es?x=1">query</BlogLink>
        <BlogLink href="/es/blog/a-post#intro">post</BlogLink>
      </>
    );

    expect(hrefOf("builder")).toBe("/es/features/resume-builder");
    expect(hrefOf("home")).toBe("/es");
    expect(hrefOf("query")).toBe("/es?x=1");
    expect(hrefOf("post")).toBe("/es/blog/a-post#intro");
  });

  it("takes a path that names no locale into the visitor's, and is not fooled by one that only starts with a locale's letters", () => {
    render(
      <>
        <BlogLink href="/features/job-search">search</BlogLink>
        <BlogLink href="/estimates/x">estimates</BlogLink>
      </>
    );

    expect(hrefOf("search")).toBe("/es/features/job-search");
    expect(hrefOf("estimates")).toBe("/es/estimates/x");
  });

  it("leaves a file and an image where they are", () => {
    render(<BlogLink href="/blog/images/a-post/cover.webp">cover</BlogLink>);

    expect(hrefOf("cover")).toBe("/blog/images/a-post/cover.webp");
  });
});
