/**
 * The demo videos the home page plays, for its VideoObject JSON-LD and the
 * video sitemap.
 */
export interface HomeVideo {
  /** Under `public/`, without the extension: `.mp4` is the video, `.jpg` its poster. */
  path: string;
  title: string;
  description: string;
  /** The file's own length, rounded to whole seconds (ffprobe). */
  durationSeconds: number;
}

/** The day the videos were committed (bb7a78a). */
export const HOME_VIDEOS_UPLOAD_DATE = "2026-01-28";

export const HOME_VIDEOS: HomeVideo[] = [
  // Hero
  {
    path: "/videos/full-workflow/cv-generation-short",
    title: "AI CV Generation Demo - Curri",
    description: "Watch how Curri's AI agents create a professional, tailored CV from a job description",
    durationSeconds: 15,
  },
  // How it works
  {
    path: "/videos/full-workflow/profile-import-montage",
    title: "AI Profile Import - Curri",
    description: "See how Curri extracts and structures your career information from an existing resume",
    durationSeconds: 47,
  },
  {
    path: "/videos/full-workflow/cv-generation-montage",
    title: "Job-Specific CV Generation - Curri",
    description: "Watch AI tailor your CV content to match specific job requirements and keywords",
    durationSeconds: 37,
  },
  // Key features: AI tabs
  {
    path: "/videos/agentic-features/profile-domain/facts-1",
    title: "Smart Fact Extraction - Curri AI",
    description: "AI automatically identifies skills, technologies, achievements, and metrics from your conversation",
    durationSeconds: 32,
  },
  {
    path: "/videos/agentic-features/profile-domain/enhanced-content-1",
    title: "Intelligent Content Enhancement - Curri AI",
    description: "Transform basic descriptions into compelling professional narratives with AI",
    durationSeconds: 32,
  },
  {
    path: "/videos/agentic-features/application-domain/job-analysis-1",
    title: "Job Description Analysis - Curri AI",
    description: "AI parses job postings to identify key requirements and ATS keywords",
    durationSeconds: 20,
  },
  {
    path: "/videos/agentic-features/application-domain/tailored-content-1",
    title: "Strategic Content Tailoring - Curri AI",
    description: "AI reframes your experiences to match job requirements and integrates keywords naturally",
    durationSeconds: 26,
  },
  // Key features: editing tools
  {
    path: "/videos/non-agentic-features/apply-template",
    title: "Professional CV Templates - Curri",
    description: "Choose from ATS-friendly templates and apply them instantly to your CV",
    durationSeconds: 27,
  },
  {
    path: "/videos/non-agentic-features/style-editor-template-1",
    title: "Visual Style Editor - Curri",
    description: "Customize colors, fonts, and spacing to match your personal brand",
    durationSeconds: 30,
  },
  {
    path: "/videos/non-agentic-features/inline-edit-1",
    title: "Inline CV Editing - Curri",
    description: "Fine-tune any section with direct editing for full control over your CV",
    durationSeconds: 19,
  },
];
