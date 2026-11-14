import { Typography, Link } from '@mui/material';
import LegalPage from '../_legal/LegalPage';
import type { Metadata } from 'next';
import { defaultLocaleAlternates } from '@/lib/i18n/seo';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service for Curri - AI-powered CV builder platform',
  alternates: defaultLocaleAlternates('/terms'),
};

export default function TermsOfServicePage() {
  return (
    <LegalPage title="Terms of Service" updated="Last Updated: November 13, 2026">
      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          1. Acceptance of Terms
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          By accessing or using Curri {`("the Service")`}, you agree to be bound by these Terms of Service {`("Terms")`}. 
          If you do not agree to these Terms, please do not use the Service.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          These Terms constitute a legally binding agreement between you and Curri. We reserve the right to update 
          these Terms at any time. Continued use of the Service after changes constitutes acceptance of the updated Terms.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          2. Description of Service
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Curri is an AI-powered CV/resume builder platform that helps users create, customize, and generate 
          professional CVs using artificial intelligence technology. The Service includes:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>AI-assisted CV content generation and optimization</li>
          <li>Profile management and data storage</li>
          <li>CV template selection and customization</li>
          <li>PDF generation and download</li>
          <li>Chat interface with AI agents</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          3. User Accounts and Registration
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          To use the Service, you must create an account through our authentication provider, Auth0. You agree to:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Provide accurate and complete registration information</li>
          <li>Maintain the security of your account credentials</li>
          <li>Notify us immediately of any unauthorized access</li>
          <li>Be responsible for all activities under your account</li>
          <li>Be at least 16 years of age (or 13 with parental consent where permitted by law)</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          4. Subscription and Payment Terms
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Merchant of Record:</strong> All payments are processed by Lemon Squeezy {`("Lemon Squeezy")`}, 
          our authorized Merchant of Record. By subscribing to a paid plan, you agree to Lemon Squeezy&apos;s terms and conditions 
          available at{' '}
          <Link href="https://www.lemonsqueezy.com/terms" target="_blank" rel="noopener">
            https://www.lemonsqueezy.com/terms
          </Link>.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Subscription Plans:</strong> We offer multiple subscription tiers (Free, Basic, Standard, Premium, Pro) 
          with varying features and usage limits. Subscription fees are billed monthly in advance.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Credits:</strong> Paid subscriptions include monthly credits for AI interactions and PDF generation. 
          Additional credits may be purchased separately. Credits expire at the end of each billing period unless otherwise stated.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Price Changes:</strong> We reserve the right to change subscription prices with at least 30 days&apos; notice. 
          Price changes will not affect your current billing period.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Cancellation:</strong> You may cancel your subscription at any time through your account settings. 
          Cancellation takes effect at the end of your current billing period. 
          There are no refunds for unused subscription periods once a renewal payment has been processed.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          5. Refund Policy
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Please refer to our separate{' '}
          <Link href="/refund">Refund Policy</Link> for detailed information about refunds and cancellations.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          6. Acceptable Use Policy
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          You agree not to use the Service to:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Violate any applicable laws or regulations</li>
          <li>Infringe on intellectual property rights of others</li>
          <li>Upload false, misleading, or fraudulent information</li>
          <li>Attempt to gain unauthorized access to the Service or other users&apos; accounts</li>
          <li>Interfere with or disrupt the Service or servers</li>
          <li>Use automated systems (bots, scrapers) without permission</li>
          <li>Resell or redistribute the Service without authorization</li>
          <li>Generate content that is illegal, harmful, or violates third-party rights</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          7. Intellectual Property Rights
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Your Content:</strong> You retain all ownership rights to the content you create using the Service, 
          including your profile information and generated CVs. By using the Service, you grant us a limited license 
          to process, store, and display your content solely for the purpose of providing the Service.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Our Content:</strong> The Service, including its design, features, templates, and underlying technology, 
          is owned by Curri and protected by copyright, trademark, and other intellectual property laws. You may not 
          copy, modify, or reverse engineer any part of the Service.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>AI-Generated Content:</strong> Content generated by our AI agents is provided to you for your use. 
          However, you are responsible for reviewing and ensuring the accuracy of all AI-generated content before use.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          8. AI Services and Third-Party Providers
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Our Service uses AI models from Anthropic (Claude) and Z.ai (GLM), run by Amazon Web Services (Amazon Bedrock).
          By using the Service, you acknowledge that:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Your data is processed by Amazon Web Services to run these models</li>
          <li>AI-generated content may not always be accurate or appropriate</li>
          <li>You are responsible for reviewing all AI-generated content</li>
          <li>We do not guarantee the quality or suitability of AI-generated content</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          9. Data Privacy
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Your privacy is important to us. Please review our{' '}
          <Link href="/privacy">Privacy Policy</Link> to understand how we collect, use, and protect your personal information.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          10. Service Availability and Modifications
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We strive to provide reliable service but do not guarantee uninterrupted access. We reserve the right to:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Modify or discontinue features with reasonable notice</li>
          <li>Perform maintenance that may temporarily affect availability</li>
          <li>Update the Service to improve functionality or security</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          11. Termination
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We may suspend or terminate your account if you violate these Terms or engage in fraudulent activity. 
          Upon termination:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Your access to the Service will be revoked</li>
          <li>You may request a copy of your data within 30 days</li>
          <li>We may delete your data after 30 days</li>
          <li>No refunds will be provided for violations of these Terms</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          12. Disclaimers and Limitation of Liability
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Service &quot;As Is&quot;:</strong> The Service is provided &quot;as is&quot; without warranties of any kind, express or implied. 
          We do not guarantee that the Service will meet your requirements or be error-free.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>No Employment Guarantee:</strong> We do not guarantee that using our Service will result in employment 
          or job interviews. CV effectiveness depends on many factors beyond our control.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Limitation of Liability:</strong> To the maximum extent permitted by law, Curri shall not be liable for 
          any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, or 
          opportunities, arising from your use of the Service.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          13. Indemnification
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          You agree to indemnify and hold harmless Curri from any claims, damages, or expenses arising from your use 
          of the Service, violation of these Terms, or infringement of third-party rights.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          14. Governing Law and Dispute Resolution
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          These Terms are governed by the laws of Argentina. Any disputes shall be resolved through the courts 
          of Argentina, except where prohibited by law.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          15. Contact Information
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          For questions about these Terms, please contact us at:
        </Typography>
        <Typography variant="body1">
          Email: contact@curri-ai.com
        </Typography>
      </section>
    </LegalPage>
  );
}
