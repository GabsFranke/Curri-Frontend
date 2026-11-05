import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import DesignTab from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { StyleVariables } from "@/types/style.types";
import { getUserPhoto } from "@/lib/api/users";

jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [], error: null, mutate: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ duplicateTemplate: jest.fn(), updateTemplate: jest.fn() }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));
jest.mock("@/lib/api/users", () => ({
  ...jest.requireActual("@/lib/api/users"),
  getUserPhoto: jest.fn(),
  uploadUserPhoto: jest.fn(),
  deleteUserPhoto: jest.fn(),
  setPhotoFocus: jest.fn(),
}));

const STYLES = { colors: {}, layout: {}, typography: {} } as unknown as StyleVariables;
const cvWith = (hasSpot: boolean) =>
  ({
    id: "cv-1",
    template_id: "t-1",
    template: { id: "t-1", name: "Classic", style_variables: STYLES, has_photo_spot: hasSpot },
    style_overrides: {},
  }) as unknown as CvWithTemplate;

const PHOTO = "data:image/jpeg;base64,AAAA";

const renderTab = (cv: CvWithTemplate, extra: { photoRequest?: number } = {}) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ThemeProvider theme={createAppTheme()}>
        <DesignTab cv={cv} onChange={jest.fn()} onSave={jest.fn()} {...extra} />
      </ThemeProvider>
    </SWRConfig>
  );

const photoGroup = () => screen.getByText("Photo", { selector: "summary > span" }).closest("details")!;

beforeEach(() => jest.clearAllMocks());

describe("DesignTab Photo group", () => {
  it("is missing, and reads no photo, for a template without a photo spot", () => {
    renderTab(cvWith(false));

    expect(screen.queryByText("Photo", { selector: "summary > span" })).not.toBeInTheDocument();
    expect(getUserPhoto).not.toHaveBeenCalled();
  });

  it("is missing in the template workspace's mode", () => {
    render(
      <ThemeProvider theme={createAppTheme()}>
        <DesignTab styles={STYLES} onStylesChange={jest.fn()} note="Editing Classic." />
      </ThemeProvider>
    );

    expect(screen.queryByText("Photo", { selector: "summary > span" })).not.toBeInTheDocument();
    expect(getUserPhoto).not.toHaveBeenCalled();
  });

  it("shows the framer with Replace photo and Remove when there is a photo", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: { x: 0.5, y: 0.38, zoom: 1 } });
    renderTab(cvWith(true));
    fireEvent.click(within(photoGroup()).getByText("Photo"));

    expect(await within(photoGroup()).findByRole("group", { name: /Your photo/ })).toBeInTheDocument();
    expect(within(photoGroup()).getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(within(photoGroup()).getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(getUserPhoto).toHaveBeenCalledTimes(1);
  });

  it("asks before removing", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: null });
    renderTab(cvWith(true));

    fireEvent.click(await within(photoGroup()).findByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Remove your photo? CVs that show it go back to draft, and their PDFs are deleted.")).toBeInTheDocument();
  });

  it("shows one Add photo button and what the photo is for when there is none", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
    renderTab(cvWith(true));

    expect(await within(photoGroup()).findByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(
      within(photoGroup()).getByText(
        "Your photo fills the spot on this template. Location and camera details are removed when you upload."
      )
    ).toBeInTheDocument();
    expect(within(photoGroup()).queryByRole("group", { name: /Your photo/ })).not.toBeInTheDocument();
  });

  it("opens when asked from outside", () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
    renderTab(cvWith(true), { photoRequest: 1 });

    expect(photoGroup()).toHaveAttribute("open");
  });

  it("stays closed without a request", () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
    renderTab(cvWith(true));

    expect(photoGroup()).not.toHaveAttribute("open");
  });
});
