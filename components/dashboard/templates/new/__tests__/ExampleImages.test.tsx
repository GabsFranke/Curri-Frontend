import React, { useState } from "react";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ExampleImages, { EXAMPLE_IMAGE_MAX_BYTES, acceptExampleImages } from "../ExampleImages";

const file = (name: string, type = "image/png", size = 10) => {
  const created = new File(["x"], name, { type });
  Object.defineProperty(created, "size", { value: size });
  return created;
};

beforeAll(() => {
  URL.createObjectURL = jest.fn((blob: Blob) => `blob:${(blob as File).name}`);
  URL.revokeObjectURL = jest.fn();
});

function Harness({ initial = [], disabled = false }: { initial?: File[]; disabled?: boolean }) {
  const [files, setFiles] = useState<File[]>(initial);
  return (
    <ThemeProvider theme={createAppTheme()}>
      <ExampleImages files={files} onChange={setFiles} disabled={disabled} />
    </ThemeProvider>
  );
}

const choose = (...files: File[]) => fireEvent.change(screen.getByLabelText("Example images"), { target: { files } });

const dropOnBox = (...files: File[]) => {
  const zone = screen.getByRole("button", { name: "Choose images" }).parentElement as HTMLElement;
  const drop = createEvent.drop(zone);
  Object.defineProperty(drop, "dataTransfer", { value: { files } });
  fireEvent(zone, drop);
};

describe("acceptExampleImages", () => {
  it("keeps images of the allowed types", () => {
    const files = ["image/png", "image/jpeg", "image/webp"].map((type, i) => file(`f${i}`, type));
    expect(acceptExampleImages([], files)).toEqual({ files, message: null });
    expect(acceptExampleImages([], [file("g.gif", "image/gif")]).message).toBeNull();
  });

  it("refuses other types, PDFs included, and says which file", () => {
    const result = acceptExampleImages([], [file("cv.pdf", "application/pdf"), file("a.png")]);
    expect(result.files.map((kept) => kept.name)).toEqual(["a.png"]);
    expect(result.message).toBe('"cv.pdf" is not a PNG, JPEG, WebP or GIF image.');
  });

  it("refuses a file over the 5 MB limit but takes one at it", () => {
    const result = acceptExampleImages(
      [],
      [file("big.png", "image/png", EXAMPLE_IMAGE_MAX_BYTES + 1), file("ok.png", "image/png", EXAMPLE_IMAGE_MAX_BYTES)]
    );
    expect(result.files.map((kept) => kept.name)).toEqual(["ok.png"]);
    expect(result.message).toBe('"big.png" is larger than 5 MB.');
  });

  it("takes up to 3 images in all", () => {
    const current = [file("a.png"), file("b.png")];
    const result = acceptExampleImages(current, [file("c.png"), file("d.png")]);
    expect(result.files.map((kept) => kept.name)).toEqual(["a.png", "b.png", "c.png"]);
    expect(result.message).toBe("You can add up to 3 images.");
  });
});

describe("ExampleImages", () => {
  it("shows a thumbnail with Remove for each chosen image", () => {
    render(<Harness />);

    choose(file("a.png"), file("b.png"));

    expect(screen.getByRole("img", { name: "a.png" })).toHaveAttribute("src", "blob:a.png");
    expect(screen.getByRole("img", { name: "b.png" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove a.png" }));
    expect(screen.queryByRole("img", { name: "a.png" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "b.png" })).toBeInTheDocument();
  });

  it("refuses a fourth image and a wrong type with a message", () => {
    render(<Harness initial={[file("a.png"), file("b.png"), file("c.png")]} />);

    choose(file("d.png"));
    expect(screen.getByRole("alert")).toHaveTextContent("You can add up to 3 images.");
    expect(screen.queryByRole("img", { name: "d.png" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose images" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Remove c.png" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    choose(file("notes.pdf", "application/pdf"));
    expect(screen.getByRole("alert")).toHaveTextContent('"notes.pdf" is not a PNG, JPEG, WebP or GIF image.');
  });

  it("takes images dropped on the box and refuses the others", () => {
    render(<Harness />);

    dropOnBox(file("dropped.png"), file("x.pdf", "application/pdf"));

    expect(screen.getByRole("img", { name: "dropped.png" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent('"x.pdf"');
  });

  it("ignores drops and keeps Remove off while disabled", () => {
    render(<Harness initial={[file("a.png")]} disabled />);

    dropOnBox(file("late.png"));

    expect(screen.queryByRole("img", { name: "late.png" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove a.png" })).toBeDisabled();
  });
});
