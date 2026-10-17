import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import FullDescriptionField, { fullDescriptionError } from "../components/FullDescriptionField";

function Controlled({ error }: { error?: string | null }) {
  const [value, setValue] = useState("");
  return <FullDescriptionField value={value} onChange={setValue} error={error} />;
}

describe("fullDescriptionError", () => {
  it("counts what the backend counts: CRLF as one character, no control characters, no outer space", () => {
    const line = "abcdefghi\r\n"; // 10 characters once CRLF reads as LF
    // 201 once cleaned: 20 lines and a last character; the control character and outer spaces are dropped.
    expect(fullDescriptionError(`\u0000  ${line.repeat(20)}x  `)).toBeNull();
    // 209 characters as typed, 189 as the backend counts them (the last line break is trimmed too).
    expect(fullDescriptionError(line.repeat(19))).toBe("Paste at least 200 characters (189 so far).");
    expect(fullDescriptionError("   ")).toBeNull();
  });

  it("refuses more than 12,000 characters instead of cutting them", () => {
    expect(fullDescriptionError("x".repeat(12000))).toBeNull();
    expect(fullDescriptionError("x".repeat(12050))).toBe(
      "Too long (12,050 / 12,000 characters). Shorten it to save it."
    );
  });
});

describe("FullDescriptionField", () => {
  it("keeps a paste over 12,000 characters whole and says at once that it is too long", () => {
    render(<Controlled />);
    const field = screen.getByRole("textbox", { name: "Full description" });

    fireEvent.change(field, { target: { value: "x".repeat(12050) } });

    expect(field).toHaveValue("x".repeat(12050));
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).not.toHaveAttribute("maxlength");
    expect(screen.getByText("Too long (12,050 / 12,000 characters). Shorten it to save it.")).toBeInTheDocument();
    expect(screen.getByText("12,050 / 12,000")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the help and a counter of the cleaned text, and announces a save error", () => {
    const { rerender } = render(<Controlled />);
    expect(
      screen.getByText("Copy it from the original posting. It is saved for you only and used for scoring and CV tailoring.")
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Full description" }), { target: { value: "  a\r\nb  " } });
    expect(screen.getByText("3 / 12,000")).toBeInTheDocument();

    rerender(<Controlled error="Could not save the description. Please try again." />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save the description. Please try again.");
  });
});
