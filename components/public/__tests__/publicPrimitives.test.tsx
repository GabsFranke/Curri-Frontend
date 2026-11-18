/**
 * The public site's primitives: sections, titles, the logo, the FAQ and the
 * closing call to action.
 */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import {
  CtaBand,
  DisplayTitle,
  Eyebrow,
  FaqList,
  Lede,
  Logo,
  LogoMark,
  PublicContainer,
  PublicSection,
  SectionHead,
} from "..";

const theme = createAppTheme("dark");
const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const FAQS = [
  { question: "Do I need a subscription?", answer: "No. One-time credits never expire." },
  { question: "Can I edit the CV myself?", answer: "Yes. Edit any section directly." },
];

describe("PublicContainer", () => {
  it("renders its children and passes props through", () => {
    renderUi(<PublicContainer id="wrap">Inside</PublicContainer>);

    expect(screen.getByText("Inside")).toHaveAttribute("id", "wrap");
  });
});

describe("PublicSection", () => {
  it("is a section named by its title", () => {
    renderUi(
      <PublicSection id="faq" labelledBy="faqH">
        <h2 id="faqH">Questions</h2>
      </PublicSection>
    );

    const section = screen.getByRole("region", { name: "Questions" });
    expect(section.tagName).toBe("SECTION");
    expect(section).toHaveAttribute("id", "faq");
  });

  it("puts its content in the container unless it bleeds", () => {
    const { container, rerender } = renderUi(
      <PublicSection>
        <p>Band</p>
      </PublicSection>
    );
    expect(screen.getByText("Band").parentElement).not.toBe(container.querySelector("section"));

    rerender(
      <ThemeProvider theme={theme}>
        <PublicSection bleed>
          <p>Band</p>
        </PublicSection>
      </ThemeProvider>
    );
    expect(screen.getByText("Band").parentElement).toBe(container.querySelector("section"));
  });
});

describe("titles", () => {
  it("renders DisplayTitle as the heading of its level", () => {
    renderUi(
      <>
        <DisplayTitle level={1} id="hero">
          Tailored CVs
        </DisplayTitle>
        <DisplayTitle level={2}>How it works</DisplayTitle>
      </>
    );

    expect(screen.getByRole("heading", { level: 1, name: "Tailored CVs" })).toHaveAttribute("id", "hero");
    expect(screen.getByRole("heading", { level: 2, name: "How it works" })).toBeInTheDocument();
  });

  it("puts an eyebrow inside the title, so its keywords are part of the heading", () => {
    renderUi(
      <DisplayTitle level={1} eyebrow="AI resume builder">
        A resume for every job.
      </DisplayTitle>
    );

    const heading = screen.getByRole("heading", { level: 1, name: "AI resume builder A resume for every job." });
    expect(heading.firstElementChild).toHaveTextContent("AI resume builder");
    expect(heading.firstElementChild).toHaveClass("MuiTypography-overline");
  });

  it("shows the eyebrow and the lede", () => {
    renderUi(
      <>
        <Eyebrow>Pricing</Eyebrow>
        <Lede>Pay for what you use.</Lede>
      </>
    );

    expect(screen.getByText("Pricing")).toBeInTheDocument();
    expect(screen.getByText("Pay for what you use.").tagName).toBe("P");
  });

  it("composes the section head: eyebrow, title with its id, text", () => {
    renderUi(<SectionHead eyebrow="FAQ" title="Questions people ask first." titleId="faqH" text="Short answers." />);

    expect(screen.getByText("FAQ")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Questions people ask first." })).toHaveAttribute(
      "id",
      "faqH"
    );
    expect(screen.getByText("Short answers.")).toBeInTheDocument();
  });

  it("heads the page at level 1 when asked", () => {
    renderUi(<SectionHead eyebrow="Features" title="Everything Curri does" titleId="top" level={1} />);

    expect(screen.getByRole("heading", { level: 1, name: "Everything Curri does" })).toBeInTheDocument();
  });
});

describe("Logo", () => {
  it("links home under the name Curri", () => {
    renderUi(<Logo />);

    expect(screen.getByRole("link", { name: "Curri" })).toHaveAttribute("href", "/");
  });

  it("keeps the mark out of the accessibility tree", () => {
    const { container } = renderUi(<LogoMark size="sm" />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("svg")).toHaveAttribute("width", "20");
  });
});

describe("FaqList", () => {
  it("shows every question and answer exactly as given", () => {
    renderUi(<FaqList items={FAQS} />);

    for (const { question, answer } of FAQS) {
      expect(screen.getByText(question).tagName).toBe("SUMMARY");
      expect(screen.getByText(answer)).toBeInTheDocument();
    }
  });

  it("opens only the default item at first", () => {
    const { container } = renderUi(<FaqList items={FAQS} defaultOpen={0} />);

    const details = container.querySelectorAll("details");
    expect(details[0]).toHaveAttribute("open");
    expect(details[1]).not.toHaveAttribute("open");
  });

  it("opens no item when none is the default", () => {
    const { container } = renderUi(<FaqList items={FAQS} />);

    expect(container.querySelectorAll("details[open]")).toHaveLength(0);
  });

  it("toggles an item from its summary", () => {
    const { container } = renderUi(<FaqList items={FAQS} />);

    fireEvent.click(screen.getByText(FAQS[1].question));

    expect(container.querySelectorAll("details")[1]).toHaveAttribute("open");
  });

  it("keeps the open or closed sign away from screen readers", () => {
    const { container } = renderUi(<FaqList items={FAQS} />);

    const summary = container.querySelector("summary") as HTMLElement;
    expect(summary.querySelector(".sign")).toHaveAttribute("aria-hidden", "true");
    expect(summary.textContent).toBe(FAQS[0].question);
  });
});

describe("CtaBand", () => {
  it("is a section named by its title, with one button link and the micro line", () => {
    renderUi(
      <CtaBand
        title="Your next application, tailored."
        titleId="ctaH"
        buttonLabel="Start free with $5 credit"
        href="/auth/login?screen_hint=signup&returnTo=/dashboard"
        micro="No subscription needed"
      />
    );

    const band = screen.getByRole("region", { name: "Your next application, tailored." });
    expect(within(band).getByRole("link", { name: "Start free with $5 credit" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
    expect(within(band).getByText("No subscription needed")).toBeInTheDocument();
  });

  it("leaves the micro line out when none is given", () => {
    renderUi(<CtaBand title="Ready?" titleId="ready" buttonLabel="Start free" href="/pricing" />);

    expect(screen.getByRole("region", { name: "Ready?" })).toHaveTextContent(/^Ready\?Start free$/);
  });
});
