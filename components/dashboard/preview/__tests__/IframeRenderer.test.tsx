import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { IframeRenderer } from "../IframeRenderer";
import type { StyleVariables } from "@/types/style.types";

describe("IframeRenderer", () => {
  it("shows Save changes while dirty as a secondary button, not a second primary one", () => {
    render(
      <ThemeProvider theme={createAppTheme()}>
        <IframeRenderer
          renderedHtml=""
          styles={{ typography: {}, colors: {}, layout: {} } as unknown as StyleVariables}
          baseCSS=""
          additionalCSS=""
          zoomLevel={1}
          currentPage={1}
          showPageBreaks={false}
          enableInlineEdit
          isTemplate={false}
          isIframeReady={false}
          onIframeReady={jest.fn()}
          onSave={jest.fn()}
          isDirty
        />
      </ThemeProvider>
    );

    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).not.toHaveClass("MuiFab-primary");
  });
});
