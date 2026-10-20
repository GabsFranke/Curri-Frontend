import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import * as applicationsApi from "@/lib/api/applications";
import type { Application, ApplicationDetail } from "@/lib/api/applications";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import {
  APPLICATIONS_KEY,
  applicationKey,
  isApplicationsKey,
  useApplications,
} from "../useApplications";
import { useApplication } from "../useApplication";

jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  listApplications: jest.fn(),
  getApplication: jest.fn(),
  createApplication: jest.fn(),
  updateApplication: jest.fn(),
  deleteApplication: jest.fn(),
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const api = applicationsApi as jest.Mocked<typeof applicationsApi>;

const makeApplication = (overrides: Partial<Application> = {}): Application => ({
  id: "a1",
  auth0_user_id: "user-1",
  cv_metadata_id: "cv-1",
  company_name: "Stripe",
  job_title: "Backend Engineer",
  application_date: "2026-10-15T00:00:00.000Z",
  status: "INTERVIEWING",
  stage: "INTERVIEWING",
  notes: null,
  application_url: null,
  contact_person: null,
  follow_up_date: null,
  priority: null,
  source: null,
  created_at: "2026-10-15T00:00:00.000Z",
  updated_at: "2026-10-15T00:00:00.000Z",
  cv: { id: "cv-1", cv_name: "Main CV" },
  ...overrides,
});

const detailOf = (application: Application): ApplicationDetail => ({
  ...application,
  events: [{ id: "e1", from_status: null, to_status: "APPLIED", created_at: application.created_at }],
});

const loadCvs = jest.fn();

/** The hook under test, the CV list (to see it reload) and one application's detail, on one cache. */
const setup = (detailId: string | null = null) => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
  );
  return renderHook(
    () => ({
      applications: useApplications(),
      cvs: useSWR(CV_LIST_KEY, loadCvs),
      detail: useApplication(detailId),
    }),
    { wrapper }
  ).result;
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

beforeEach(() => {
  jest.clearAllMocks();
  loadCvs.mockResolvedValue([]);
});

describe("isApplicationsKey", () => {
  it.each([
    [APPLICATIONS_KEY, true],
    [applicationKey("a1"), true],
    ["/api/v1/applicationsx", false],
    ["/api/v1/cvs/cv-1/applications", false],
    [["/api/v1/applications"], false],
  ])("%j is %s", (key, expected) => {
    expect(isApplicationsKey(key)).toBe(expected);
  });
});

