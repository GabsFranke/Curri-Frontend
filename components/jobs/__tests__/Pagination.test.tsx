import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import Pagination from "../Pagination";

describe("Pagination", () => {
  it("renders nothing when all results fit on one page", () => {
    const { container } = render(<Pagination page={1} limit={20} total={20} onPageChange={jest.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the range summary and marks the current page", () => {
    render(<Pagination page={2} limit={20} total={134} onPageChange={jest.fn()} />);

    expect(screen.getByText("Showing 21 to 40 of 134 jobs")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "page 2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Go to page 7" })).toBeInTheDocument();
  });

  it("names what the total counts, e.g. companies for a list stacked by company", () => {
    render(<Pagination page={2} limit={20} total={529} unit="companies" onPageChange={jest.fn()} />);

    expect(screen.getByText("Showing 21 to 40 of 529 companies")).toBeInTheDocument();
  });

  it("calls onPageChange for a page, next and previous", () => {
    const onPageChange = jest.fn();
    render(<Pagination page={2} limit={20} total={134} onPageChange={onPageChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Go to page 3" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);

    fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);

    fireEvent.click(screen.getByRole("button", { name: "Go to previous page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    expect(onPageChange).toHaveBeenCalledTimes(3);
  });

  it("does not call onPageChange for the current page", () => {
    const onPageChange = jest.fn();
    render(<Pagination page={2} limit={20} total={134} onPageChange={onPageChange} />);

    fireEvent.click(screen.getByRole("button", { name: "page 2" }));
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("caps the page count at the API maximum", () => {
    render(<Pagination page={1} limit={10} total={5000} onPageChange={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Go to page 50" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Go to page 500" })).not.toBeInTheDocument();
  });

  it("renders links when getPageHref is set", () => {
    render(
      <Pagination page={1} limit={20} total={60} getPageHref={(page) => `/jobs?q=react&page=${page}`} />
    );

    expect(screen.getByRole("link", { name: "Go to page 2" })).toHaveAttribute(
      "href",
      "/jobs?q=react&page=2"
    );
    expect(screen.getByRole("link", { name: "Go to next page" })).toHaveAttribute(
      "href",
      "/jobs?q=react&page=2"
    );
    expect(screen.queryByRole("link", { name: "Go to previous page" })).not.toBeInTheDocument();
  });
});

describe("Pagination: links that change the page in place", () => {
  /** Whether the pagination prevented the click: read last, then the click is stopped (jsdom cannot navigate). */
  const clickPrevented = (element: HTMLElement, init?: MouseEventInit) => {
    let prevented: boolean | null = null;
    const record = (event: Event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", record);
    fireEvent.click(element, init);
    document.removeEventListener("click", record);
    return prevented;
  };

  const renderLinks = (onPageChange: jest.Mock) =>
    render(
      <Pagination
        page={2}
        limit={20}
        total={134}
        getPageHref={(page) => `/jobs?q=react&page=${page}`}
        onPageChange={onPageChange}
      />
    );

  it("takes a plain click on a page link: no navigation, onPageChange gets the page", () => {
    const onPageChange = jest.fn();
    renderLinks(onPageChange);
    const page3 = screen.getByRole("link", { name: "Go to page 3" });

    expect(page3).toHaveAttribute("href", "/jobs?q=react&page=3");
    expect(clickPrevented(page3)).toBe(true);
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(clickPrevented(screen.getByRole("link", { name: "Go to previous page" }))).toBe(true);
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    expect(onPageChange).toHaveBeenCalledTimes(2);
  });

  it("leaves a ctrl, cmd, shift or middle click to the browser", () => {
    const onPageChange = jest.fn();
    renderLinks(onPageChange);
    const page3 = screen.getByRole("link", { name: "Go to page 3" });

    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      expect(clickPrevented(page3, init)).toBe(false);
    }
    expect(onPageChange).not.toHaveBeenCalled();
  });
});
