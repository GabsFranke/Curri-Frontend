import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ZoomableImage from "../ZoomableImage";

const SRC = "/blog/images/tailor-your-cv/editor.png";

function renderImage() {
  render(<ZoomableImage src={SRC} alt="The CV editor" width={1920} height={1080} loading="lazy" />);
  return screen.getByRole("button", { name: "Open image full size: The CV editor" });
}

/** Opens the overlay and returns it. */
function openOverlay() {
  fireEvent.click(renderImage());
  return screen.getByRole("dialog", { name: "The CV editor" });
}

describe("ZoomableImage", () => {
  it("shows the image with its attributes inside a button that opens it full size, closed at first", () => {
    const button = renderImage();

    const image = screen.getByRole("img", { name: "The CV editor" });
    expect(button).toContainElement(image);
    expect(image).toHaveAttribute("src", SRC);
    expect(image).toHaveAttribute("width", "1920");
    expect(image).toHaveAttribute("height", "1080");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the stored file in an overlay on click", () => {
    const overlay = openOverlay();

    const full = overlay.querySelector("img");
    expect(full).toHaveAttribute("src", SRC);
    expect(full).toHaveAttribute("alt", "The CV editor");
    expect(full).not.toHaveAttribute("width");
  });

  it.each([
    ["a click", (overlay: HTMLElement) => fireEvent.click(overlay)],
    ["a scroll", (overlay: HTMLElement) => fireEvent.wheel(overlay)],
    ["Esc", (overlay: HTMLElement) => fireEvent.keyDown(overlay, { key: "Escape" })],
  ])("closes the overlay on %s", (_label, closeWith) => {
    const overlay = openOverlay();

    closeWith(overlay);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
