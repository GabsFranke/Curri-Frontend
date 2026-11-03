import { Typography, Link } from '@mui/material';
import LegalPage from '../_legal/LegalPage';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for Curri - How we collect, use, and protect your data',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="Last Updated: October 20, 2026">
      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          1. Introduction
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Curri {`("we," "our," or "us")`} is committed to protecting your privacy. This Privacy Policy explains how we 
          collect, use, disclose, and safeguard your personal information when you use our AI-powered CV builder platform.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          By using Curri, you consent to the data practices described in this policy. If you do not agree with this 
          policy, please do not use our Service.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          2. Information We Collect
        </Typography>
        
        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          2.1 Information You Provide
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We collect information you voluntarily provide when using our Service:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Account Information:</strong> Email address, name (via Auth0)</li>
          <li><strong>Profile Data:</strong> Work experience, education, skills, projects, certifications, awards, publications, volunteer work</li>
          <li><strong>CV Content:</strong> Generated CVs, customizations, and preferences</li>
          <li><strong>Chat History:</strong> Conversations with our AI agents</li>
          <li><strong>Uploaded Files:</strong> Profile pictures, documents for import</li>
          <li><strong>Job Descriptions:</strong> Job postings you provide for CV tailoring</li>
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          2.2 Automatically Collected Information
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Usage Data:</strong> Features used, pages visited, time spent</li>
          <li><strong>Cookies:</strong> Session cookies for authentication and preferences</li>
          <li><strong>IP Address and Browser User Agent:</strong> The IP address is used to limit request rates; the IP address and browser user agent are sent to Careerjet with job searches (see 4.2)</li>
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          2.3 Information from Third Parties
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Auth0:</strong> Authentication data, email verification status</li>
          <li><strong>Lemon Squeezy:</strong> Payment status, subscription information (no credit card details)</li>
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          2.4 Jobs For You
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          When you use Jobs For You, we store:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Searches:</strong> Your search words, Locations, filters and sort, and the searches you save</li>
          <li><strong>Job Activity:</strong> The jobs found for you, which of them you viewed, saved, hid or applied to, their match scores, job descriptions you paste, and the CV you tailored for a job</li>
          <li><strong>Run History:</strong> A record of each search and match scoring run, including what it searched or scored and what it cost</li>
          <li><strong>Settings:</strong> Whether the jobs a search finds are scored automatically, your spending limit for that, and how many of your free scores you have used</li>
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          This data is included in your data export and deleted with your account.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          3. How We Use Your Information
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We use your information for the following purposes:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Service Delivery:</strong> Generate CVs, provide AI assistance, store your data</li>
          <li><strong>Account Management:</strong> Create and maintain your account, authenticate access</li>
          <li><strong>AI Processing:</strong> Send your data to AI providers (OpenAI, Google, Anthropic) for content generation</li>
          <li><strong>Payment Processing:</strong> Process subscriptions and purchases via Lemon Squeezy</li>
          <li><strong>Communication:</strong> Send service updates, respond to inquiries</li>
          <li><strong>Improvement:</strong> Analyze usage to improve features and user experience</li>
          <li><strong>Security:</strong> Detect and prevent fraud, abuse, and security incidents</li>
          <li><strong>Legal Compliance:</strong> Comply with legal obligations and enforce our Terms</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          4. How We Share Your Information
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We share your information with the following third parties:
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          4.1 Service Providers
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>
            <strong>Auth0 (Authentication):</strong> Manages user authentication and identity.{' '}
            <Link href="https://auth0.com/privacy" target="_blank" rel="noopener">
              Auth0 Privacy Policy
            </Link>
          </li>
          <li>
            <strong>Lemon Squeezy (Payment Processing):</strong> Processes payments as Merchant of Record.{' '}
            <Link href="https://www.lemonsqueezy.com/privacy" target="_blank" rel="noopener">
              Lemon Squeezy Privacy Policy
            </Link>
          </li>
          <li>
            <strong>OpenAI:</strong> Processes prompts for AI content generation.{' '}
            <Link href="https://openai.com/privacy" target="_blank" rel="noopener">
              OpenAI Privacy Policy
            </Link>
          </li>
          <li>
            <strong>Google (Gemini AI):</strong> Processes prompts for AI content generation.{' '}
            <Link href="https://policies.google.com/privacy" target="_blank" rel="noopener">
              Google Privacy Policy
            </Link>
          </li>
          <li>
            <strong>Anthropic (Claude AI via AWS Bedrock):</strong> Processes prompts for AI content generation.{' '}
            <Link href="https://www.anthropic.com/privacy" target="_blank" rel="noopener">
              Anthropic Privacy Policy
            </Link>
            {' | '}
            <Link href="https://aws.amazon.com/privacy/" target="_blank" rel="noopener">
              AWS Privacy
            </Link>
          </li>
          <li>
            <strong>Microsoft Azure Storage:</strong> Stores generated PDF files and uploaded documents.{' '}
            <Link href="https://privacy.microsoft.com/en-us/privacystatement" target="_blank" rel="noopener">
              Microsoft Privacy Statement
            </Link>
          </li>
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          4.2 Job Sources
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          When you search for jobs, we send the search words, and where the site supports them the Location and the
          remote filter, to these job sites: Himalayas, Jobicy, Workable and Careerjet. TheirStack, Jobven, Reed (United
          Kingdom searches only), SerpApi (which searches Google Jobs) and OpenWeb Ninja (which searches Indeed,
          LinkedIn, Google Jobs, Bing, Monster, Glassdoor and ZipRecruiter) are used only for Jobs For You searches,
          which need an account.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Careerjet is searched only when a search has a Location. With each search it also receives your IP address and
          browser user agent, which Careerjet requires.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          RemoteOK and company job boards on Greenhouse, Lever, Ashby and SmartRecruiters receive no search words: we
          read their job lists and search them on our servers.
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          4.3 Legal Requirements
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We may disclose your information if required by law, court order, or to protect our rights and safety.
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          4.4 Business Transfers
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          In the event of a merger, acquisition, or sale of assets, your information may be transferred to the new entity.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          5. AI Data Processing
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          <strong>Important:</strong> When you use our AI features, your profile data and prompts are sent to third-party 
          AI providers (OpenAI, Google, Anthropic) for processing. These providers:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Process your data to generate CV content and suggestions</li>
          <li>May temporarily store your data for up to 30 days for abuse monitoring</li>
          <li>Do not use your data to train their models (per API terms)</li>
          <li>Are bound by their respective privacy policies</li>
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Jobs For You uses the same providers: your profile and a job&apos;s description to score how well you match the
          job, your profile and current search words to suggest new searches, and job descriptions (including any you
          paste) to read a job&apos;s requirements.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We proxy all AI requests through our backend to protect your API keys and add security controls.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          6. Data Retention
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We retain your information for as long as your account is active or as needed to provide services:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Account Data:</strong> Retained until you delete your account</li>
          <li><strong>Profile & CVs:</strong> Retained until you delete them or your account</li>
          <li><strong>Chat History:</strong> Retained for 90 days or until account deletion</li>
          <li><strong>Jobs For You Data:</strong> Retained until you delete your account; saved searches until you delete them or your account</li>
          <li><strong>Generated PDFs:</strong> Retained for 30 days after generation</li>
          <li><strong>Usage Logs:</strong> Retained for 12 months for analytics and security</li>
          <li><strong>Payment Records:</strong> Retained by Lemon Squeezy per legal requirements (typically 7 years)</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          7. Your Rights and Choices
        </Typography>
        
        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          7.1 Access and Portability
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          You can access and export your data at any time through your account settings.
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          7.2 Correction
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          You can update your profile information and CV content directly in the application.
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          7.3 Deletion
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          You can delete individual CVs, profile sections, or your entire account through account settings. 
          Account deletion is permanent and cannot be undone.
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          7.4 Opt-Out
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          You can opt out of marketing emails by clicking &quot;unsubscribe&quot; in any email or updating your preferences.
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          7.5 GDPR Rights (EU Users)
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          If you are in the European Union, you have additional rights under GDPR:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Right to access your personal data</li>
          <li>Right to rectification of inaccurate data</li>
          <li>Right to erasure {`("right to be forgotten")`}</li>
          <li>Right to restrict processing</li>
          <li>Right to data portability</li>
          <li>Right to object to processing</li>
          <li>Right to withdraw consent</li>
        </Typography>

        <Typography variant="h5" component="h3" gutterBottom sx={{ mt: 2 }}>
          7.6 CCPA Rights (California Users)
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          If you are a California resident, you have rights under CCPA:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Right to know what personal information is collected</li>
          <li>Right to know if personal information is sold or disclosed</li>
          <li>Right to opt-out of sale of personal information (we do not sell data)</li>
          <li>Right to deletion of personal information</li>
          <li>Right to non-discrimination for exercising your rights</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          8. Data Security
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We implement industry-standard security measures to protect your data:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Encryption in transit (HTTPS/TLS)</li>
          <li>Encryption at rest for sensitive data</li>
          <li>Secure authentication via Auth0 (JWT tokens)</li>
          <li>Regular security audits and updates</li>
          <li>Access controls and monitoring</li>
          <li>Secure cloud infrastructure (Google Cloud Platform)</li>
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          However, no method of transmission over the internet is 100% secure. We cannot guarantee absolute security.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          9. International Data Transfers
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Your data may be transferred to and processed in countries other than your own. We ensure appropriate 
          safeguards are in place:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Standard Contractual Clauses (SCCs) with service providers</li>
          <li>Data Processing Agreements (DPAs) with sub-processors</li>
          <li>Compliance with GDPR for EU data transfers</li>
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          10. Children&apos;s Privacy
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Our Service is not intended for children under 16 (or 13 with parental consent where permitted). 
          We do not knowingly collect personal information from children. If you believe we have collected 
          information from a child, please contact us immediately.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          11. Cookies and Tracking
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We use cookies and similar technologies for:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li><strong>Essential Cookies:</strong> Required for authentication and security (cannot be disabled)</li>
          <li><strong>Functional Cookies:</strong> Remember your preferences</li>
          <li><strong>Analytics Cookies:</strong> Google Analytics to understand how you use the Service (optional, requires consent)</li>
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          When you first visit Curri, you&apos;ll see a cookie consent banner where you can accept or reject analytics cookies. 
          You can change your cookie preferences at any time in your account settings.
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Essential cookies are necessary for the site to function and cannot be disabled. Disabling analytics cookies 
          will prevent us from tracking your usage, but will not affect your ability to use Curri.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          12. Changes to This Privacy Policy
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          We may update this Privacy Policy from time to time. We will notify you of material changes by:
        </Typography>
        <Typography component="ul" sx={{ pl: 4 }}>
          <li>Updating the &quot;Last Updated&quot; date</li>
          <li>Sending an email notification (for significant changes)</li>
          <li>Displaying a notice in the application</li>
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          Continued use of the Service after changes constitutes acceptance of the updated policy.
        </Typography>
      </section>

      <section>
        <Typography variant="h3" component="h2" gutterBottom>
          13. Contact Us
        </Typography>
        <Typography variant="body1" sx={{ marginBottom: "16px" }}>
          For questions about this Privacy Policy or to exercise your rights, contact us at:
        </Typography>
        <Typography variant="body1">
          <strong>Email:</strong> contact@curri-ai.com
        </Typography>
        <Typography
          variant="body1"
          sx={{
            mt: 2,
            marginBottom: "16px"
          }}>
          We will respond to your request within 30 days.
        </Typography>
      </section>
    </LegalPage>
  );
}
