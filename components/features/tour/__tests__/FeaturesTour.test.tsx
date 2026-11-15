import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { tourContent } from "@/app/[locale]/features/__tests__/englishContent.harness";
import type { TourBandId } from "../../types";
import FeaturesTour from "../FeaturesTour";

const theme = createAppTheme("dark");

const visual = (id: string) => <div data-testid={`visual-${id}`}>{id} visual</div>;

const renderTour = (ids: TourBandId[]) =>
  render(
    <ThemeProvider theme={theme}>
      <FeaturesTour content={tourContent} visuals={Object.fromEntries(ids.map((id) => [id, visual(id)]))} />
    </ThemeProvider>
  );

const ALL = tourContent.bands.map((band) => band.id);

describe("FeaturesTour", () => {
  it("heads the page with the eyebrow and title, the lede, Start free and pricing", () => {
    renderTour(ALL);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(tourContent.eyebrow);
    expect(heading).toHaveTextContent(tourContent.title);
    expect(screen.getByText(tourContent.lede)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start free/ })).toHaveAttribute("href", expect.stringContaining("signup"));
    expect(screen.getByRole("link", { name: /See pricing/ })).toHaveAttribute("href", "/pricing");
  });

  it("draws one section per band with a visual, with its text, facts and links", () => {
    renderTour(ALL);

    for (const band of tourContent.bands) {
      const section = screen.getByRole("region", { name: band.title });
      expect(section).toHaveAttribute("id", band.id);
      expect(within(section).getByRole("heading", { level: 2, name: band.title })).toBeInTheDocument();
      expect(within(section).getByText(band.text)).toBeInTheDocument();
      for (const fact of band.facts) expect(within(section).getByText(fact)).toBeInTheDocument();
      expect(within(section).getByTestId(`visual-${band.id}`)).toBeInTheDocument();
      // The first link is the main one, with the arrow.
      const links = within(section).getAllByRole("link");
      expect(links[0]).toHaveTextContent(band.links[0].label);
      expect(links[0]).toHaveAttribute("href", band.links[0].href);
      for (const link of band.links.slice(1)) {
        expect(within(section).getByRole("link", { name: link.label })).toHaveAttribute("href", link.href);
      }
    }
  });

  it("leaves out a band with no visual, and its index entry", () => {
    renderTour(ALL.filter((id) => id !== "jobs"));

    const jobs = tourContent.bands.find((band) => band.id === "jobs");
    expect(document.getElementById("jobs")).toBeNull();
    expect(screen.queryByRole("heading", { level: 2, name: jobs?.title })).not.toBeInTheDocument();
    const index = screen.getByRole("navigation", { name: "Parts of Curri" });
    expect(within(index).queryByRole("link", { name: /Jobs/ })).not.toBeInTheDocument();
    expect(within(index).getAllByRole("link")).toHaveLength(ALL.length - 1);
  });

  it("numbers the index in the order of the bands shown, each linking to its band", () => {
    renderTour(["profile", "templates", "coaching"]);

    const links = within(screen.getByRole("navigation", { name: "Parts of Curri" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["#profile", "#templates", "#coaching"]);
    expect(links[0]).toHaveTextContent("01Profile");
    expect(links[1]).toHaveTextContent("02Templates");
    expect(links[2]).toHaveTextContent("03Coaching");
    links.forEach((link) => expect(document.getElementById((link.getAttribute("href") ?? "").slice(1))).not.toBeNull());
  });

  it("draws no index and no band with no visuals", () => {
    renderTour([]);

    expect(screen.queryByRole("navigation", { name: "Parts of Curri" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("region")).toHaveLength(1);
  });
});
