import { Container, Typography, Box, Link, Divider, Alert } from '@mui/material';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Refund Policy',
  description: 'Refund and cancellation policy for Curri subscriptions and purchases',
  alternates: { canonical: '/refund' },
};

export default function RefundPolicyPage() {
  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Typography variant="h3" component="h1" gutterBottom>
        Refund Policy
      </Typography>
      
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Last Updated: February 27, 2026
      </Typography>

      <Divider sx={{ my: 4 }} />

      <Alert severity="info" sx={{ mb: 4 }}>
        All payments are processed by Lemon Squeezy, our authorized Merchant of Record. 
        Refunds are provided at Lemon Squeezy&apos;s sole discretion on a case-by-case basis.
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
            , our Merchant of Record. Lemon Squeezy handles all payment processing and has final discretion on refund approvals 
            in accordance with their{' '}
            <Link href="https://www.lemonsqueezy.com/buyer-terms" target="_blank" rel="noopener">
              Buyer Terms and Conditions
            </Link>.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            2. Credit-Based System
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Curri operates on a prepaid credit system. When you purchase credits or subscribe to a plan, 
            you receive credits that can be used for AI interactions and PDF generation.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Refund Eligibility:</strong> Refunds are calculated based on your unused credits at the time of the request. 
            Credits that have been consumed through AI chats, CV generation, or PDF downloads cannot be refunded.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Example:</strong> If you purchase $10.00 in credits and use $6.00 worth of services, 
            the maximum refundable amount would be $4.00 (your remaining unused credits).
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            3. Refund Policy
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Refunds are provided at the sole discretion of Lemon Squeezy on a case-by-case basis. 
            Lemon Squeezy may refuse refund requests if there is evidence of fraud, refund abuse, 
            or other manipulative behavior.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Pre-Orders:</strong> If you pre-order a product, you can request a refund for any reason 
            until the content is delivered, after which this standard refund policy applies.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Digital Content:</strong> Once you begin using credits for AI-generated content or download PDF files, 
            those credits are considered consumed and cannot be refunded.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            4. Refund Processing
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            If your refund request is approved, we will process the refund for your unused credits only. 
            The refund will be issued without undue delay, and not later than 14 days after approval.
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
            5. Subscriptions
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Cancellation:</strong> You may cancel your subscription at any time through your account settings. 
            Your cancellation will take effect at the end of your current billing period, and you will retain access 
            to your subscription benefits until that date.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Subscription Credits:</strong> Subscription credits are provided monthly and expire at the end of each billing period. 
            There are no refunds for unused subscription credits from previous billing periods.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Automatic Renewals:</strong> Subscriptions automatically renew until cancelled. 
            There are no refunds on unused subscription periods once a renewal payment has been processed.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            6. How to Request a Refund
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            To request a refund, email us at{' '}
            <Link href="mailto:contact@curri-ai.com">contact@curri-ai.com</Link> with:
          </Typography>
          <Typography component="ul" sx={{ pl: 4, mb: 2 }}>
            <li>Your account email address</li>
            <li>Transaction ID or date of purchase</li>
            <li>Brief reason for your request</li>
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            We will review your request and respond within 2-3 business days. If approved, Lemon Squeezy will process 
            the refund for your unused credits according to the timeline above.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            7. Chargebacks
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            <strong>Please contact us before initiating a chargeback.</strong> If you dispute a legitimate charge 
            by raising a chargeback without contacting us first, Lemon Squeezy reserves the right to prohibit you 
            from making future purchases or charge a liquidated damage of $100 USD.
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            We are committed to resolving any payment issues fairly and promptly. Contact us first at{' '}
            <Link href="mailto:contact@curri-ai.com">contact@curri-ai.com</Link> and we will work with you to find a solution.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            8. Contact Information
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
            9. Changes to This Policy
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            We may update this Refund Policy from time to time. Changes will be posted on this page with an 
            updated date. Material changes will be communicated via email.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            10. Governing Law
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            This Refund Policy is governed by Lemon Squeezy&apos;s{' '}
            <Link href="https://www.lemonsqueezy.com/buyer-terms" target="_blank" rel="noopener">
              Buyer Terms and Conditions
            </Link>
            . Consumer protection laws in your jurisdiction may provide additional rights.
          </Typography>
        </section>
      </Box>
    </Container>
  );
}
