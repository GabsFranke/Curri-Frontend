import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DesignTab from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

const mockDuplicateTemplate = jest.fn();
const mockUpdateTemplate = jest.fn();
const mockShowSnackbar = jest.fn();

jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [] }) }));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ duplicateTemplate: mockDuplicateTemplate, updateTemplate: mockUpdateTemplate }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/components/dashboard/editor/controls", () => ({ DynamicStyleControl: () => null }));

const CV = {
  id: "cv-1",
  template_id: "t-1",
  template: { id: "t-1", name: "Classic", style_variables: { typography: {}, colors: {}, layout: {} } },
  style_overrides: {},
} as unknown as CvWithTemplate;

describe("DesignTab Save as my template", () => {
  it("retries a failed save with the copy it already made, without making a second one", async () => {
    const copy = { id: "t-2", name: "Classic (mine)", style_variables: {} };
    mockDuplicateTemplate.mockResolvedValue({ data: copy });
    mockUpdateTemplate.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
    const onChange = jest.fn();
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(
      <ThemeProvider theme={createAppTheme()}>
        <DesignTab cv={CV} onChange={onChange} onSave={onSave} />
      </ThemeProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockShowSnackbar).toHaveBeenLastCalledWith("Could not save the template. Try again.", "error");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save as my template" }));
    });
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);
    expect(mockUpdateTemplate).toHaveBeenLastCalledWith("t-2", expect.anything());
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ template_id: "t-2" }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
