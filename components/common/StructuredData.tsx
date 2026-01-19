export function WebsiteStructuredData() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Curri',
    description: 'AI-powered CV builder for creating personalized, professional resumes tailored to specific job roles',
    url: 'https://curri-ai.com',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: '6.00',
      highPrice: '50.00',
      offerCount: '5',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.8',
      ratingCount: '150',
    },
    featureList: [
      'AI-powered content generation',
      'Professional CV templates',
      'ATS-friendly formatting',
      'Multiple AI models (GPT, Claude, Gemini)',
      'Profile optimization',
      'PDF generation',
      'Custom templates',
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
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Curri',
    url: 'https://curri-ai.com',
    logo: 'https://curri-ai.com/logo.png',
    sameAs: [
      // Add your social media profiles when available
      // 'https://twitter.com/curri_ai',
      // 'https://linkedin.com/company/curri',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'Customer Support',
      availableLanguage: 'English',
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
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Do I need a subscription to use Curri?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'No. You can buy credits one-time or subscribe for convenience. All features are available regardless of how you purchase credits.',
        },
      },
      {
        '@type': 'Question',
        name: 'Do credits expire?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Never. Your credits remain in your account indefinitely and you can use them at your own pace.',
        },
      },
      {
        '@type': 'Question',
        name: 'Are all features included with any purchase?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. There are no feature restrictions. Everyone gets access to all AI models, all templates, and all features regardless of purchase amount.',
        },
      },
      {
        '@type': 'Question',
        name: 'Can I cancel my subscription anytime?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Absolutely. You can cancel anytime and keep your remaining credits.',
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
