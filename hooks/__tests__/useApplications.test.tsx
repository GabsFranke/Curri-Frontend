import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import * as applicationsApi from "@/lib/api/applications";
import { ApiError } from "@/lib/api/client";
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
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, errorRetryInterval: 10 }}>{children}</SWRConfig>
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

/** Later loads of the list never answer: what the list shows was written by the call itself. */
const noRefetch = () => api.listApplications.mockReturnValue(new Promise<Application[]>(() => {}));

const statuses = (result: ReturnType<typeof setup>) =>
  Object.fromEntries(result.current.applications.applications.map((application) => [application.id, application.status]));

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

  it("gives a moved application the stage the server will: from the stage its status implies", async () => {
    // Interviewing with a stage an older release left at APPLIED: rejected after interviews.
    api.listApplications.mockResolvedValue([makeApplication({ status: "INTERVIEWING", stage: "APPLIED" })]);
    api.updateApplication.mockReturnValue(new Promise<Application>(() => {}));
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    act(() => {
      void result.current.applications.moveApplication("a1", "REJECTED");
    });

    expect(result.current.applications.applications[0]).toMatchObject({ status: "REJECTED", stage: "INTERVIEWING" });
  });

  describe("with two moves on their way", () => {
    const stripe = makeApplication({ id: "a1", status: "APPLIED", stage: "APPLIED" });
    const linear = makeApplication({ id: "a2", company_name: "Linear", status: "APPLIED", stage: "APPLIED" });

    const startTwoMoves = async () => {
      api.listApplications.mockResolvedValue([stripe, linear]);
      const first = deferred<Application>();
      const second = deferred<Application>();
      api.updateApplication.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      const result = setup();
      await waitFor(() => expect(result.current.applications.applications).toHaveLength(2));
      noRefetch();

      let firstMove!: Promise<boolean>;
      let secondMove!: Promise<boolean>;
      act(() => {
        firstMove = result.current.applications.moveApplication("a1", "INTERVIEWING");
      });
      act(() => {
        secondMove = result.current.applications.moveApplication("a2", "REJECTED");
      });
      // Both show at once.
      expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "REJECTED" });
      return { result, first, second, firstMove, secondMove };
    };

    it("keeps both cards moved, whichever answer comes first", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        first.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING", updated_at: "2026-10-20T10:00:00.000Z" });
        await firstMove;
      });
      expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "REJECTED" });
      expect(result.current.applications.applications[0].updated_at).toBe("2026-10-20T10:00:00.000Z");

      await act(async () => {
        second.resolve({ ...linear, status: "REJECTED", updated_at: "2026-10-20T10:01:00.000Z" });
        await secondMove;
      });
      expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "REJECTED" });
      expect(result.current.applications.applications[1].updated_at).toBe("2026-10-20T10:01:00.000Z");
      expect(mockShowSnackbar).not.toHaveBeenCalled();
    });

    it("puts back only the card whose move failed", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        first.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING" });
        await firstMove;
      });
      await act(async () => {
        second.reject(new Error("500"));
        await expect(secondMove).resolves.toBe(false);
      });

      expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "APPLIED" });
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move Linear to Rejected. Please try again.", "error");
    });

    it("keeps the first card moved when the second move fails before the first answers", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        second.reject(new Error("500"));
        await secondMove;
      });
      expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "APPLIED" });

      await act(async () => {
        first.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING" });
        await firstMove;
      });
      expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "APPLIED" });
    });
  });

  it("ignores a late answer to an earlier move of the same card", async () => {
    const stripe = makeApplication({ status: "APPLIED", stage: "APPLIED" });
    api.listApplications.mockResolvedValue([stripe]);
    const first = deferred<Application>();
    const second = deferred<Application>();
    api.updateApplication.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));
    noRefetch();

    let firstMove!: Promise<boolean>;
    let secondMove!: Promise<boolean>;
    act(() => {
      firstMove = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    act(() => {
      secondMove = result.current.applications.moveApplication("a1", "OFFER");
    });
    expect(statuses(result)).toEqual({ a1: "OFFER" });

    await act(async () => {
      second.resolve({ ...stripe, status: "OFFER", stage: "OFFER" });
      await secondMove;
    });
    await act(async () => {
      first.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING" });
      await firstMove;
    });

    expect(statuses(result)).toEqual({ a1: "OFFER" });
  });

  it("keeps a move on its way in a list loaded meanwhile", async () => {
    const stripe = makeApplication({ status: "APPLIED", stage: "APPLIED" });
    api.listApplications.mockResolvedValue([stripe]);
    api.updateApplication.mockReturnValue(new Promise<Application>(() => {}));
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    act(() => {
      void result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    // The server has not saved it yet: a reload still has it in Applied.
    await act(async () => {
      await result.current.applications.refresh();
    });

    expect(statuses(result)).toEqual({ a1: "INTERVIEWING" });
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

    noRefetch();
    const withoutCv = makeApplication({ id: "a2", cv_metadata_id: null, cv: null });
    api.createApplication.mockResolvedValue(withoutCv);
    await act(async () => {
      await result.current.applications.create({ company_name: "Acme", application_date: "2026-10-20" });
    });
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a2"]);
    expect(loadCvs).toHaveBeenCalledTimes(1);

    const withCv = makeApplication({ id: "a3" });
    api.createApplication.mockResolvedValue(withCv);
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

    noRefetch();
    const renamed = { ...application, job_title: "Staff Engineer" };
    api.updateApplication.mockResolvedValue(renamed);
    await act(async () => {
      await result.current.applications.update("a1", { job_title: "Staff Engineer" });
    });
    expect(result.current.applications.applications[0].job_title).toBe("Staff Engineer");
    expect(loadCvs).toHaveBeenCalledTimes(1);

    const withoutCv = { ...renamed, cv_metadata_id: null, cv: null };
    api.updateApplication.mockResolvedValue(withoutCv);
    await act(async () => {
      await result.current.applications.update("a1", { cv_id: null });
    });
    expect(api.updateApplication).toHaveBeenLastCalledWith("a1", { cv_id: null });
    expect(result.current.applications.applications[0]).toMatchObject({ cv_metadata_id: null, cv: null });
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

    noRefetch();
    await act(async () => {
      await result.current.applications.remove("a2");
    });
    expect(api.deleteApplication).toHaveBeenCalledWith("a2");
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a1"]);
    expect(loadCvs).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.applications.remove("a1");
    });
    expect(result.current.applications.applications).toEqual([]);
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(2));
  });
});

