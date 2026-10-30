import { NextResponse } from 'next/server';
import { HOME_VIDEOS, HOME_VIDEOS_UPLOAD_DATE } from '@/lib/_archive/homeVideos';

export async function GET() {
  const baseUrl = 'https://curri-ai.com';
  
  // The home page's demo videos, as its VideoObject JSON-LD describes them.
  const videos = HOME_VIDEOS.map((video) => ({
    loc: `${baseUrl}/`,
    video: {
      thumbnail_loc: `${baseUrl}${video.path}.jpg`,
      title: video.title,
      description: video.description,
      content_loc: `${baseUrl}${video.path}.mp4`,
      duration: video.durationSeconds,
      publication_date: HOME_VIDEOS_UPLOAD_DATE,
      family_friendly: 'yes',
      requires_subscription: 'no',
    },
  }));

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${videos
  .map(
    (item) => `  <url>
    <loc>${item.loc}</loc>
    <video:video>
      <video:thumbnail_loc>${item.video.thumbnail_loc}</video:thumbnail_loc>
      <video:title>${item.video.title}</video:title>
      <video:description>${item.video.description}</video:description>
      <video:content_loc>${item.video.content_loc}</video:content_loc>
      <video:duration>${item.video.duration}</video:duration>
      <video:publication_date>${item.video.publication_date}</video:publication_date>
      <video:family_friendly>${item.video.family_friendly}</video:family_friendly>
      <video:requires_subscription>${item.video.requires_subscription}</video:requires_subscription>
    </video:video>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new NextResponse(sitemap, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
