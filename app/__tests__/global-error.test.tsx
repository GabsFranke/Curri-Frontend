import React from "react";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { logError } from "@/lib/logger";
import GlobalError from "../global-error";

jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

describe("global error page", () => {
  it("renders its own html and body, with Try again and a link home", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("layout")} reset={jest.fn()} />);

    // React adds the empty head.
    expect(html).toMatch(/^<html lang="en"[^>]*>(<head><\/head>)?<body[^>]*>/);
    expect(html).toMatch(/<\/body><\/html>$/);
    expect(html).toContain("<h1");
    expect(html).toContain("Something went wrong</h1>");
    expect(html).toMatch(/<button type="button"[^>]*>Try again<\/button>/);
    expect(html).toMatch(/<a href="\/"[^>]*>Go to the home page<\/a>/);
  });

  it("takes the system's light or dark colors, without the app's theme", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("layout")} reset={jest.fn()} />);

    expect(html).toMatch(/^<html lang="en" style="color-scheme:light dark">/);
    expect(html).toMatch(/<body style="[^"]*background-color:Canvas;color:CanvasText"/);
  });

  it("logs the error", () => {
    const error = new Error("Root layout failed to render");
    render(<GlobalError error={error} reset={jest.fn()} />, { container: document });

    expect(logError).toHaveBeenCalledWith("Global error page shown", error);
  });
});
