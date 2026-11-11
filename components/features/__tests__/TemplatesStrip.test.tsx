/**
 * The templates band: its cards, the sign-up link of Use this template (signed
 * out, back to New CV with the template) and the preview a card opens.
 */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import TemplatesStrip, { templateHref } from "../TemplatesStrip";
import type { PublicTemplate } from "../types";

jest.mock("@auth0/nextjs-auth0");
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [], total: 0, isLoading: false }) }));

const mockUseUser = useUser as jest.Mock;

const template = (n: number): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: `About ${n}`,
  styles: ["Classic"],
  has_photo_spot: n === 1,
  card: `/features/professional-templates/images/key-${n}/card.webp`,
  pages: [
    `/features/professional-templates/images/key-${n}/page-1.webp`,
    `/features/professional-templates/images/key-${n}/page-2.webp`,
  ],
});

const renderStrip = (count = 3, total = 40) =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <TemplatesStrip templates={{ data: Array.from({ length: count }, (_, n) => template(n)), total }} />
    </ThemeProvider>
  );

const SIGN_UP = (id: string) =>
  `/auth/login?screen_hint=signup&returnTo=${encodeURIComponent(`/dashboard/my-cvs/new?templateId=${id}`)}`;

beforeEach(() => mockUseUser.mockReturnValue({ user: undefined }));

describe("templateHref", () => {
  it("sends a signed-out visitor through sign-up with the whole New CV address encoded in returnTo", () => {
    const href = templateHref("a b&c", false);

    expect(href).toBe(
      "/auth/login?screen_hint=signup&returnTo=%2Fdashboard%2Fmy-cvs%2Fnew%3FtemplateId%3Da%2520b%2526c"
    );
    // One decode gives back the path Auth0 returns to, query string included.
    const returnTo = new URL(href, "https://curri-ai.com").searchParams.get("returnTo");
    expect(returnTo).toBe("/dashboard/my-cvs/new?templateId=a%20b%26c");
    expect(new URL(returnTo as string, "https://curri-ai.com").searchParams.get("templateId")).toBe("a b&c");
  });

  it("sends a signed-in visitor straight to New CV", () => {
    expect(templateHref("tpl-1", true)).toBe("/dashboard/my-cvs/new?templateId=tpl-1");
  });
});

describe("TemplatesStrip", () => {
  it("heads the band with the total, and shows a card per template with the sign-up Use this template link", () => {
    renderStrip(3, 40);

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^40 templates\.$/);
    expect(screen.getByRole("link", { name: /Start free with/ })).toHaveAttribute("href", "/auth/login?screen_hint=signup&returnTo=/dashboard");
    const marquee = screen.getByRole("region", { name: "Templates" });
    const cards = within(marquee).getAllByRole("article");
    expect(cards).toHaveLength(3);
    expect(within(cards[1]).getByRole("link", { name: "Use this template" })).toHaveAttribute("href", SIGN_UP("tpl-1"));
    expect(cards[0].querySelector("img")).toHaveAttribute("src", "/features/professional-templates/images/key-0/card.webp");
  });

  it("links to the templates page from its heading row", () => {
    renderStrip(3, 40);

    expect(screen.getByRole("link", { name: "See all templates" })).toHaveAttribute("href", "/templates");
  });

  it("links straight to New CV when the visitor is signed in", () => {
    mockUseUser.mockReturnValue({ user: { sub: "auth0|1" } });
    renderStrip(2);

    const cards = within(screen.getByRole("region", { name: "Templates" })).getAllByRole("article");
    expect(within(cards[0]).getByRole("link", { name: "Use this template" })).toHaveAttribute(
      "href",
      "/dashboard/my-cvs/new?templateId=tpl-0"
    );
  });

  it("keeps the loop at the same speed per card as the catalogue grows", () => {
    const { container, rerender } = renderStrip(12);
    const seconds = () => {
      const track = container.querySelector(".track") as HTMLElement;
      return Number(/ ([\d.]+)s linear/.exec(getComputedStyle(track).animation)?.[1]);
    };

    expect(seconds()).toBeCloseTo(70, 1);
    rerender(
      <ThemeProvider theme={createAppTheme("dark")}>
        <TemplatesStrip templates={{ data: Array.from({ length: 24 }, (_, n) => template(n)), total: 24 }} />
      </ThemeProvider>
    );
    expect(seconds()).toBeCloseTo(140, 1);
  });

  it("opens the preview on a card, with Photo then the styles, and steps through the same cards", () => {
    renderStrip(3);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const cards = within(screen.getByRole("region", { name: "Templates" })).getAllByRole("article");
    fireEvent.click(within(cards[1]).getByRole("button", { name: "Template 1" }));

    const dialog = screen.getByRole("dialog", { name: "Template 1" });
    expect(within(dialog).getByText("2 of 3")).toBeInTheDocument();
    expect(within(dialog).getByText("Photo · Classic")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Use this template" })).toHaveAttribute("href", SIGN_UP("tpl-1"));
    expect(Array.from(dialog.querySelectorAll("img")).map((image) => image.getAttribute("src"))).toEqual([
      "/features/professional-templates/images/key-1/page-1.webp",
      "/features/professional-templates/images/key-1/page-2.webp",
    ]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Next template" }));
    expect(screen.getByRole("dialog", { name: "Template 2" })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
  });

  it("pauses and plays the marquee", () => {
    renderStrip(2);

    const marquee = screen.getByRole("region", { name: "Templates" });
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(marquee).toHaveAttribute("data-paused", "true");
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(marquee).toHaveAttribute("data-paused", "false");
  });
});
