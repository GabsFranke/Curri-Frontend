import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import DesignTab from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { StyleVariables } from "@/types/style.types";
import { getCvPhoto, getUserPhoto } from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ duplicateTemplate: jest.fn(), updateTemplate: jest.fn() }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));
jest.mock("@/lib/api/users", () => ({
  ...jest.requireActual("@/lib/api/users"),
  getUserPhoto: jest.fn(),
  getCvPhoto: jest.fn(),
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

beforeEach(() => {
  jest.clearAllMocks();
  usePhotoStore.setState({ photoExporting: false, photoChanging: false });
});

describe("DesignTab Photo group", () => {
  it("is missing, and reads no photo, for a template without a photo spot", () => {
    renderTab(cvWith(false));

    expect(screen.queryByText("Photo", { selector: "summary > span" })).not.toBeInTheDocument();
    expect(getCvPhoto).not.toHaveBeenCalled();
    expect(getUserPhoto).not.toHaveBeenCalled();
  });

  it("is missing in the template workspace's mode", () => {
    render(
      <ThemeProvider theme={createAppTheme()}>
        <DesignTab styles={STYLES} onStylesChange={jest.fn()} note="Editing Classic." />
      </ThemeProvider>
    );

    expect(screen.queryByText("Photo", { selector: "summary > span" })).not.toBeInTheDocument();
    expect(getCvPhoto).not.toHaveBeenCalled();
    expect(getUserPhoto).not.toHaveBeenCalled();
  });

  it("shows the framer with Replace photo and Remove when there is a photo", async () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: { x: 0.5, y: 0.38, zoom: 1 }, own: true });
    renderTab(cvWith(true));
    fireEvent.click(within(photoGroup()).getByText("Photo"));

    expect(await within(photoGroup()).findByRole("group", { name: /Your photo/ })).toBeInTheDocument();
    expect(within(photoGroup()).getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(within(photoGroup()).getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(getCvPhoto).toHaveBeenCalledWith("cv-1");
    expect(getUserPhoto).not.toHaveBeenCalled();
  });

  it("asks before removing", async () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: null, own: true });
    renderTab(cvWith(true));

    fireEvent.click(await within(photoGroup()).findByRole("button", { name: "Remove" }));

    expect(await screen.findByText(/^Remove this photo from this CV\?/, { selector: "p" })).toBeInTheDocument();
  });

  it("says the photo is only for this CV, under the framer", async () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: null, own: true });
    renderTab(cvWith(true));

    expect(await within(photoGroup()).findByText("This photo is only for this CV.")).toBeInTheDocument();
    expect(within(photoGroup()).queryByText("Using the photo from your profile.")).not.toBeInTheDocument();
  });

  it("offers Replace photo, no Remove and a quiet line while the CV follows the profile", async () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: null, own: false });
    renderTab(cvWith(true));

    expect(await within(photoGroup()).findByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(within(photoGroup()).queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
    expect(within(photoGroup()).getByText("Using the photo from your profile.")).toBeInTheDocument();
    expect(within(photoGroup()).queryByText("This photo is only for this CV.")).not.toBeInTheDocument();
  });

  it("says why, with Try again, when the photo could not be read, instead of an empty group", async () => {
    (getCvPhoto as jest.Mock).mockRejectedValueOnce(new Error("offline"));
    renderTab(cvWith(true));
    fireEvent.click(within(photoGroup()).getByText("Photo"));

    expect(await within(photoGroup()).findByRole("alert")).toHaveTextContent("Could not load the photo.");

    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: null, own: true });
    fireEvent.click(within(photoGroup()).getByRole("button", { name: "Try again" }));

    expect(await within(photoGroup()).findByRole("group", { name: /Your photo/ })).toBeInTheDocument();
    expect(within(photoGroup()).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("turns the framer and the buttons off while the CV is exported, and on again after", async () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: null, own: true });
    renderTab(cvWith(true));
    const framer = await within(photoGroup()).findByRole("group", { name: /Your photo/ });

    act(() => usePhotoStore.getState().setPhotoExporting(true));

    expect(framer).toHaveAttribute("aria-disabled", "true");
    expect(within(photoGroup()).getByRole("button", { name: "Replace photo" })).toBeDisabled();
    expect(within(photoGroup()).getByRole("button", { name: "Remove" })).toBeDisabled();
    expect(within(photoGroup()).getByRole("button", { name: "Reset" })).toBeDisabled();

    act(() => usePhotoStore.getState().setPhotoExporting(false));

    expect(framer).not.toHaveAttribute("aria-disabled");
    expect(within(photoGroup()).getByRole("button", { name: "Replace photo" })).toBeEnabled();
  });

  it("shows one Add photo button and what the photo is for when there is none", async () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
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
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
    renderTab(cvWith(true), { photoRequest: 1 });

    expect(photoGroup()).toHaveAttribute("open");
  });

  it("stays closed without a request", () => {
    (getCvPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
    renderTab(cvWith(true));

    expect(photoGroup()).not.toHaveAttribute("open");
  });
});