describe("useApplications", () => {
  it("loads the user's applications", async () => {
    api.listApplications.mockResolvedValue([makeApplication()]);

    const result = setup();

    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));
    expect(result.current.applications.applications[0].company_name).toBe("Stripe");
  });

  it("moves an application at once (status and stage), then keeps what the server saved", async () => {
    const application = makeApplication();
    api.listApplications.mockResolvedValue([application]);
    const request = deferred<Application>();
    api.updateApplication.mockReturnValue(request.promise);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "REJECTED");
    });

    // Rejected after interviews: the stage stays INTERVIEWING before the server answers.
    await waitFor(() =>
      expect(result.current.applications.applications[0]).toMatchObject({ status: "REJECTED", stage: "INTERVIEWING" })
    );
    expect(api.updateApplication).toHaveBeenCalledWith("a1", { status: "REJECTED" });

    const saved = { ...application, status: "REJECTED" as const, updated_at: "2026-10-20T00:00:00.000Z" };
    await act(async () => {
      request.resolve(saved);
      await expect(moved).resolves.toBe(true);
    });
    expect(result.current.applications.applications[0]).toEqual(saved);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("puts the status back and says so when the move fails", async () => {
    api.listApplications.mockResolvedValue([makeApplication({ status: "APPLIED", stage: "APPLIED" })]);
    api.updateApplication.mockRejectedValue(new Error("500"));
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    let moved = true;
    await act(async () => {
      moved = await result.current.applications.moveApplication("a1", "OFFER");
    });

    expect(moved).toBe(false);
    expect(result.current.applications.applications[0]).toMatchObject({ status: "APPLIED", stage: "APPLIED" });
    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move Stripe to Offer received. Please try again.", "error");
  });

  it("updates the open detail at once and reloads it for the new event", async () => {
    const application = makeApplication({ status: "APPLIED", stage: "APPLIED" });
    api.listApplications.mockResolvedValue([application]);
    api.getApplication.mockResolvedValue(detailOf(application));
    const request = deferred<Application>();
    api.updateApplication.mockReturnValue(request.promise);
    const result = setup("a1");
    await waitFor(() => expect(result.current.detail.application?.status).toBe("APPLIED"));
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    await waitFor(() =>
      expect(result.current.detail.application).toMatchObject({ status: "INTERVIEWING", stage: "INTERVIEWING" })
    );

    const saved = { ...application, status: "INTERVIEWING" as const, stage: "INTERVIEWING" as const };
    api.getApplication.mockResolvedValue({
      ...detailOf(saved),
      events: [
        ...detailOf(saved).events,
        { id: "e2", from_status: "APPLIED", to_status: "INTERVIEWING", created_at: "2026-10-20T00:00:00.000Z" },
      ],
    });
    await act(async () => {
      request.resolve(saved);
      await moved;
    });
    await waitFor(() => expect(result.current.detail.application?.events).toHaveLength(2));
  });

  it("does nothing when moved to the status it has", async () => {
    api.listApplications.mockResolvedValue([makeApplication()]);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    await act(async () => {
      await expect(result.current.applications.moveApplication("a1", "INTERVIEWING")).resolves.toBe(true);
    });
    expect(api.updateApplication).not.toHaveBeenCalled();
  });

  it("adds an application, and reloads the CV list only when it was sent with a CV", async () => {
    api.listApplications.mockResolvedValue([]);
    const result = setup();
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(1));

    const withoutCv = makeApplication({ id: "a2", cv_metadata_id: null, cv: null });
    api.createApplication.mockResolvedValue(withoutCv);
    api.listApplications.mockResolvedValue([withoutCv]);
    await act(async () => {
      await result.current.applications.create({ company_name: "Acme", application_date: "2026-10-20" });
    });
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a2"]);
    expect(loadCvs).toHaveBeenCalledTimes(1);

    const withCv = makeApplication({ id: "a3" });
    api.createApplication.mockResolvedValue(withCv);
    api.listApplications.mockResolvedValue([withCv, withoutCv]);
    await act(async () => {
      await result.current.applications.create({ company_name: "Stripe", application_date: "2026-10-20", cv_id: "cv-1" });
    });
    expect(api.createApplication).toHaveBeenLastCalledWith({
      company_name: "Stripe",
      application_date: "2026-10-20",
      cv_id: "cv-1",
    });
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(2));
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a3", "a2"]);
  });

  it("saves fields, and reloads the CV list when the CV changes, also to none", async () => {
    const application = makeApplication();
    api.listApplications.mockResolvedValue([application]);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    const renamed = { ...application, job_title: "Staff Engineer" };
    api.updateApplication.mockResolvedValue(renamed);
    api.listApplications.mockResolvedValue([renamed]);
    await act(async () => {
      await result.current.applications.update("a1", { job_title: "Staff Engineer" });
    });
    expect(result.current.applications.applications[0].job_title).toBe("Staff Engineer");
    expect(loadCvs).toHaveBeenCalledTimes(1);

    const withoutCv = { ...renamed, cv_metadata_id: null, cv: null };
    api.updateApplication.mockResolvedValue(withoutCv);
    api.listApplications.mockResolvedValue([withoutCv]);
    await act(async () => {
      await result.current.applications.update("a1", { cv_id: null });
    });
    expect(api.updateApplication).toHaveBeenLastCalledWith("a1", { cv_id: null });
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(2));
  });

  it("throws when saving fails, and keeps the list", async () => {
    api.listApplications.mockResolvedValue([makeApplication()]);
    api.updateApplication.mockRejectedValue(new Error("400"));
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    await act(async () => {
      await expect(result.current.applications.update("a1", { job_title: "" })).rejects.toThrow("400");
    });
    expect(result.current.applications.applications[0].job_title).toBe("Backend Engineer");
  });

  it("deletes an application, and reloads the CV list when it had a CV", async () => {
    api.listApplications.mockResolvedValue([makeApplication(), makeApplication({ id: "a2", cv_metadata_id: null, cv: null })]);
    api.deleteApplication.mockResolvedValue();
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(2));
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(1));

    api.listApplications.mockResolvedValue([makeApplication()]);
    await act(async () => {
      await result.current.applications.remove("a2");
    });
    expect(api.deleteApplication).toHaveBeenCalledWith("a2");
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a1"]);
    expect(loadCvs).toHaveBeenCalledTimes(1);

    api.listApplications.mockResolvedValue([]);
    await act(async () => {
      await result.current.applications.remove("a1");
    });
    expect(result.current.applications.applications).toEqual([]);
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(2));
  });
});

describe("useApplication", () => {
  it("loads one application with its events", async () => {
    const detail = detailOf(makeApplication());
    api.listApplications.mockResolvedValue([]);
    api.getApplication.mockResolvedValue(detail);

    const result = setup("a1");

    await waitFor(() => expect(result.current.detail.application).toEqual(detail));
    expect(api.getApplication).toHaveBeenCalledWith("a1");
  });

  it("asks for nothing without an id", async () => {
    api.listApplications.mockResolvedValue([]);

    const result = setup(null);

    await waitFor(() => expect(result.current.applications.isLoading).toBe(false));
    expect(api.getApplication).not.toHaveBeenCalled();
    expect(result.current.detail.application).toBeUndefined();
  });
});
