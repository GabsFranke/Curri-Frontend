import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = 'https://curri-ai.com';
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard/',
          '/api/',
          '/auth/',
          '/roadmap',
          '/changelog',
          '/test-auth-backend',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
