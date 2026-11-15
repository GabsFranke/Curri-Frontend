import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig, unstable_serialize } from "swr";
import { getPosting } from "@/lib/api/jobs";
import type { FeedItem, JobState } from "@/types/jobs.types";
import AddJobToChatButton from "../components/AddJobToChatButton";
import { postingDetailKey } from "../hooks/usePostingDetail";

jest.mock("@/lib/api/jobs", () => ({ getPosting: jest.fn() }));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const mockSetChatDrawerOpen = jest.fn();
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));

const mockAddJobToContext = jest.fn().mockReturnValue(true);
jest.mock("@/store/chatContextStore", () => ({
  ...jest.requireActual("@/store/chatContextStore"),
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addJobToContext: mockAddJobToContext }),
}));

const mockGetPosting = getPosting as jest.MockedFunction<typeof getPosting>;

const FOUND_AT = "2026-10-01T00:00:00.000Z";
const POSTING = "11111111-1111-4111-8111-111111111111";
const FULL = "We build the console operators use to plan routes. ".repeat(6).trim();
const PASTED = "The full description the user pasted from the posting. ".repeat(5).trim();

const state = (overrides: Partial<JobState> = {}): JobState => ({
  firstFoundAt: FOUND_AT,
  lastFoundAt: FOUND_AT,
  seenAt: null,
  savedAt: null,
  hiddenAt: null,
  appliedAt: null,
  tailoredCvId: null,
  ...overrides,
});

/** A feed card's item: only the snippet of the description. */
const cardItem = (overrides: Partial<FeedItem["job"]> = {}, postingId = POSTING): FeedItem => ({
  postingId,
  job: {
    id: "ext-1",
    source: "fixture",
    title: "Frontend Engineer",
    company: "Acme",
    description: "We build the console...",
    url: "https://jobs.example.com/1",
    location: "Remote",
    postedDate: FOUND_AT,
    ...overrides,
  },
  state: state(),
  isNew: false,
  isStale: false,
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
  scorable: true,
});

/** The posting detail: the full description, and the pasted one (null when none). */
const detailOf = (item: FeedItem, customDescription: string | null = null): FeedItem => ({
  ...item,
  job: { ...item.job, description: FULL },
  state: state({ hasCustomDescription: customDescription !== null }),
  customDescription,
});

const apiError = (statusCode: number, message: unknown) => ({
  name: "ApiError",
  message: "[object Object]",
  statusCode,
  errorData: { statusCode, message },
});

function renderButton(item: FeedItem, cached?: FeedItem, onAdded?: () => void) {
  const cache = new Map();
  if (cached) cache.set(unstable_serialize(postingDetailKey(item.postingId)), { data: cached });
  const onCardClick = jest.fn();
  render(
    <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>
      <div onClick={onCardClick}>
        <AddJobToChatButton item={item} onAdded={onAdded} />
      </div>
    </SWRConfig>
  );
  return { cache, onCardClick, button: screen.getByRole("button", { name: "Add to Chat" }) };
}

beforeEach(() => jest.clearAllMocks());

