import { HOME_VIDEOS, HOME_VIDEOS_UPLOAD_DATE } from "@/lib/homeVideos";

export function WebsiteStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Curri",
    description:
      "AI-powered CV builder for creating personalized, ATS-friendly resumes tailored to specific job roles. Upload your resume, paste a job description, and get a professional CV in minutes.",
    url: "https://curri-ai.com",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    browserRequirements: "Requires JavaScript. Requires HTML5.",
    // No offers: the prices are the backend's Lemon Squeezy variants, set at deploy time, so none
    // here could be kept true. No rating either: the site shows no reviews.
    featureList: [
      "AI-powered content generation",
      "Professional CV templates",
      "ATS-friendly formatting",
      // The models the home page's pricing toggle names.
      "Multiple AI models (GLM, Claude Sonnet)",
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

export function OrganizationStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Curri",
    url: "https://curri-ai.com",
    logo: "https://curri-ai.com/logo.png",
    // No sameAs: the site links no social profile of its own.
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "Customer Support",
      // The footer's Contact address.
      email: "contact@curri-ai.com",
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

/** schema.org FAQPage of `faqs`, which the page must show word for word (Google's rule for FAQ markup). */
export function FAQStructuredData({ faqs }: { faqs: { question: string; answer: string }[] }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />;
}
