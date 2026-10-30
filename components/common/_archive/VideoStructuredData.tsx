import { HOME_VIDEOS, HOME_VIDEOS_UPLOAD_DATE } from "@/lib/_archive/homeVideos";

/*
 * Archived with the video sitemap: the home page no longer plays these videos.
 */

/** A VideoObject for each demo video the home page plays. */
export function VideoStructuredData() {
  return (
    <>
      {HOME_VIDEOS.map((video) => {
        const structuredData = {
          "@context": "https://schema.org",
          "@type": "VideoObject",
          name: video.title,
          description: video.description,
          thumbnailUrl: `https://curri-ai.com${video.path}.jpg`,
          uploadDate: `${HOME_VIDEOS_UPLOAD_DATE}T00:00:00Z`,
          duration: `PT${video.durationSeconds}S`,
          contentUrl: `https://curri-ai.com${video.path}.mp4`,
          embedUrl: `https://curri-ai.com${video.path}.mp4`,
        };
        return (
          <script
            key={video.path}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
          />
        );
      })}
    </>
  );
}
