import { Container, Typography, Box, Link, Divider, Alert } from '@mui/material';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Refund Policy | Curri',
  description: 'Refund and cancellation policy for Curri subscriptions and purchases',
};

export default function RefundPolicyPage() {
  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Typography variant="h3" component="h1" gutterBottom>
        Refund Policy
      </Typography>
      
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Last Updated: February 11, 2026
      </Typography>

      <Divider sx={{ my: 4 }} />

      <Alert severity="info" sx={{ mb: 4 }}>
        All payments are processed by Lemon Squeezy, 
        our authorized Merchant of Record. Lemon Squeezy has final discretion on all refund approvals.
      </Alert>

      <Box sx={{ '& > *': { mb: 3 } }}>
        <section>
          <Typography variant="h5" gutterBottom>
            1. Overview
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            All payments are processed by{' '}
            <Link href="https://www.lemonsqueezy.com" target="_blank" rel="noopener">
              Lemon Squeezy
            </Link>
            , our Merchant of Record. Lemon Squeezy handles all refund processing and has final discretion on refund approvals 
            in accordance with their{' '}
            <Link href="https://www.lemonsqueezy.com/terms" target="_blank" rel="noopener">
              Terms and Conditions
            </Link>.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            2. 14-Day Cancellation Right
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            You have the right to cancel your purchase within 14 days from the day after completing your transaction, 
            without giving any reason.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Important Exception:</strong> Your right to cancel does not apply to digital content (such as AI-generated 
            CV content or downloaded PDF files) that you have started to download, stream, or otherwise acquire.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            To exercise your cancellation right, you must inform us of your decision before the 14-day period expires. 
            Contact us at{' '}
            <Link href="mailto:contact@curri-ai.com">contact@curri-ai.com</Link> with your order details.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            3. Refund Processing
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            If your cancellation is approved, we will reimburse all payments received from you without undue delay, 
            and not later than 14 days after we receive your cancellation notice.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Refunds are issued to the original payment method. The time for the refund to appear in your account 
            depends on your payment provider:
          </Typography>
          <Typography component="ul" sx={{ pl: 4, mb: 2 }}>
            <li>Credit/Debit Cards: 5-10 business days</li>
            <li>PayPal: 3-5 business days</li>
            <li>Other payment methods: Varies by provider</li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            4. Subscriptions
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Cancellation:</strong> You may cancel your subscription at any time by contacting us at{' '}
            <Link href="mailto:contact@curri-ai.com">contact@curri-ai.com</Link> at least 48 hours before your next billing date. 
            Your cancellation will take effect at the end of your current billing period.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Subscription Renewals:</strong> There are no refunds on unused subscription periods. Your 14-day 
            cancellation right applies to the initial subscription purchase only, not to automatic renewals.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            5. How to Request a Cancellation or Refund
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            To cancel your purchase or request a refund, email us at{' '}
            <Link href="mailto:contact@curri-ai.com">contact@curri-ai.com</Link> with:
          </Typography>
          <Typography component="ul" sx={{ pl: 4, mb: 2 }}>
            <li>Your account email address</li>
            <li>Transaction ID or date of purchase</li>
            <li>Brief reason for your request</li>
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            We will review your request and respond within 2-3 business days. If approved, Lemon Squeezy will process 
            the refund according to the timeline above.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            6. Discretionary Refunds
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Beyond the 14-day cancellation period, refunds are provided at Lemon Squeezy&apos;s sole discretion on a 
            case-by-case basis. Lemon Squeezy may refuse refund requests if there is evidence of fraud, refund abuse, 
            or other manipulative behavior.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            This does not affect your rights as a consumer in relation to products which are not as described, 
            faulty, or not fit for purpose.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            7. Contact Information
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>For refund requests:</strong>
            <br />
            Email: <Link href="mailto:contact@curri-ai.com">contact@curri-ai.com</Link>
            <br />
            Subject: &quot;Refund Request - [Your Account Email]&quot;
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>For payment inquiries:</strong>
            <br />
            <Link href="https://www.lemonsqueezy.com/help" target="_blank" rel="noopener">
              Lemon Squeezy Support
            </Link>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            8. Changes to This Policy
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            We may update this Refund Policy from time to time. Changes will be posted on this page with an 
            updated date. Material changes will be communicated via email.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            9. Governing Law
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            This Refund Policy is governed by Lemon Squeezy&apos;s{' '}
            <Link href="https://www.lemonsqueezy.com/terms" target="_blank" rel="noopener">
              Terms and Conditions
            </Link>
            . Consumer protection laws in your jurisdiction may provide additional rights.
          </Typography>
        </section>
      </Box>
    </Container>
  );
}
