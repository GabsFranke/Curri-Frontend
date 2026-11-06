import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import TemplateSheet from "../TemplateSheet";

jest.mock("@/hooks/useTemplateThumbnail", () => ({ useTemplateThumbnail: () => ({ thumbnailUrl: null, isLoading: false }) }));

const wrap = (node: React.ReactElement) => <ThemeProvider theme={createAppTheme()}>{node}</ThemeProvider>;

describe("TemplateSheet", () => {
  it("is a blank paper page without an image, and never shows a spinner", () => {
    render(wrap(<TemplateSheet src={undefined} />));

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("fades the image in once it loads", () => {
    render(wrap(<TemplateSheet src="https://img.test/a.webp" alt="Page" />));

    const image = screen.getByRole("img", { name: "Page" });
    expect(image).toHaveStyle({ opacity: "0" });
    fireEvent.load(image);
    expect(image).toHaveStyle({ opacity: "1" });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("tries a new address again after the old one failed", () => {
    const { rerender } = render(wrap(<TemplateSheet src="https://img.test/a.webp" alt="Page" />));

    fireEvent.error(screen.getByRole("img", { name: "Page" }));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();

    rerender(wrap(<TemplateSheet src="https://img.test/b.webp" alt="Page" />));
    expect(screen.getByRole("img", { name: "Page" })).toHaveAttribute("src", "https://img.test/b.webp");
  });
});

describe("TemplateThumbnail", () => {
  const template = { id: "t-1", name: "Classic", thumbnailUrl: "https://img.test/a.webp" };

  it("has no spinner while the image loads, and fades it in", () => {
    render(wrap(<TemplateThumbnail template={template} variant="image" />));

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    const image = screen.getByRole("img", { name: "Classic template preview" });
    expect(image).toHaveStyle({ opacity: "0" });
    fireEvent.load(image);
    expect(image).toHaveStyle({ opacity: "1" });
  });

  it("says the preview is unavailable after a failed image, and tries the new address when the list refreshes", () => {
    const { rerender } = render(wrap(<TemplateThumbnail template={template} variant="image" />));

    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByText("Preview unavailable")).toBeInTheDocument();

    rerender(wrap(<TemplateThumbnail template={{ ...template, thumbnailUrl: "https://img.test/b.webp" }} variant="image" />));
    expect(screen.queryByText("Preview unavailable")).not.toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("src", "https://img.test/b.webp");
  });
});
