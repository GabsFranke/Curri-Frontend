/**
 * The page's zoom in the CV and template workspaces: it fits the canvas width
 * until the user zooms, steps by 10% between 40% and 150%, and Fit to width
 * brings the fit back.
 */
import { createCVPreviewStore } from "@/store/cvPreview/cvPreviewStore";
import { createTemplatePreviewStore } from "@/store/templatePreview/templatePreviewStore";
import { stepZoom } from "@/store/cvPreview/types";

const noop = async () => undefined;
const DOMAIN = {
  onFinalize: noop,
  onDownload: noop,
  onToggleFavorite: noop,
  onDuplicate: noop,
  onArchive: noop,
  onDelete: noop,
  onSave: noop,
};

describe.each([
  ["CV workspace", () => createCVPreviewStore({ domainActions: DOMAIN })],
  ["template workspace", () => createTemplatePreviewStore({})],
])("zoom in the %s", (_name, create) => {
  it("follows the fit-to-width zoom until the user zooms, and Fit to width brings it back", () => {
    const store = create();
    expect(store.getState().zoomFit).toBe(true);

    store.getState().setFitZoom(0.74);
    expect(store.getState().zoom).toBe(0.74);

    store.getState().zoomIn();
    expect(store.getState().zoom).toBe(0.8);
    store.getState().setFitZoom(0.6);
    expect(store.getState().zoom).toBe(0.8);

    store.getState().resetZoom();
    expect(store.getState().zoom).toBe(0.6);
    store.getState().setFitZoom(0.65);
    expect(store.getState().zoom).toBe(0.65);
  });

  it("steps by 10% and stays between 40% and 150%", () => {
    const store = create();
    store.getState().setFitZoom(0.45);
    store.getState().zoomOut();
    store.getState().zoomOut();
    expect(store.getState().zoom).toBe(0.4);

    for (let i = 0; i < 20; i++) store.getState().zoomIn();
    expect(store.getState().zoom).toBe(1.5);
  });
});

describe("stepZoom", () => {
  it("rounds to a tenth", () => {
    expect(stepZoom(0.74, 1)).toBe(0.8);
    expect(stepZoom(0.74, -1)).toBe(0.6);
    expect(stepZoom(1.46, 1)).toBe(1.5);
  });
});
