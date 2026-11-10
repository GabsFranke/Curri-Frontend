/**
 * The CV workspace's store is made once, on the first render, and its toolbar actions (Finalize,
 * Download, Favorite and the rest) run the latest render's actions. On a page load the first render
 * comes before the signed-in user has loaded: actions kept from it refused every call without sending
 * a request ("Failed to finalize CV").
 */
import React, { useEffect, useMemo } from "react";
import { act, render } from "@testing-library/react";
import { SWRConfig } from "swr";
import { useCvActions } from "@/hooks/useCvActions";
import { CVPreviewProvider, useCVPreviewStoreInstance } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewStoreInstance } from "@/store/cvPreview/cvPreviewStore";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";

let mockAuth: { user: unknown; isLoading: boolean; error: unknown } = {
  user: undefined,
  isLoading: true,
  error: undefined,
};
jest.mock("@auth0/nextjs-auth0", () => ({
  useUser: () => mockAuth,
  getAccessToken: jest.fn(() => Promise.resolve("token")),
}));

const mockFinalizeCvPdf = jest.fn((_cvId: string) => Promise.resolve({ data: {} }));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  finalizeCvPdf: (cvId: string) => mockFinalizeCvPdf(cvId),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/dashboard/my-cvs/cv-1",
}));
const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const noop = async () => undefined;
const actionsWith = (onFinalize: () => Promise<void>): CVPreviewDomainActions => ({
  onFinalize,
  onDownload: noop,
  onToggleFavorite: noop,
  onDuplicate: noop,
  onArchive: noop,
  onDelete: noop,
  onSave: noop,
});

let store: CVPreviewStoreInstance | null = null;
const GrabStore = () => {
  const instance = useCVPreviewStoreInstance();
  useEffect(() => {
    store = instance;
  }, [instance]);
  return null;
};

const Provider = ({ domainActions }: { domainActions: CVPreviewDomainActions }) => (
  <CVPreviewProvider config={{ domainActions, storeId: "cv-workspace-cv-1" }}>
    <GrabStore />
  </CVPreviewProvider>
);

/** The CV workspace's wiring: the actions come from useCvActions on each render. */
const Workspace = () => {
  const { finalizeCv } = useCvActions();
  const domainActions = useMemo(
    () =>
      actionsWith(async () => {
        await finalizeCv("cv-1", { photoPrompt: true });
      }),
    [finalizeCv]
  );
  return <Provider domainActions={domainActions} />;
};

const withSwr = (children: React.ReactNode) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

beforeEach(() => {
  jest.clearAllMocks();
  store = null;
});

it("runs the latest render's actions, not the first one's", async () => {
  const first = jest.fn(noop);
  const latest = jest.fn(noop);
  const view = render(<Provider domainActions={actionsWith(first)} />);
  const made = store;
  view.rerender(<Provider domainActions={actionsWith(latest)} />);

  await act(() => store!.getState().finalize());

  expect(store).toBe(made);
  expect(latest).toHaveBeenCalledTimes(1);
  expect(first).not.toHaveBeenCalled();
});

it("finalizes after a page load, once the user has loaded", async () => {
  mockAuth = { user: undefined, isLoading: true, error: undefined };
  const view = render(withSwr(<Workspace />));
  mockAuth = { user: { sub: "auth0|me" }, isLoading: false, error: null };
  view.rerender(withSwr(<Workspace />));

  await act(() => store!.getState().finalize());

  expect(mockFinalizeCvPdf).toHaveBeenCalledWith("cv-1");
  expect(mockShowSnackbar).toHaveBeenCalledWith("PDF generated successfully", "success");
  expect(mockShowSnackbar).not.toHaveBeenCalledWith("Failed to finalize CV", "error");
});
