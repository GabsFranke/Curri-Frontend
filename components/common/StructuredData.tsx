export function WebsiteStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Curri - AI CV Builder",
    description:
      "AI-powered CV builder for creating personalized, ATS-friendly resumes tailored to specific job roles. Upload your resume, paste a job description, and get a professional CV in seconds.",
    url: "https://curri-ai.com",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    browserRequirements: "Requires JavaScript. Requires HTML5.",
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: "10.00",
      highPrice: "40.00",
      offerCount: "3",
    },
    // Removed fake rating - add back when you have real user reviews
    featureList: [
      "AI-powered content generation",
      "Professional CV templates",
      "ATS-friendly formatting",
      "Multiple AI models (GPT-4, Claude, Gemini)",
      "Profile optimization",
      "Job-specific CV tailoring",
      "PDF generation",
      "Custom templates",
      "Inline editing",
      "Style customization",
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}

export function VideoStructuredData() {
  const videos = [
    // Full workflow videos
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "AI CV Generation Demo - Curri",
      description:
        "Watch how Curri's AI agents create a professional, tailored CV in seconds from a job description",
      thumbnailUrl:
        "https://curri-ai.com/videos/full-workflow/cv-generation-short.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT15S",
      contentUrl:
        "https://curri-ai.com/videos/full-workflow/cv-generation-short.mp4",
      embedUrl:
        "https://curri-ai.com/videos/full-workflow/cv-generation-short.mp4",
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "AI Profile Import - Curri",
      description:
        "See how Curri extracts and structures your career information from an existing resume",
      thumbnailUrl:
        "https://curri-ai.com/videos/full-workflow/profile-import-montage.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT47S",
      contentUrl:
        "https://curri-ai.com/videos/full-workflow/profile-import-montage.mp4",
      embedUrl:
        "https://curri-ai.com/videos/full-workflow/profile-import-montage.mp4",
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Job-Specific CV Generation - Curri",
      description:
        "Watch AI tailor your CV content to match specific job requirements and keywords",
      thumbnailUrl:
        "https://curri-ai.com/videos/full-workflow/cv-generation-montage.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT37S",
      contentUrl:
        "https://curri-ai.com/videos/full-workflow/cv-generation-montage.mp4",
      embedUrl:
        "https://curri-ai.com/videos/full-workflow/cv-generation-montage.mp4",
    },
    // Agentic features - Profile domain
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Smart Fact Extraction - Curri AI",
      description:
        "AI automatically identifies skills, technologies, achievements, and metrics from your conversation",
      thumbnailUrl:
        "https://curri-ai.com/videos/agentic-features/profile-domain/facts-1.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT20S",
      contentUrl:
        "https://curri-ai.com/videos/agentic-features/profile-domain/facts-1.mp4",
      embedUrl:
        "https://curri-ai.com/videos/agentic-features/profile-domain/facts-1.mp4",
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Intelligent Content Enhancement - Curri AI",
      description:
        "Transform basic descriptions into compelling professional narratives with AI",
      thumbnailUrl:
        "https://curri-ai.com/videos/agentic-features/profile-domain/enhanced-content-1.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT25S",
      contentUrl:
        "https://curri-ai.com/videos/agentic-features/profile-domain/enhanced-content-1.mp4",
      embedUrl:
        "https://curri-ai.com/videos/agentic-features/profile-domain/enhanced-content-1.mp4",
    },
    // Agentic features - Application domain
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Job Description Analysis - Curri AI",
      description:
        "AI parses job postings to identify key requirements and ATS keywords",
      thumbnailUrl:
        "https://curri-ai.com/videos/agentic-features/application-domain/job-analysis-1.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT18S",
      contentUrl:
        "https://curri-ai.com/videos/agentic-features/application-domain/job-analysis-1.mp4",
      embedUrl:
        "https://curri-ai.com/videos/agentic-features/application-domain/job-analysis-1.mp4",
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Strategic Content Tailoring - Curri AI",
      description:
        "AI reframes your experiences to match job requirements and integrates keywords naturally",
      thumbnailUrl:
        "https://curri-ai.com/videos/agentic-features/application-domain/tailored-content-1.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT22S",
      contentUrl:
        "https://curri-ai.com/videos/agentic-features/application-domain/tailored-content-1.mp4",
      embedUrl:
        "https://curri-ai.com/videos/agentic-features/application-domain/tailored-content-1.mp4",
    },
    // Non-agentic features
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Professional CV Templates - Curri",
      description:
        "Choose from ATS-friendly templates and apply them instantly to your CV",
      thumbnailUrl:
        "https://curri-ai.com/videos/non-agentic-features/apply-template.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT30S",
      contentUrl:
        "https://curri-ai.com/videos/non-agentic-features/apply-template.mp4",
      embedUrl:
        "https://curri-ai.com/videos/non-agentic-features/apply-template.mp4",
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Visual Style Editor - Curri",
      description:
        "Customize colors, fonts, and spacing to match your personal brand",
      thumbnailUrl:
        "https://curri-ai.com/videos/non-agentic-features/style-editor-template-1.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT28S",
      contentUrl:
        "https://curri-ai.com/videos/non-agentic-features/style-editor-template-1.mp4",
      embedUrl:
        "https://curri-ai.com/videos/non-agentic-features/style-editor-template-1.mp4",
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "Inline CV Editing - Curri",
      description:
        "Fine-tune any section with direct editing for full control over your CV",
      thumbnailUrl:
        "https://curri-ai.com/videos/non-agentic-features/inline-edit-1.jpg",
      uploadDate: "2026-01-28T00:00:00Z",
      duration: "PT15S",
      contentUrl:
        "https://curri-ai.com/videos/non-agentic-features/inline-edit-1.mp4",
      embedUrl:
        "https://curri-ai.com/videos/non-agentic-features/inline-edit-1.mp4",
    },
  ];

  return (
    <>
      {videos.map((video, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(video) }}
        />
      ))}
    </>
  );
}

export function OrganizationStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Curri",
    url: "https://curri-ai.com",
    logo: "https://curri-ai.com/logo.png",
    sameAs: ["https://www.linkedin.com/company/curriai"],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "Customer Support",
      availableLanguage: "English",
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}

export function FAQStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Do I need a subscription to use Curri?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. You can buy credits one-time or subscribe for convenience. All features are available regardless of how you purchase credits.",
        },
      },
      {
        "@type": "Question",
        name: "Do credits expire?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Never. Your credits remain in your account indefinitely and you can use them at your own pace.",
        },
      },
      {
        "@type": "Question",
        name: "Are all features included with any purchase?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. There are no feature restrictions. Everyone gets access to all AI models, all templates, and all features regardless of purchase amount.",
        },
      },
      {
        "@type": "Question",
        name: "Can I cancel my subscription anytime?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Absolutely. You can cancel anytime and keep your remaining credits.",
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}
