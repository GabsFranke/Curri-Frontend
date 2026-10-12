import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const mockAddJobToContext = jest.fn();
jest.mock("@/store/chatContextStore", () => ({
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
const cardItem = (overrides: Partial<FeedItem["job"]> = {}): FeedItem => ({
  postingId: POSTING,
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
  providerLastSeenAt: FOUND_AT,
  match: null,
  scoreOutdated: false,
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

function renderButton(item: FeedItem, cached?: FeedItem) {
  const cache = new Map();
  if (cached) cache.set(unstable_serialize(postingDetailKey(item.postingId)), { data: cached });
  const onCardClick = jest.fn();
  render(
    <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>
      <div onClick={onCardClick}>
        <AddJobToChatButton item={item} />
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
    expect(mockAddJobToContext).toHaveBeenCalledWith({
      jobTitle: "Frontend Engineer",
      companyName: "Acme",
      jobDescription: FULL,
      jobPostUrl: "https://jobs.example.com/1",
    });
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
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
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
    // A drawer opened next finds the detail without reading it again.
    await waitFor(() => expect(cache.get(unstable_serialize(postingDetailKey(POSTING)))?.data).toEqual(detail));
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
