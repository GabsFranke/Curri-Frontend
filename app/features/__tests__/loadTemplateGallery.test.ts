import { loadTemplateGallery } from "../loadTemplateGallery";
import { logError } from "@/lib/logger";

jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const fetchMock = jest.fn();
const ORIGINAL_URL = process.env.NEXT_PUBLIC_API_URL;

beforeEach(() => {
  fetchMock.mockReset();
  (logError as jest.Mock).mockClear();
  global.fetch = fetchMock;
  process.env.NEXT_PUBLIC_API_URL = "https://api.test/";
});

afterAll(() => {
  process.env.NEXT_PUBLIC_API_URL = ORIGINAL_URL;
});

const answer = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

describe("loadTemplateGallery", () => {
  it("reads the public templates, kept for the page's five minutes", async () => {
    const body = { data: [{ id: "a", name: "A" }], total: 12 };
    fetchMock.mockResolvedValue(answer(body));

    await expect(loadTemplateGallery()).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.test/api/v1/public/templates?limit=24",
      expect.objectContaining({ next: { revalidate: 300 } })
    );
  });

  it.each([
    ["a failed request", () => fetchMock.mockRejectedValue(new Error("offline"))],
    ["a non-OK answer", () => fetchMock.mockResolvedValue(answer({}, 502))],
    ["an answer without a list", () => fetchMock.mockResolvedValue(answer({ nope: true }))],
  ])("logs and returns null on %s, so the page renders without the band", async (_name, arrange) => {
    arrange();

    await expect(loadTemplateGallery()).resolves.toBeNull();
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it("returns null without logging a request when the API url is not set", async () => {
    delete process.env.NEXT_PUBLIC_API_URL;

    await expect(loadTemplateGallery()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it("returns null when there are no templates", async () => {
    fetchMock.mockResolvedValue(answer({ data: [], total: 0 }));

    await expect(loadTemplateGallery()).resolves.toBeNull();
  });
});
