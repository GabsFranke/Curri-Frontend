/**
 * The public templates reads: pages of 24 until `total`, null when any read
 * fails, and a single template that is null on a 404 and throws otherwise.
 */

import { logError } from "@/lib/logger";
import { fetchAllPublicTemplates, fetchPublicTemplate, fetchPublicTemplatesPage } from "../publicTemplatesServer";

jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const fetchMock = jest.fn();
const ORIGINAL_ENV = process.env;

const template = (n: number) => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: null,
  styles: [],
  has_photo_spot: false,
  card: `/features/professional-templates/images/key-${n}/card.webp`,
  pages: [],
});
const templates = (from: number, count: number) => Array.from({ length: count }, (_, n) => template(from + n));
const answer = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

beforeEach(() => {
  fetchMock.mockReset();
  (logError as jest.Mock).mockClear();
  global.fetch = fetchMock;
  process.env = { ...ORIGINAL_ENV, NEXT_PUBLIC_API_URL: "https://api.test/" };
  delete process.env.JOBS_SSR_SHARED_KEY;
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe("fetchPublicTemplatesPage", () => {
  it("reads one page from the offset, kept for the pages' five minutes, with the server key when set", async () => {
    process.env.JOBS_SSR_SHARED_KEY = "secret";
    fetchMock.mockResolvedValue(answer({ data: templates(24, 2), total: 26 }));

    await expect(fetchPublicTemplatesPage(24)).resolves.toEqual({ data: templates(24, 2), total: 26 });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.test/api/v1/public/templates?limit=24&offset=24",
      expect.objectContaining({
        headers: { Accept: "application/json", "x-curri-ssr-key": "secret" },
        next: { revalidate: 300 },
      })
    );
  });

  it("throws on a non-OK answer and on an answer without a list", async () => {
    fetchMock.mockResolvedValueOnce(answer({}, 502));
    await expect(fetchPublicTemplatesPage(0)).rejects.toThrow("502");

    fetchMock.mockResolvedValueOnce(answer({ nope: true }));
    await expect(fetchPublicTemplatesPage(0)).rejects.toThrow("no data list");
  });
});

describe("fetchAllPublicTemplates", () => {
  it("reads pages of 24 until it has the total", async () => {
    fetchMock
      .mockResolvedValueOnce(answer({ data: templates(0, 24), total: 50 }))
      .mockResolvedValueOnce(answer({ data: templates(24, 24), total: 50 }))
      .mockResolvedValueOnce(answer({ data: templates(48, 2), total: 50 }));

    const all = await fetchAllPublicTemplates();

    expect(all).toHaveLength(50);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "https://api.test/api/v1/public/templates?limit=24&offset=0",
      "https://api.test/api/v1/public/templates?limit=24&offset=24",
      "https://api.test/api/v1/public/templates?limit=24&offset=48",
    ]);
  });

  it("stops after 20 pages whatever the total says", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      answer({ data: templates(Number(new URL(url).searchParams.get("offset")), 24), total: 100_000 })
    );

    const all = await fetchAllPublicTemplates();

    expect(fetchMock).toHaveBeenCalledTimes(20);
    expect(all).toHaveLength(480);
  });

  // Pages kept from different moments overlap by one after a template is added.
  it("lists a template once when two pages both hold it", async () => {
    fetchMock
      .mockResolvedValueOnce(answer({ data: templates(0, 24), total: 30 }))
      .mockResolvedValueOnce(answer({ data: templates(23, 6), total: 30 }));

    const all = await fetchAllPublicTemplates();

    expect(all?.map((item) => item.id)).toEqual(templates(0, 29).map((item) => item.id));
  });

  it("stops at an empty page", async () => {
    fetchMock.mockResolvedValue(answer({ data: [], total: 10 }));

    await expect(fetchAllPublicTemplates()).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a failed request", () => fetchMock.mockRejectedValue(new Error("offline"))],
    ["a non-OK answer", () => fetchMock.mockResolvedValue(answer({}, 500))],
    ["a failure on a later page", () => fetchMock
      .mockResolvedValueOnce(answer({ data: templates(0, 24), total: 30 }))
      .mockResolvedValueOnce(answer({}, 500))],
  ])("logs and returns null on %s", async (_name, arrange) => {
    arrange();

    await expect(fetchAllPublicTemplates()).resolves.toBeNull();
    expect(logError).toHaveBeenCalledTimes(1);
  });
});

describe("fetchPublicTemplate", () => {
  it("reads one template by key", async () => {
    fetchMock.mockResolvedValue(answer(template(1)));

    await expect(fetchPublicTemplate("key-1")).resolves.toEqual(template(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.test/api/v1/public/templates/key-1",
      expect.objectContaining({ next: { revalidate: 300 } })
    );
  });

  it("is null on a 404", async () => {
    fetchMock.mockResolvedValue(answer({}, 404));

    await expect(fetchPublicTemplate("gone")).resolves.toBeNull();
  });

  it("throws on any other failure, so the page shows its error page instead of a 404", async () => {
    fetchMock.mockResolvedValueOnce(answer({}, 503));
    await expect(fetchPublicTemplate("key-2")).rejects.toThrow("503");

    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(fetchPublicTemplate("key-3")).rejects.toThrow("offline");
  });

  it.each(["", "Modern", "a_b", "a b", "../x", "a".repeat(81)])(
    "is null for the key %j without asking the backend",
    async (key) => {
      await expect(fetchPublicTemplate(key)).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );
});

describe("the templates in a locale", () => {
  const urls = () => fetchMock.mock.calls.map(([url]) => url as string);

  it("asks for a locale other than the default, on a page, on the whole list and on one template", async () => {
    fetchMock.mockResolvedValue(answer({ data: templates(1, 1), total: 1 }));
    await fetchPublicTemplatesPage(0, "es");
    await fetchAllPublicTemplates("fr");
    fetchMock.mockResolvedValue(answer(template(1)));
    await fetchPublicTemplate("key-1", "pt");

    expect(urls()).toEqual([
      "https://api.test/api/v1/public/templates?limit=24&offset=0&locale=es",
      "https://api.test/api/v1/public/templates?limit=24&offset=0&locale=fr",
      "https://api.test/api/v1/public/templates/key-1?locale=pt",
    ]);
  });

  it("asks for no locale in the default one", async () => {
    fetchMock.mockResolvedValue(answer(template(1)));

    await fetchPublicTemplate("key-1", "en");

    expect(urls()).toEqual(["https://api.test/api/v1/public/templates/key-1"]);
  });

  it("sends the request again without the locale when a backend without translations rejects it", async () => {
    fetchMock.mockResolvedValueOnce(answer({}, 400)).mockResolvedValueOnce(answer(template(1)));

    await expect(fetchPublicTemplate("key-1", "es")).resolves.toEqual(template(1));
    expect(urls()).toEqual(["https://api.test/api/v1/public/templates/key-1?locale=es", "https://api.test/api/v1/public/templates/key-1"]);
  });
});
