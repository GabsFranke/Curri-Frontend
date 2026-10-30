/**
 * The home page's VideoObject JSON-LD and the video sitemap describe the
 * videos the page plays, with the files' real lengths.
 */

import { existsSync } from "fs";
import path from "path";
import React from "react";
import { render } from "@testing-library/react";
import { GET } from "@/app/sitemap-videos.xml/_archive/route";
import { VideoStructuredData } from "../VideoStructuredData";

// A route handler needs the fetch API's Request, which jsdom lacks: keep only the body.
jest.mock("next/server", () => ({
  NextResponse: class {
    constructor(readonly body: string) {}
  },
}));

/** Each home page video's length in seconds, measured with ffprobe (format duration). */
const MEASURED_SECONDS: Record<string, number> = {
  "/videos/full-workflow/cv-generation-short.mp4": 15,
  "/videos/full-workflow/profile-import-montage.mp4": 47,
  "/videos/full-workflow/cv-generation-montage.mp4": 37,
  "/videos/agentic-features/profile-domain/facts-1.mp4": 31.6,
  "/videos/agentic-features/profile-domain/enhanced-content-1.mp4": 31.566667,
  "/videos/agentic-features/application-domain/job-analysis-1.mp4": 19.7,
  "/videos/agentic-features/application-domain/tailored-content-1.mp4": 25.9,
  "/videos/non-agentic-features/apply-template.mp4": 27.366667,
  "/videos/non-agentic-features/style-editor-template-1.mp4": 29.933333,
  "/videos/non-agentic-features/inline-edit-1.mp4": 19.1,
};

type Fields = Record<string, string>;

const pathOf = (url: string) => new URL(url).pathname;
const wholeSeconds = (url: string) => Math.round(MEASURED_SECONDS[pathOf(url)]);

function videoObjects(): Fields[] {
  const { container } = render(<VideoStructuredData />);
  return [...container.querySelectorAll('script[type="application/ld+json"]')].map((script) =>
    JSON.parse(script.textContent ?? "")
  );
}

/** Each `<video:video>` of the video sitemap, as its tags' text. */
async function sitemapVideos(): Promise<Fields[]> {
  const xml = ((await GET()) as unknown as { body: string }).body;
  return [...xml.matchAll(/<video:video>([\s\S]*?)<\/video:video>/g)].map(([, video]) =>
    Object.fromEntries([...video.matchAll(/<video:(\w+)>([^<]*)<\/video:\1>/g)].map(([, tag, text]) => [tag, text]))
  );
}

describe("home page videos", () => {
  it("cover every video the page plays", () => {
    expect(videoObjects().map((video) => pathOf(video.contentUrl)).sort()).toEqual(
      Object.keys(MEASURED_SECONDS).sort()
    );
  });

  it("give each video its file's length, in whole seconds", () => {
    const videos = videoObjects();

    expect(videos.map((video) => [pathOf(video.contentUrl), video.duration])).toEqual(
      videos.map((video) => [pathOf(video.contentUrl), `PT${wholeSeconds(video.contentUrl)}S`])
    );
  });

  it("point every URL at a file the site serves", () => {
    for (const video of videoObjects()) {
      for (const url of [video.contentUrl, video.thumbnailUrl, video.embedUrl]) {
        expect([url, existsSync(path.join(process.cwd(), "public", pathOf(url)))]).toEqual([url, true]);
      }
    }
  });

  it("promise no CV in seconds: the hero clip is cut from a 3:21 recording", () => {
    for (const video of videoObjects()) expect(video.description).not.toMatch(/in seconds/);
  });

  it("are the video sitemap's videos, with the same lengths", async () => {
    const fromJsonLd = videoObjects().map((video) => ({
      content_loc: video.contentUrl,
      thumbnail_loc: video.thumbnailUrl,
      title: video.name,
      description: video.description,
      duration: String(wholeSeconds(video.contentUrl)),
      publication_date: video.uploadDate.slice(0, 10),
    }));

    const tags = Object.keys(fromJsonLd[0]);

    expect((await sitemapVideos()).map((video) => Object.fromEntries(tags.map((tag) => [tag, video[tag]])))).toEqual(
      fromJsonLd
    );
  });
});
