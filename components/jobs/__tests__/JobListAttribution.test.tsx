import React from "react";
import { render, screen } from "@testing-library/react";
import JobListAttribution from "../JobListAttribution";

const himalayas = (path: string) => ({
  isRemote: true,
  attribution: { name: "Himalayas", url: `https://himalayas.app/companies/acme/jobs/${path}` },
});

const careerjet = (isRemote: boolean) => ({
  isRemote,
  attribution: { name: "Careerjet", url: "https://jobviewtrack.com/v2/abc" },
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
        jobs={[
          { isRemote: true, attribution: { name: "Board B", url: "https://b.example/jobs/1" } },
          himalayas("one"),
        ]}
      />
    );

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Remote jobs from Board B",
      "Remote jobs from Himalayas",
    ]);
  });

  it("names a provider without a link when its URL is not http(s)", () => {
    render(
      <JobListAttribution
        jobs={[{ isRemote: true, attribution: { name: "Himalayas", url: "javascript:alert(1)" } }]}
      />
    );

    expect(screen.getByText("Remote jobs from Himalayas")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it('says "Jobs from" for a provider whose shown jobs are not all remote', () => {
    render(<JobListAttribution jobs={[careerjet(true), himalayas("one"), careerjet(false)]} />);

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Jobs from Careerjet",
      "Remote jobs from Himalayas",
    ]);
  });

  it("links Careerjet to its site, not to its tracking host", () => {
    render(<JobListAttribution jobs={[careerjet(false)]} />);

    expect(screen.getByRole("link", { name: "Jobs from Careerjet" })).toHaveAttribute(
      "href",
      "https://www.careerjet.com"
    );
  });

  it("renders nothing when no job carries an attribution", () => {
    const { container } = render(<JobListAttribution jobs={[{}, { attribution: null }]} />);

    expect(container).toBeEmptyDOMElement();
  });

  describe("exchange rates", () => {
    const ars = { salaryMin: 24_000_000, salaryCurrency: "ARS", salaryMinUsd: 15806, salaryMaxUsd: null };
    const usd = { salaryMin: 90000, salaryCurrency: "USD", salaryMinUsd: 90000, salaryMaxUsd: null };

    it("credits the rates after the providers when a shown salary was converted to USD", () => {
      render(<JobListAttribution jobs={[{ ...himalayas("one"), isRemote: true }, ars]} creditExchangeRates />);

      expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
        "Remote jobs from Himalayas",
        "Rates By Exchange Rate API",
      ]);
      const rates = screen.getByRole("link", { name: "Rates By Exchange Rate API" });
      expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
      expect(rates).toHaveAttribute("target", "_blank");
      expect(rates).toHaveAttribute("rel", "noopener");
    });

    it("credits the rates alone when no provider needs a credit", () => {
      render(<JobListAttribution jobs={[ars]} creditExchangeRates />);

      expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Rates By Exchange Rate API"]);
    });

    it("credits the rates whenever the page filters with them, even without jobs", () => {
      render(<JobListAttribution jobs={[]} exchangeRatesInUse />);

      expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Rates By Exchange Rate API"]);
    });

    it("leaves the rates out for USD salaries and on lists that do not ask for it", () => {
      const { container, unmount } = render(<JobListAttribution jobs={[usd, {}]} creditExchangeRates />);
      expect(container).toBeEmptyDOMElement();
      unmount();

      render(<JobListAttribution jobs={[ars]} />);
      expect(screen.queryByRole("link", { name: "Rates By Exchange Rate API" })).not.toBeInTheDocument();
    });
  });
});
