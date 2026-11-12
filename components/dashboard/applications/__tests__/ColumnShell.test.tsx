import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ColumnShell, { ColumnDot } from "../board/ColumnShell";

const renderColumn = (props: Partial<React.ComponentProps<typeof ColumnShell>> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <ColumnShell id="APPLIED" title="Applied" marker={<ColumnDot color="grey" />} count={1} {...props}>
        <li>A card</li>
      </ColumnShell>
    </ThemeProvider>
  );

describe("ColumnShell", () => {
  it("titles the column with an h2 by default, and the column is named by it", () => {
    renderColumn();

    expect(screen.getByRole("heading", { level: 2, name: /Applied/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Applied/ })).toHaveAttribute("data-board-column", "APPLIED");
  });

  it("titles the column with a paragraph when asked, and still names the column by it", () => {
    const { container } = renderColumn({ titleComponent: "p" });

    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(container.querySelector("p")).toHaveTextContent("Applied");
    expect(screen.getByRole("region", { name: /Applied/ })).toBeInTheDocument();
  });
});
