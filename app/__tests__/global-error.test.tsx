import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import GlobalError from "../global-error";

describe("global error page", () => {
  it("renders its own html and body, with Try again and a link home", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("layout")} reset={jest.fn()} />);

    // React adds the empty head.
    expect(html).toMatch(/^<html lang="en">(<head><\/head>)?<body[^>]*>/);
    expect(html).toMatch(/<\/body><\/html>$/);
    expect(html).toContain("<h1");
    expect(html).toContain("Something went wrong</h1>");
    expect(html).toMatch(/<button type="button"[^>]*>Try again<\/button>/);
    expect(html).toContain('<a href="/">Go to the home page</a>');
  });
});
