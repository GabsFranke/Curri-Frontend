export function WebsiteStructuredData() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Curri",
    description:
      "AI CV builder that tailors your CV to each job posting. Upload your resume, pick a job or paste a posting, review each change and download the PDF.",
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
      // The levels the settings offer, and the model families the pricing toggle names.
      "Fast, Standard and Best AI levels (Claude and GLM)",
      "Profile optimization",
      "Job-specific CV tailoring",
      "PDF generation",
      "Custom templates",
      "Inline editing",
      "Style customization",
      "Job board with match scores",
      "Application tracker",
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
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