describe("useApplications remove", () => {
  it("forgets the deleted application's detail", async () => {
    const application = makeApplication();
    api.listApplications.mockResolvedValue([application]);
    api.getApplication.mockResolvedValue(detailOf(application));
    api.deleteApplication.mockResolvedValue();
    const result = setup("a1");
    await waitFor(() => expect(result.current.detail.application?.id).toBe("a1"));

    await act(async () => {
      await result.current.applications.remove("a1");
    });

    expect(result.current.detail.application).toBeUndefined();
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

  it("does not retry an application that is not there, and retries other errors", async () => {
    api.listApplications.mockResolvedValue([]);
    api.getApplication.mockRejectedValue(new ApiError("Not found", 404));

    const gone = setup("a1");

    await waitFor(() => expect(gone.current.detail.error).toBeDefined());
    await act(() => new Promise((resolve) => setTimeout(resolve, 150)));
    expect(api.getApplication).toHaveBeenCalledTimes(1);

    api.getApplication.mockClear();
    api.getApplication.mockRejectedValue(new ApiError("Server error", 500));
    setup("a2");
    await waitFor(() => expect(api.getApplication.mock.calls.length).toBeGreaterThan(1));
  });

  it("asks for nothing without an id", async () => {
    api.listApplications.mockResolvedValue([]);

    const result = setup(null);

    await waitFor(() => expect(result.current.applications.isLoading).toBe(false));
    expect(api.getApplication).not.toHaveBeenCalled();
    expect(result.current.detail.application).toBeUndefined();
  });
});
