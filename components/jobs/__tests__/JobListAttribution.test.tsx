import React from "react";
import { render, screen } from "@testing-library/react";
import JobListAttribution from "../JobListAttribution";

const himalayas = (path: string) => ({
  attribution: { name: "Himalayas", url: `https://himalayas.app/companies/acme/jobs/${path}` },
});

describe("JobListAttribution", () => {
  it("credits each provider once, linking to its site", () => {
    render(
      <JobListAttribution
        jobs={[himalayas("one"), { attribution: null }, himalayas("two"), {}]}
      />
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("Remote jobs from Himalayas");
    expect(links[0]).toHaveAttribute("href", "https://himalayas.app");
    expect(links[0]).toHaveAttribute("target", "_blank");
    expect(links[0]).toHaveAttribute("rel", "noopener");
  });

  it("lists several providers in order of appearance", () => {
    render(
      <JobListAttribution
        jobs={[{ attribution: { name: "Board B", url: "https://b.example/jobs/1" } }, himalayas("one")]}
      />
    );

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Remote jobs from Board B",
      "Remote jobs from Himalayas",
    ]);
  });

  it("names a provider without a link when its URL is not http(s)", () => {
    render(<JobListAttribution jobs={[{ attribution: { name: "Himalayas", url: "javascript:alert(1)" } }]} />);

    expect(screen.getByText("Remote jobs from Himalayas")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("renders nothing when no job carries an attribution", () => {
    const { container } = render(<JobListAttribution jobs={[{}, { attribution: null }]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
