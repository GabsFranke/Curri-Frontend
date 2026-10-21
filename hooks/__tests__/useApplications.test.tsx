import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import * as applicationsApi from "@/lib/api/applications";
import { ApiError } from "@/lib/api/client";
import type { Application, ApplicationDetail, CreateApplicationResult, SavedJob } from "@/lib/api/applications";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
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
  bulkApplications: jest.fn(),
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const api = applicationsApi as jest.Mocked<typeof applicationsApi>;

const makeApplication = (overrides: Partial<Application> = {}): Application => ({
  id: "a1",
  auth0_user_id: "user-1",
  cv_metadata_id: "cv-1",
  posting_id: null,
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
const loadSaved = jest.fn();
/** A Jobs For You feed page and two postings' details, as Jobs For You keys them. */
const loadFeed = jest.fn();
const loadPosting = jest.fn();
const loadOtherPosting = jest.fn();

/** The hook under test, the CV list and the saved jobs (to see them reload) and one application's detail, on one cache. */
const setup = (detailId: string | null = null) => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, errorRetryInterval: 10 }}>{children}</SWRConfig>
  );
  return renderHook(
    () => ({
      applications: useApplications(),
      cvs: useSWR(CV_LIST_KEY, loadCvs),
      saved: useSWR(SAVED_JOBS_KEY, loadSaved),
      feed: useSWR(["jobs-feed", "{}"], loadFeed),
      posting: useSWR(["jobs-posting", "p1"], loadPosting),
      otherPosting: useSWR(["jobs-posting", "p2"], loadOtherPosting),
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
  // Also drops answers a test queued and did not use.
  jest.resetAllMocks();
  loadCvs.mockResolvedValue([]);
  loadSaved.mockResolvedValue([]);
  loadFeed.mockResolvedValue({});
  loadPosting.mockResolvedValue({});
  loadOtherPosting.mockResolvedValue({});
});

describe("isApplicationsKey", () => {
  it.each([
    [APPLICATIONS_KEY, true],
    [applicationKey("a1"), true],
    // A deleted CV may have been a saved job's tailored CV.
    [SAVED_JOBS_KEY, true],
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

  describe("with two moves of one card", () => {
    const stripe = makeApplication({ status: "APPLIED", stage: "APPLIED" });

    const startTwoMoves = async () => {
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
      // The board shows the latest move at once; the server gets the first only.
      expect(statuses(result)).toEqual({ a1: "OFFER" });
      await waitFor(() => expect(api.updateApplication).toHaveBeenCalledTimes(1));
      expect(api.updateApplication).toHaveBeenLastCalledWith("a1", { status: "INTERVIEWING" });
      return { result, first, second, firstMove, secondMove };
    };

    it("saves them in the order they were made, and keeps the last", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        first.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING", updated_at: "2026-10-20T10:00:00.000Z" });
        await firstMove;
      });
      // The first answer does not take the card back to Interviewing; the second save starts only now.
      expect(statuses(result)).toEqual({ a1: "OFFER" });
      expect(api.updateApplication).toHaveBeenCalledTimes(2);
      expect(api.updateApplication).toHaveBeenLastCalledWith("a1", { status: "OFFER" });

      await act(async () => {
        second.resolve({ ...stripe, status: "OFFER", stage: "OFFER", updated_at: "2026-10-20T10:01:00.000Z" });
        await secondMove;
      });
      expect(result.current.applications.applications[0]).toMatchObject({
        status: "OFFER",
        updated_at: "2026-10-20T10:01:00.000Z",
      });
      expect(mockShowSnackbar).not.toHaveBeenCalled();
    });

    it("takes the card back to the first move when the second fails", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        first.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING" });
        await firstMove;
      });
      await act(async () => {
        second.reject(new Error("500"));
        await expect(secondMove).resolves.toBe(false);
      });

      // Where the server is: Interviewing.
      expect(result.current.applications.applications[0]).toMatchObject({ status: "INTERVIEWING", stage: "INTERVIEWING" });
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move Stripe to Offer received. Please try again.", "error");
    });

    it("still makes the second move when the first fails", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        first.reject(new Error("500"));
        await expect(firstMove).resolves.toBe(false);
      });
      // The card keeps the latest move while it is on its way.
      expect(statuses(result)).toEqual({ a1: "OFFER" });
      expect(api.updateApplication).toHaveBeenCalledTimes(2);

      await act(async () => {
        second.resolve({ ...stripe, status: "OFFER", stage: "OFFER" });
        await secondMove;
      });
      expect(statuses(result)).toEqual({ a1: "OFFER" });
    });

    it("takes the card back to where it was when both fail", async () => {
      const { result, first, second, firstMove, secondMove } = await startTwoMoves();

      await act(async () => {
        first.reject(new Error("500"));
        await firstMove;
      });
      await act(async () => {
        second.reject(new Error("500"));
        await secondMove;
      });

      expect(result.current.applications.applications[0]).toMatchObject({ status: "APPLIED", stage: "APPLIED" });
    });
  });

  it("keeps a copy saved later than a move's answer", async () => {
    const stripe = makeApplication({ status: "APPLIED", stage: "APPLIED", updated_at: "2026-10-20T09:00:00.000Z" });
    api.listApplications.mockResolvedValue([stripe]);
    const move = deferred<Application>();
    api.updateApplication.mockReturnValueOnce(move.promise);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));
    noRefetch();

    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    await waitFor(() => expect(api.updateApplication).toHaveBeenCalledTimes(1));
    // A field saved meanwhile, after the move on the server.
    const renamed = { ...stripe, status: "INTERVIEWING" as const, stage: "INTERVIEWING" as const, job_title: "Staff Engineer", updated_at: "2026-10-20T09:02:00.000Z" };
    api.updateApplication.mockResolvedValueOnce(renamed);
    await act(async () => {
      await result.current.applications.update("a1", { job_title: "Staff Engineer" });
    });
    await act(async () => {
      move.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING", updated_at: "2026-10-20T09:01:00.000Z" });
      await moved;
    });

    expect(result.current.applications.applications[0]).toMatchObject({
      status: "INTERVIEWING",
      job_title: "Staff Engineer",
      updated_at: "2026-10-20T09:02:00.000Z",
    });
  });

  it("ends a move of a deleted card quietly", async () => {
    api.listApplications.mockResolvedValue([makeApplication({ status: "APPLIED", stage: "APPLIED" })]);
    const move = deferred<Application>();
    api.updateApplication.mockReturnValueOnce(move.promise);
    api.deleteApplication.mockResolvedValue();
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));
    noRefetch();

    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    await act(async () => {
      await result.current.applications.remove("a1");
    });
    await act(async () => {
      move.reject(new ApiError("Not found", 404));
      await expect(moved).resolves.toBe(false);
    });

    expect(result.current.applications.applications).toEqual([]);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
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

  it("goes back to the row of a list loaded meanwhile when the move fails, not to the older one", async () => {
    api.listApplications.mockResolvedValue([makeApplication({ status: "APPLIED", stage: "APPLIED" })]);
    const save = deferred<Application>();
    api.updateApplication.mockReturnValue(save.promise);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));

    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "OFFER");
    });
    // Moved to Interviewing elsewhere meanwhile, with a note.
    api.listApplications.mockResolvedValue([
      makeApplication({ notes: "Called back", updated_at: "2026-10-16T00:00:00.000Z" }),
    ]);
    await act(async () => {
      await result.current.applications.refresh();
    });
    expect(result.current.applications.applications[0]).toMatchObject({ status: "OFFER", notes: "Called back" });

    await act(async () => {
      save.reject(new Error("500"));
      await expect(moved).resolves.toBe(false);
    });
    expect(result.current.applications.applications[0]).toMatchObject({
      status: "INTERVIEWING",
      stage: "INTERVIEWING",
      notes: "Called back",
    });
  });

  it("puts the status back when a move made before the list loaded fails", async () => {
    api.listApplications.mockReturnValueOnce(new Promise<Application[]>(() => {}));
    api.listApplications.mockResolvedValue([makeApplication({ status: "APPLIED", stage: "APPLIED" })]);
    const save = deferred<Application>();
    api.updateApplication.mockReturnValue(save.promise);
    const result = setup();
    await waitFor(() => expect(api.listApplications).toHaveBeenCalledTimes(1));

    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "OFFER");
    });
    // The list loads again, with the move on its way.
    await waitFor(() => expect(statuses(result)).toEqual({ a1: "OFFER" }));

    await act(async () => {
      save.reject(new Error("500"));
      await expect(moved).resolves.toBe(false);
    });
    expect(result.current.applications.applications[0]).toMatchObject({ status: "APPLIED", stage: "APPLIED" });
    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move Stripe to Offer received. Please try again.", "error");
  });

  it("loads the list again when a move made before any list answered fails", async () => {
    api.listApplications
      .mockReturnValueOnce(new Promise<Application[]>(() => {}))
      .mockReturnValueOnce(new Promise<Application[]>(() => {}))
      .mockResolvedValue([makeApplication({ status: "APPLIED", stage: "APPLIED" })]);
    api.updateApplication.mockRejectedValue(new Error("500"));
    const result = setup();
    await waitFor(() => expect(api.listApplications).toHaveBeenCalledTimes(1));

    await act(async () => {
      await expect(result.current.applications.moveApplication("a1", "OFFER")).resolves.toBe(false);
    });

    await waitFor(() => expect(statuses(result)).toEqual({ a1: "APPLIED" }));
    expect(api.listApplications).toHaveBeenCalledTimes(3);
  });

  it("does nothing when moved to the status it has, not even to the list", async () => {
    api.listApplications.mockResolvedValue([makeApplication()]);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(1));
    const reload = deferred<Application[]>();
    api.listApplications.mockReturnValue(reload.promise);

    let reloaded!: Promise<unknown>;
    act(() => {
      reloaded = result.current.applications.refresh();
    });
    await act(async () => {
      await expect(result.current.applications.moveApplication("a1", "INTERVIEWING")).resolves.toBe(true);
    });
    expect(api.updateApplication).not.toHaveBeenCalled();

    // A reload already on its way is not thrown away.
    await act(async () => {
      reload.resolve([makeApplication(), makeApplication({ id: "a2" })]);
      await reloaded;
    });
    expect(result.current.applications.applications).toHaveLength(2);
  });

  it("writes nothing before the list loads, and loads it again with the change", async () => {
    const firstLoad = deferred<Application[]>();
    api.listApplications.mockReturnValueOnce(firstLoad.promise);
    const existing = makeApplication();
    const created = makeApplication({ id: "a2", company_name: "Linear" });
    api.listApplications.mockResolvedValue([created, existing]);
    api.createApplication.mockResolvedValue({ application: created, created: true });
    const result = setup();
    await waitFor(() => expect(api.listApplications).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.applications.create({ company_name: "Linear", application_date: "2026-10-20" });
    });
    // No list of one card: the list loads again.
    await waitFor(() => expect(api.listApplications).toHaveBeenCalledTimes(2));
    await act(async () => {
      firstLoad.resolve([existing]);
      await firstLoad.promise;
    });

    await waitFor(() =>
      expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a2", "a1"])
    );
  });

  it("adds an application, and reloads the CV list only when it was sent with a CV", async () => {
    api.listApplications.mockResolvedValue([]);
    const result = setup();
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(1));

    noRefetch();
    const withoutCv = makeApplication({ id: "a2", cv_metadata_id: null, cv: null });
    api.createApplication.mockResolvedValue({ application: withoutCv, created: true });
    await act(async () => {
      await result.current.applications.create({ company_name: "Acme", application_date: "2026-10-20" });
    });
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a2"]);
    expect(loadCvs).toHaveBeenCalledTimes(1);

    const withCv = makeApplication({ id: "a3" });
    api.createApplication.mockResolvedValue({ application: withCv, created: true });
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

describe("useApplications with saved jobs", () => {
  const savedJob: SavedJob = {
    posting_id: "p1",
    title: "Frontend Engineer",
    company: "Stripe",
    location: "Dublin, IE",
    is_remote: false,
    url: "https://stripe.example/jobs/1",
    saved_at: "2026-10-12T10:00:00.000Z",
    match_tier: "strong",
    match_overall: 86,
    tailored_cv_id: "cv-9",
  };
  const fromPosting = (overrides: Partial<Application> = {}) =>
    makeApplication({ id: "a9", posting_id: "p1", status: "INTERVIEWING", stage: "INTERVIEWING", ...overrides });

  /** The list loaded with `list`, and the saved jobs loaded once. */
  const load = async (list: Application[] = []) => {
    api.listApplications.mockResolvedValue(list);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(list.length));
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(1));
    noRefetch();
    return result;
  };

  it("shows a saved job's card in its new column at once, then the server's application in its place", async () => {
    const result = await load([makeApplication()]);
    const request = deferred<CreateApplicationResult>();
    api.createApplication.mockReturnValue(request.promise);

    let made!: Promise<boolean>;
    act(() => {
      made = result.current.applications.applyFromSaved(savedJob, "INTERVIEWING", { id: "cv-9", cv_name: "Stripe CV" });
    });

    expect(result.current.applications.pending).toEqual([
      {
        posting_id: "p1",
        company_name: "Stripe",
        job_title: "Frontend Engineer",
        application_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        status: "INTERVIEWING",
        stage: "INTERVIEWING",
        follow_up_date: null,
        // The tailored CV, named for its card.
        cv: { id: "cv-9", cv_name: "Stripe CV" },
      },
    ]);
    // Applied today, sent with the CV tailored for the job.
    expect(api.createApplication).toHaveBeenCalledWith({
      posting_id: "p1",
      status: "INTERVIEWING",
      application_date: result.current.applications.pending[0].application_date,
      cv_id: "cv-9",
    });
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a1"]);

    await act(async () => {
      request.resolve({ application: fromPosting(), created: true });
      await expect(made).resolves.toBe(true);
    });
    expect(result.current.applications.pending).toEqual([]);
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a9", "a1"]);
    // The job left the saved jobs; the tailored CV counts one more application.
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(2));
    // Jobs For You shows the job applied to: its feeds and its detail load again, not another posting's.
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadPosting).toHaveBeenCalledTimes(2));
    expect(loadOtherPosting).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("moves the application the posting already had to where the saved job was dropped", async () => {
    const result = await load();
    // The server answers with the posting's application it has, in Interviewing.
    api.createApplication.mockResolvedValue({ application: fromPosting(), created: false });
    const moved = deferred<Application>();
    api.updateApplication.mockReturnValue(moved.promise);

    let made!: Promise<boolean>;
    await act(async () => {
      made = result.current.applications.applyFromSaved(savedJob, "OFFER");
      await Promise.resolve();
    });

    await waitFor(() => expect(api.updateApplication).toHaveBeenCalledWith("a9", { status: "OFFER" }));
    expect(result.current.applications.applications[0]).toMatchObject({ id: "a9", status: "OFFER" });
    await act(async () => {
      moved.resolve(fromPosting({ status: "OFFER", stage: "OFFER", updated_at: "2026-10-20T10:00:00.000Z" }));
      await expect(made).resolves.toBe(true);
    });
  });

  it("does not move a new application, made where it was dropped", async () => {
    const result = await load();
    api.createApplication.mockResolvedValue({ application: fromPosting(), created: true });

    await act(async () => {
      await result.current.applications.applyFromSaved(savedJob, "INTERVIEWING");
    });

    expect(api.updateApplication).not.toHaveBeenCalled();
  });

  it("loads the list again when making a posting's application fails, as the server may have made it", async () => {
    const result = await load([makeApplication()]);
    api.listApplications.mockResolvedValue([makeApplication(), fromPosting()]);
    api.createApplication.mockRejectedValue(new Error("timeout"));

    await act(async () => {
      await result.current.applications.applyFromSaved(savedJob, "INTERVIEWING");
    });

    await waitFor(() =>
      expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a1", "a9"])
    );
    await waitFor(() => expect(loadPosting).toHaveBeenCalledTimes(2));
  });

  it("drops a saved job's card as soon as the list has its application", async () => {
    const result = await load();
    api.createApplication.mockReturnValue(new Promise<CreateApplicationResult>(() => {}));
    act(() => {
      void result.current.applications.applyFromSaved({ ...savedJob, tailored_cv_id: null }, "APPLIED");
    });
    expect(api.createApplication.mock.calls[0][0].cv_id).toBeUndefined();
    expect(result.current.applications.pending).toHaveLength(1);

    // The list loads again with it (made in another tab) before this request answers.
    api.listApplications.mockResolvedValue([fromPosting({ status: "APPLIED", stage: "APPLIED" })]);
    await act(async () => {
      await result.current.applications.refresh();
    });

    expect(result.current.applications.pending).toEqual([]);
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a9"]);
  });

  it("takes the job back to the saved jobs and says so when it fails", async () => {
    const result = await load([makeApplication()]);
    api.createApplication.mockRejectedValue(new Error("500"));

    let made = true;
    await act(async () => {
      made = await result.current.applications.applyFromSaved(savedJob, "OFFER");
    });

    expect(made).toBe(false);
    expect(result.current.applications.pending).toEqual([]);
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(["a1"]);
    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move Stripe to Offer received. Please try again.", "error");
    // The saved jobs load again: the posting or its tailored CV may be gone.
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(2));
  });

  it("keeps the newer copy and a move on its way when the server answers with the posting's application it has", async () => {
    const existing = fromPosting({ status: "APPLIED", stage: "APPLIED" });
    const result = await load([existing]);
    api.updateApplication.mockReturnValue(new Promise<Application>(() => {}));
    act(() => {
      void result.current.applications.moveApplication("a9", "OFFER");
    });
    // The server's copy, from before the move.
    api.createApplication.mockResolvedValue({ application: existing, created: false });

    await act(async () => {
      await result.current.applications.create({ posting_id: "p1", application_date: "2026-10-20" });
    });

    expect(result.current.applications.applications).toHaveLength(1);
    expect(result.current.applications.applications[0]).toMatchObject({ id: "a9", status: "OFFER", stage: "OFFER" });
  });

  it("reloads the saved jobs when an application made from a posting is deleted, alone or in bulk", async () => {
    const result = await load([
      fromPosting(),
      makeApplication({ id: "a2" }),
      fromPosting({ id: "a3", posting_id: "p3" }),
    ]);
    api.deleteApplication.mockResolvedValue();

    // Not made from a posting: nothing to reload.
    await act(async () => {
      await result.current.applications.remove("a2");
    });
    expect(loadSaved).toHaveBeenCalledTimes(1);

    expect(loadFeed).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.applications.remove("a9");
    });
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(2));
    // Jobs For You no longer shows that job applied to.
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadPosting).toHaveBeenCalledTimes(2));
    expect(loadOtherPosting).toHaveBeenCalledTimes(1);

    api.bulkApplications.mockResolvedValue({ succeeded: ["a3"], failed: [], applications: [] });
    await act(async () => {
      await result.current.applications.bulk({ action: "delete", ids: ["a3"] });
    });
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(3));
    // p3's detail is not loaded here; p1's is left alone.
    expect(loadPosting).toHaveBeenCalledTimes(2);
    expect(result.current.applications.applications).toEqual([]);
  });
});

