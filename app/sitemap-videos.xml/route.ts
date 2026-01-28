import { NextResponse } from 'next/server';

export async function GET() {
  const baseUrl = 'https://curri-ai.com';
  
  const videos = [
    // Full workflow videos
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/full-workflow/cv-generation-short.jpg`,
        title: 'AI CV Generation Demo - Curri',
        description: 'Watch how Curri\'s AI agents create a professional, tailored CV in seconds from a job description',
        content_loc: `${baseUrl}/videos/full-workflow/cv-generation-short.mp4`,
        duration: 15,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/full-workflow/profile-import-montage.jpg`,
        title: 'AI Profile Import - Curri',
        description: 'See how Curri extracts and structures your career information from an existing resume',
        content_loc: `${baseUrl}/videos/full-workflow/profile-import-montage.mp4`,
        duration: 47,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/full-workflow/cv-generation-montage.jpg`,
        title: 'Job-Specific CV Generation - Curri',
        description: 'Watch AI tailor your CV content to match specific job requirements and keywords',
        content_loc: `${baseUrl}/videos/full-workflow/cv-generation-montage.mp4`,
        duration: 37,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    // Agentic features - Profile domain
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/agentic-features/profile-domain/facts-1.jpg`,
        title: 'Smart Fact Extraction - Curri AI',
        description: 'AI automatically identifies skills, technologies, achievements, and metrics from your conversation',
        content_loc: `${baseUrl}/videos/agentic-features/profile-domain/facts-1.mp4`,
        duration: 20,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/agentic-features/profile-domain/enhanced-content-1.jpg`,
        title: 'Intelligent Content Enhancement - Curri AI',
        description: 'Transform basic descriptions into compelling professional narratives with AI',
        content_loc: `${baseUrl}/videos/agentic-features/profile-domain/enhanced-content-1.mp4`,
        duration: 25,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    // Agentic features - Application domain
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/agentic-features/application-domain/job-analysis-1.jpg`,
        title: 'Job Description Analysis - Curri AI',
        description: 'AI parses job postings to identify key requirements and ATS keywords',
        content_loc: `${baseUrl}/videos/agentic-features/application-domain/job-analysis-1.mp4`,
        duration: 18,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/agentic-features/application-domain/tailored-content-1.jpg`,
        title: 'Strategic Content Tailoring - Curri AI',
        description: 'AI reframes your experiences to match job requirements and integrates keywords naturally',
        content_loc: `${baseUrl}/videos/agentic-features/application-domain/tailored-content-1.mp4`,
        duration: 22,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    // Non-agentic features
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/non-agentic-features/apply-template.jpg`,
        title: 'Professional CV Templates - Curri',
        description: 'Choose from ATS-friendly templates and apply them instantly to your CV',
        content_loc: `${baseUrl}/videos/non-agentic-features/apply-template.mp4`,
        duration: 30,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/non-agentic-features/style-editor-template-1.jpg`,
        title: 'Visual Style Editor - Curri',
        description: 'Customize colors, fonts, and spacing to match your personal brand',
        content_loc: `${baseUrl}/videos/non-agentic-features/style-editor-template-1.mp4`,
        duration: 28,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
    {
      loc: `${baseUrl}/`,
      video: {
        thumbnail_loc: `${baseUrl}/videos/non-agentic-features/inline-edit-1.jpg`,
        title: 'Inline CV Editing - Curri',
        description: 'Fine-tune any section with direct editing for full control over your CV',
        content_loc: `${baseUrl}/videos/non-agentic-features/inline-edit-1.mp4`,
        duration: 15,
        publication_date: '2026-01-28',
        family_friendly: 'yes',
        requires_subscription: 'no',
      },
    },
  ];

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
