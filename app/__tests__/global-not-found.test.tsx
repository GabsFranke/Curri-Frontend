/** The 404 for a URL no route matches: a whole document with the same content as the layout's 404 page. */

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import GlobalNotFound from "../global-not-found";

jest.mock("@mui/material-nextjs/v16-appRouter", () => ({
  AppRouterCacheProvider: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
jest.mock("../[locale]/RootLayoutClient", () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => (
    <ThemeProvider theme={createAppTheme("dark")}>{children}</ThemeProvider>
  ),
}));

describe("global 404 page", () => {
  it("renders its own html and body with the 404 content and the links home and to the job board", () => {
    const html = renderToStaticMarkup(<GlobalNotFound />);

    expect(html).toMatch(/^<html lang="en"[^>]*>/);
    expect(html).toMatch(/<\/body><\/html>$/);
    expect(html).toContain("Page not found.");
    expect(html).toContain("This page does not exist.");
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Go to the home page<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/jobs"[^>]*>Browse jobs<\/a>/);
  });
});