describe("useApplications bulk", () => {
  const stripe = makeApplication({ id: "a1", status: "APPLIED", stage: "APPLIED" });
  const linear = makeApplication({ id: "a2", company_name: "Linear", status: "APPLIED", stage: "APPLIED", cv_metadata_id: null, cv: null });
  const vercel = makeApplication({ id: "a3", company_name: "Vercel", status: "INTERVIEWING", stage: "INTERVIEWING" });

  const rejected = (application: Application, updatedAt = "2026-10-20T10:00:00.000Z"): Application => ({
    ...application,
    status: "REJECTED",
    updated_at: updatedAt,
  });

  const load = async (list: Application[] = [stripe, linear, vercel]) => {
    api.listApplications.mockResolvedValue(list);
    const result = setup();
    await waitFor(() => expect(result.current.applications.applications).toHaveLength(list.length));
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(1));
    noRefetch();
    return result;
  };

  it("moves many applications in one request and writes the rows the server saved", async () => {
    const result = await load();
    const answer = { succeeded: ["a1", "a2"], failed: [], applications: [rejected(stripe), rejected(linear)] };
    api.bulkApplications.mockResolvedValue(answer);

    let returned: unknown;
    await act(async () => {
      returned = await result.current.applications.bulk({ action: "move", ids: ["a1", "a2"], status: "REJECTED" });
    });

    expect(api.bulkApplications).toHaveBeenCalledWith({ action: "move", ids: ["a1", "a2"], status: "REJECTED" });
    expect(returned).toEqual(answer);
    expect(statuses(result)).toEqual({ a1: "REJECTED", a2: "REJECTED", a3: "INTERVIEWING" });
    expect(result.current.applications.applications[0].updated_at).toBe("2026-10-20T10:00:00.000Z");
    // A move changes no CV's count.
    expect(loadCvs).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("keeps a card's own move on its way over a bulk move, and goes back to the bulk's row when that move fails", async () => {
    const result = await load();
    const own = deferred<Application>();
    api.updateApplication.mockReturnValueOnce(own.promise);
    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    api.bulkApplications.mockResolvedValue({ succeeded: ["a1", "a2"], failed: [], applications: [rejected(stripe), rejected(linear)] });

    await act(async () => {
      await result.current.applications.bulk({ action: "move", ids: ["a1", "a2"], status: "REJECTED" });
    });
    expect(statuses(result)).toEqual({ a1: "INTERVIEWING", a2: "REJECTED", a3: "INTERVIEWING" });

    await act(async () => {
      own.reject(new Error("500"));
      await expect(moved).resolves.toBe(false);
    });
    // Where the server is: the bulk move.
    expect(statuses(result)).toEqual({ a1: "REJECTED", a2: "REJECTED", a3: "INTERVIEWING" });
  });

  it.each([
    ["before", "2026-10-20T09:00:00.000Z", "REJECTED"],
    ["after", "2026-10-20T11:00:00.000Z", "INTERVIEWING"],
  ])("ends where the server is when a card's own move was saved %s the bulk move", async (_when, savedAt, expected) => {
    const result = await load();
    const own = deferred<Application>();
    api.updateApplication.mockReturnValueOnce(own.promise);
    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    api.bulkApplications.mockResolvedValue({ succeeded: ["a1"], failed: [], applications: [rejected(stripe)] });
    await act(async () => {
      await result.current.applications.bulk({ action: "move", ids: ["a1"], status: "REJECTED" });
    });

    await act(async () => {
      own.resolve({ ...stripe, status: "INTERVIEWING", stage: "INTERVIEWING", updated_at: savedAt });
      await moved;
    });

    expect(result.current.applications.applications[0].status).toBe(expected);
  });

  it("deletes many: drops the deleted ones and keeps the failed ones, without reloading the CV list for CV-less ones", async () => {
    const result = await load();
    api.bulkApplications.mockResolvedValue({ succeeded: ["a2"], failed: [{ id: "a1", reason: "error" }], applications: [] });

    await act(async () => {
      await result.current.applications.bulk({ action: "delete", ids: ["a1", "a2"] });
    });

    expect(api.bulkApplications).toHaveBeenCalledWith({ action: "delete", ids: ["a1", "a2"] });
    expect(Object.keys(statuses(result))).toEqual(["a1", "a3"]);
    expect(loadCvs).toHaveBeenCalledTimes(1);
    expect(api.listApplications).toHaveBeenCalledTimes(1);
  });

  it("reloads the CV list when a deleted application had a CV, and forgets its detail", async () => {
    api.getApplication.mockResolvedValue(detailOf(stripe));
    api.listApplications.mockResolvedValue([stripe, linear]);
    const result = setup("a1");
    await waitFor(() => expect(result.current.detail.application?.id).toBe("a1"));
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(1));
    noRefetch();
    api.bulkApplications.mockResolvedValue({ succeeded: ["a1", "a2"], failed: [], applications: [] });

    await act(async () => {
      await result.current.applications.bulk({ action: "delete", ids: ["a1", "a2"] });
    });

    expect(result.current.applications.applications).toEqual([]);
    expect(result.current.detail.application).toBeUndefined();
    await waitFor(() => expect(loadCvs).toHaveBeenCalledTimes(2));
  });

  it("ends the move of a card it deleted quietly", async () => {
    const result = await load();
    const own = deferred<Application>();
    api.updateApplication.mockReturnValueOnce(own.promise);
    let moved!: Promise<boolean>;
    act(() => {
      moved = result.current.applications.moveApplication("a1", "INTERVIEWING");
    });
    api.bulkApplications.mockResolvedValue({ succeeded: ["a1"], failed: [], applications: [] });
    await act(async () => {
      await result.current.applications.bulk({ action: "delete", ids: ["a1"] });
    });

    await act(async () => {
      own.reject(new ApiError("Not found", 404));
      await expect(moved).resolves.toBe(false);
    });

    expect(Object.keys(statuses(result))).toEqual(["a2", "a3"]);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("loads the list again when the server does not have an id", async () => {
    const result = await load();
    api.listApplications.mockResolvedValue([linear, vercel]);
    api.bulkApplications.mockResolvedValue({
      succeeded: ["a2"],
      failed: [{ id: "a1", reason: "not_found" }],
      applications: [rejected(linear)],
    });

    await act(async () => {
      await result.current.applications.bulk({ action: "move", ids: ["a1", "a2"], status: "REJECTED" });
    });

    await waitFor(() => expect(Object.keys(statuses(result))).toEqual(["a2", "a3"]));
    expect(api.listApplications).toHaveBeenCalledTimes(2);
  });

  it("sends more than 100 ids in requests of 100, and counts a failed request's ids as failed", async () => {
    const many = Array.from({ length: 150 }, (_, index) =>
      makeApplication({ id: `m${index}`, status: "APPLIED", stage: "APPLIED", cv_metadata_id: null, cv: null })
    );
    const result = await load(many);
    const ids = many.map((application) => application.id);
    api.bulkApplications
      .mockResolvedValueOnce({ succeeded: ids.slice(0, 100), failed: [], applications: [] })
      .mockRejectedValueOnce(new Error("500"));

    let answer!: Awaited<ReturnType<typeof result.current.applications.bulk>>;
    await act(async () => {
      answer = await result.current.applications.bulk({ action: "delete", ids });
    });

    expect(api.bulkApplications).toHaveBeenNthCalledWith(1, { action: "delete", ids: ids.slice(0, 100) });
    expect(api.bulkApplications).toHaveBeenNthCalledWith(2, { action: "delete", ids: ids.slice(100) });
    expect(answer.succeeded).toHaveLength(100);
    expect(answer.failed).toEqual(ids.slice(100).map((id) => ({ id, reason: "error" })));
    expect(result.current.applications.applications.map((application) => application.id)).toEqual(ids.slice(100));
  });

  it("writes what a later request did when an earlier one failed, and counts the failed one's ids as failed", async () => {
    const many = Array.from({ length: 150 }, (_, index) =>
      makeApplication({ id: `m${index}`, status: "APPLIED", stage: "APPLIED", cv_metadata_id: null, cv: null })
    );
    const result = await load(many);
    const ids = many.map((application) => application.id);
    const moved = many.slice(100).map((application) => rejected(application));
    api.bulkApplications
      .mockRejectedValueOnce(new Error("500"))
      .mockResolvedValueOnce({ succeeded: ids.slice(100), failed: [], applications: moved });

    let answer!: Awaited<ReturnType<typeof result.current.applications.bulk>>;
    await act(async () => {
      answer = await result.current.applications.bulk({ action: "move", ids, status: "REJECTED" });
    });

    expect(api.bulkApplications).toHaveBeenCalledTimes(2);
    expect(answer.succeeded).toEqual(ids.slice(100));
    expect(answer.failed).toEqual(ids.slice(0, 100).map((id) => ({ id, reason: "error" })));
    expect(answer.applications).toEqual(moved);
    const shown = statuses(result);
    expect(shown.m0).toBe("APPLIED");
    expect(shown.m99).toBe("APPLIED");
    expect(shown.m100).toBe("REJECTED");
    expect(shown.m149).toBe("REJECTED");
  });

  it("throws when the request fails, and keeps the list", async () => {
    const result = await load();
    api.bulkApplications.mockRejectedValue(new Error("500"));

    await act(async () => {
      await expect(result.current.applications.bulk({ action: "delete", ids: ["a1"] })).rejects.toThrow("500");
    });

    expect(Object.keys(statuses(result))).toEqual(["a1", "a2", "a3"]);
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
