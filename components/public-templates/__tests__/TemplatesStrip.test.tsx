/**
 * The templates band: a carousel of cards that link to each template's page,
 * a plain click that opens the preview instead, the sign-up link of Use this
 * template (signed out, back to New CV with the template) and the preview's
 * two actions.
 */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import type { PublicTemplate } from "@/components/features/types";
import TemplatesStrip from "../TemplatesStrip";

jest.mock("@auth0/nextjs-auth0");
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [], total: 0, isLoading: false }) }));

const mockUseUser = useUser as jest.Mock;

const image = (n: number, file: string) => `/features/professional-templates/images/key-${n}/${file}.webp`;
const template = (n: number): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: `About ${n}`,
  styles: ["Classic"],
  has_photo_spot: n === 1,
  card: image(n, "card"),
  pages: [image(n, "page-1"), image(n, "page-2")],
});

const list = (count: number) => Array.from({ length: count }, (_, n) => template(n));

const renderStrip = (count = 3) =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <TemplatesStrip templates={list(count)} />
    </ThemeProvider>
  );

const SIGN_UP = (id: string) =>
  `/auth/login?screen_hint=signup&returnTo=${encodeURIComponent(`/dashboard/my-cvs/new?templateId=${id}`)}`;

const marquee = () => screen.getByRole("region", { name: "Templates" });
const cards = () => within(marquee()).getAllByRole("article");

beforeEach(() => mockUseUser.mockReturnValue({ user: undefined }));

describe("TemplatesStrip", () => {
  it("heads the band with the number of templates and links to start free", () => {
    renderStrip(3);

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^3 templates\.$/);
    expect(screen.getByRole("link", { name: /Start free with/ })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
  });

  it("has no See all templates link, as this is that page", () => {
    renderStrip(3);

    expect(screen.queryByRole("link", { name: "See all templates" })).not.toBeInTheDocument();
  });

  it("holds every template in the marquee, the second copy hidden and inert", () => {
    const { container } = renderStrip(3);

    expect(cards().map((card) => card.getAttribute("aria-label"))).toEqual(["Template 0", "Template 1", "Template 2"]);
    const copy = container.querySelector(".copy") as HTMLElement;
    expect(copy).toHaveAttribute("aria-hidden", "true");
    expect(copy).toHaveAttribute("inert");
    expect(copy.querySelectorAll("article")).toHaveLength(3);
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
        <TemplatesStrip templates={list(24)} />
      </ThemeProvider>
    );
    expect(seconds()).toBeCloseTo(140, 1);
  });

  it("pauses and plays the marquee", () => {
    renderStrip(2);

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(marquee()).toHaveAttribute("data-paused", "true");
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(marquee()).toHaveAttribute("data-paused", "false");
  });

  it("links each card's thumbnail and title to the template's page, with alt text on the preview", () => {
    renderStrip(3);

    const second = cards()[1];
    expect(within(second).getByRole("link", { name: "Template 1" })).toHaveAttribute("href", "/templates/key-1");
    expect(within(second).getByRole("link", { name: "Open Template 1" })).toHaveAttribute("href", "/templates/key-1");
    expect(within(second).getByRole("img", { name: "Template 1 resume template" })).toHaveAttribute("src", image(1, "card"));
  });

  it("loads the first four previews of the first copy at once and the rest lazily", () => {
    renderStrip(5);

    const loading = (n: number) =>
      within(cards()[n]).getByRole("img", { name: `Template ${n} resume template` }).getAttribute("loading");
    expect([0, 3, 4].map(loading)).toEqual(["eager", "eager", "lazy"]);
  });

  it("sends a visitor through sign-up with Use this template", () => {
    renderStrip(3);

    expect(within(cards()[1]).getByRole("link", { name: "Use this template" })).toHaveAttribute("href", SIGN_UP("tpl-1"));
  });

  it("links Use this template straight to New CV when the visitor is signed in", () => {
    mockUseUser.mockReturnValue({ user: { sub: "auth0|1" } });
    renderStrip(2);

    expect(within(cards()[0]).getByRole("link", { name: "Use this template" })).toHaveAttribute(
      "href",
      "/dashboard/my-cvs/new?templateId=tpl-0"
    );
  });

  it("opens the preview at the clicked template on a plain click, without navigating, and steps through the same cards", () => {
    renderStrip(3);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // fireEvent returns false when a handler called preventDefault.
    expect(fireEvent.click(within(cards()[1]).getByRole("link", { name: "Template 1" }))).toBe(false);

    const dialog = screen.getByRole("dialog", { name: "Template 1" });
    expect(within(dialog).getByText("2 of 3")).toBeInTheDocument();
    expect(within(dialog).getByText("Photo · Classic")).toBeInTheDocument();
    expect(Array.from(dialog.querySelectorAll("img")).map((img) => img.getAttribute("src"))).toEqual([
      image(1, "page-1"),
      image(1, "page-2"),
    ]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Next template" }));
    expect(screen.getByRole("dialog", { name: "Template 2" })).toBeInTheDocument();
  });

  it("opens the preview from the thumbnail link too", () => {
    renderStrip(3);

    fireEvent.click(within(cards()[2]).getByRole("link", { name: "Open Template 2" }));

    expect(screen.getByRole("dialog", { name: "Template 2" })).toBeInTheDocument();
  });

  it("leaves a ctrl, cmd, shift or middle click to the browser", () => {
    renderStrip(3);

    const link = within(cards()[0]).getByRole("link", { name: "Template 0" });
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      expect(fireEvent.click(link, modifier)).toBe(true);
    }
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("gives the preview a quiet Template page link and the contained Use this template", () => {
    renderStrip(3);

    fireEvent.click(within(cards()[1]).getByRole("link", { name: "Template 1" }));

    const dialog = screen.getByRole("dialog", { name: "Template 1" });
    expect(within(dialog).getByRole("link", { name: "Template page" })).toHaveAttribute("href", "/templates/key-1");
    expect(within(dialog).getByRole("link", { name: "Use this template" })).toHaveAttribute("href", SIGN_UP("tpl-1"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  });
});