describe("Add to Chat on a job", () => {
  it("is an Add to Chat icon button whose click never reaches the card", async () => {
    const item = cardItem();
    const { button, onCardClick } = renderButton(item, detailOf(item));
    expect(screen.getByTestId("ChatIcon")).toBeInTheDocument();
    fireEvent.mouseOver(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Add to Chat");

    fireEvent.click(button);
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it("adds the cached detail at once, with its full description, opens the chat and says so like a CV", () => {
    const item = cardItem();
    const { button } = renderButton(item, detailOf(item));

    fireEvent.click(button);

    expect(mockGetPosting).not.toHaveBeenCalled();
    expect(mockAddJobToContext).toHaveBeenCalledTimes(1);
    expect(mockAddJobToContext).toHaveBeenCalledWith(
      {
        jobTitle: "Frontend Engineer",
        companyName: "Acme",
        jobDescription: FULL,
        jobPostUrl: "https://jobs.example.com/1",
      },
      "Job Opportunity"
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Frontend Engineer" to chat context', "success");
  });

  it("reads the full posting once when it is not cached, busy meanwhile, then adds it and caches it", async () => {
    const item = cardItem();
    let answer: (detail: FeedItem) => void = () => undefined;
    mockGetPosting.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { button, cache } = renderButton(item);

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    // The spinner stands in for the icon; it is hidden from assistive technology (aria-busy says it).
    expect(within(button).getByRole("progressbar", { hidden: true })).toHaveAttribute("aria-hidden", "true");
    expect(within(button).queryByTestId("ChatIcon")).not.toBeInTheDocument();
    // A second click while it loads does nothing.
    fireEvent.click(button);
    expect(mockGetPosting).toHaveBeenCalledTimes(1);
    expect(mockGetPosting).toHaveBeenCalledWith(POSTING);
    expect(mockAddJobToContext).not.toHaveBeenCalled();

    const detail = detailOf(item);
    await act(async () => answer(detail));

    expect(mockAddJobToContext).toHaveBeenCalledTimes(1);
    expect(mockAddJobToContext.mock.calls[0][0].jobDescription).toBe(FULL);
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    expect(button).not.toHaveAttribute("aria-busy");
    // A drawer opened next renders this detail from the cache at once (it still revalidates in the background).
    await waitFor(() => expect(cache.get(unstable_serialize(postingDetailKey(POSTING)))?.data).toEqual(detail));
  });

  it("reads the posting again when the cached item is not its detail (no customDescription)", async () => {
    const item = cardItem();
    mockGetPosting.mockResolvedValue(detailOf(item));
    const { button } = renderButton(item, item);

    fireEvent.click(button);

    await waitFor(() => expect(mockAddJobToContext).toHaveBeenCalledTimes(1));
    expect(mockGetPosting).toHaveBeenCalledTimes(1);
    expect(mockAddJobToContext.mock.calls[0][0].jobDescription).toBe(FULL);
  });

  it("lets the last press win: a read that ends after a later press adds nothing", async () => {
    const first = cardItem({ title: "First Job" }, "22222222-2222-4222-8222-222222222222");
    const second = cardItem({ title: "Second Job" }, "33333333-3333-4333-8333-333333333333");
    let answer: (detail: FeedItem) => void = () => undefined;
    mockGetPosting.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const cache = new Map();
    cache.set(unstable_serialize(postingDetailKey(second.postingId)), { data: detailOf(second) });
    render(
      <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>
        <ul>
          <li aria-label="first">
            <AddJobToChatButton item={first} />
          </li>
          <li aria-label="second">
            <AddJobToChatButton item={second} />
          </li>
        </ul>
      </SWRConfig>
    );

    fireEvent.click(within(screen.getByRole("listitem", { name: "first" })).getByRole("button", { name: "Add to Chat" }));
    fireEvent.click(within(screen.getByRole("listitem", { name: "second" })).getByRole("button", { name: "Add to Chat" }));
    await act(async () => answer(detailOf(first)));

    expect(mockAddJobToContext).toHaveBeenCalledTimes(1);
    expect(mockAddJobToContext.mock.calls[0][0].jobTitle).toBe("Second Job");
    expect(mockSetChatDrawerOpen).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Second Job" to chat context', "success");
  });

  it("tells its caller once the job is added (the drawer closes)", () => {
    const item = cardItem();
    const onAdded = jest.fn();
    const { button } = renderButton(item, detailOf(item), onAdded);
    fireEvent.click(button);
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(mockAddJobToContext.mock.invocationCallOrder[0]).toBeLessThan(onAdded.mock.invocationCallOrder[0]);
  });

  it("does not tell its caller when the add fails", async () => {
    mockGetPosting.mockRejectedValue(apiError(500, "Internal server error"));
    const onAdded = jest.fn();
    const { button } = renderButton(cardItem(), undefined, onAdded);
    fireEvent.click(button);
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(expect.any(String), "error"));
    expect(onAdded).not.toHaveBeenCalled();
  });

  it("says the chat is full when the cap refuses the job, opens the chat and does not tell its caller", () => {
    mockAddJobToContext.mockReturnValueOnce(false);
    const item = cardItem();
    const onAdded = jest.fn();
    const { button } = renderButton(item, detailOf(item), onAdded);

    fireEvent.click(button);

    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith("The chat holds up to 20 items. Remove one to add another.", "warning");
    expect(onAdded).not.toHaveBeenCalled();
  });

  it("sends the description the user pasted, not the job's own", () => {
    const item = cardItem();
    const { button } = renderButton(item, detailOf(item, PASTED));
    fireEvent.click(button);
    expect(mockAddJobToContext.mock.calls[0][0].jobDescription).toBe(PASTED);
  });

  it("leaves out an empty posting url, and names the job by its company when it has no title", () => {
    const item = cardItem({ url: "", title: "" });
    const { button } = renderButton(item, detailOf(item));
    fireEvent.click(button);
    const sent = mockAddJobToContext.mock.calls[0][0];
    expect(sent.jobPostUrl).toBeUndefined();
    expect(sent.jobTitle).toBeUndefined();
    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Acme" to chat context', "success");
  });

  it.each([
    ["a server error", apiError(500, "Internal server error"), "Could not add this job to the chat. Please try again."],
    [
      "a job no longer in the list",
      apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" }),
      "This job is no longer in your list.",
    ],
  ])("says when %s keeps it from being added, adds nothing and leaves the chat closed", async (_label, error, message) => {
    mockGetPosting.mockRejectedValue(error);
    const { button } = renderButton(cardItem());

    fireEvent.click(button);

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(message, "error"));
    expect(mockAddJobToContext).not.toHaveBeenCalled();
    expect(mockSetChatDrawerOpen).not.toHaveBeenCalled();
    expect(button).not.toHaveAttribute("aria-busy");
  });
});
