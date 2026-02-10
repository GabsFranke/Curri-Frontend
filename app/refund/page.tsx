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
        Last Updated: February 9, 2026
      </Typography>

      <Divider sx={{ my: 4 }} />

      <Alert severity="info" sx={{ mb: 4 }}>
        All payments are processed by Paddle.com Market Limited, our authorized Merchant of Record. 
        Paddle has final discretion on all refund approvals.
      </Alert>

      <Box sx={{ '& > *': { mb: 3 } }}>
        <section>
          <Typography variant="h5" gutterBottom>
            1. Overview
          </Typography>
          <Typography variant="body1" paragraph>
            This Refund Policy explains our policies regarding refunds for Curri subscriptions and credit purchases. 
            We strive to provide excellent service, but we understand that sometimes things don&apos;t work out as expected.
          </Typography>
          <Typography variant="body1" paragraph>
            <strong>Important:</strong> All payments are processed by{' '}
            <Link href="https://www.paddle.com" target="_blank" rel="noopener">
              Paddle.com Market Limited
            </Link>
            , our Merchant of Record. Paddle handles all refund processing and has final discretion on refund approvals.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            2. Subscription Refunds
          </Typography>
          
          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            2.1 14-Day Money-Back Guarantee
          </Typography>
          <Typography variant="body1" paragraph>
            We offer a 14-day money-back guarantee for new subscriptions. If you&apos;re not satisfied with your subscription, 
            you may request a full refund within 14 days of your initial purchase.
          </Typography>
          <Typography variant="body1" paragraph>
            <strong>Eligibility:</strong>
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Applies to first-time subscriptions only</li>
            <li>Must be requested within 14 days of initial payment</li>
            <li>Account must not have been used for fraudulent or abusive purposes</li>
            <li>Excessive usage may disqualify you from a refund (see Fair Use Policy below)</li>
          </Typography>

          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            2.2 Subscription Renewals
          </Typography>
          <Typography variant="body1" paragraph>
            Subscription renewals are generally non-refundable. However, we may consider refund requests on a case-by-case 
            basis if:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>You forgot to cancel before renewal and haven&apos;t used the service in the new period</li>
            <li>There was a technical error with the renewal</li>
            <li>You experienced significant service disruptions</li>
          </Typography>
          <Typography variant="body1" paragraph>
            Refund requests for renewals must be submitted within 7 days of the renewal charge.
          </Typography>

          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            2.3 Subscription Cancellation
          </Typography>
          <Typography variant="body1" paragraph>
            You may cancel your subscription at any time through your account settings. Cancellation takes effect at 
            the end of your current billing period. You will retain access to paid features until the end of the period.
          </Typography>
          <Typography variant="body1" paragraph>
            <strong>No partial refunds:</strong> We do not provide prorated refunds for unused time in your billing period.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            3. Credit Purchase Refunds
          </Typography>
          <Typography variant="body1" paragraph>
            One-time credit purchases are generally non-refundable once the credits have been added to your account.
          </Typography>
          
          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            3.1 Unused Credits
          </Typography>
          <Typography variant="body1" paragraph>
            If you purchased credits and have not used any of them, you may request a refund within 7 days of purchase.
          </Typography>

          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            3.2 Partially Used Credits
          </Typography>
          <Typography variant="body1" paragraph>
            If you have used some of your purchased credits, refunds will not be provided except in cases of:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Technical errors that incorrectly deducted credits</li>
            <li>Service failures that prevented you from using the credits</li>
            <li>Duplicate charges</li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            4. Fair Use Policy
          </Typography>
          <Typography variant="body1" paragraph>
            To prevent abuse of our refund policy, we reserve the right to deny refunds if:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>You have generated and downloaded multiple CVs (indicating significant use of the service)</li>
            <li>You have used a substantial portion of your monthly credits</li>
            <li>You have a history of repeated subscription and refund requests</li>
            <li>Your account shows signs of fraudulent or abusive behavior</li>
            <li>You are attempting to use the service for free by repeatedly subscribing and requesting refunds</li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            5. Non-Refundable Items
          </Typography>
          <Typography variant="body1" paragraph>
            The following are non-refundable:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Used credits (AI interactions, PDF generations)</li>
            <li>Downloaded PDF files</li>
            <li>Subscription time already elapsed</li>
            <li>Promotional credits or bonuses</li>
            <li>Accounts terminated for Terms of Service violations</li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            6. How to Request a Refund
          </Typography>
          <Typography variant="body1" paragraph>
            To request a refund:
          </Typography>
          <Typography component="ol" sx={{ pl: 4 }}>
            <li>
              <strong>Contact Support:</strong> Email us at{' '}
              <Link href="mailto:contact@curri.app">contact@curri.app</Link> with:
              <Typography component="ul" sx={{ pl: 4, mt: 1 }}>
                <li>Your account email</li>
                <li>Transaction ID or date of purchase</li>
                <li>Reason for refund request</li>
              </Typography>
            </li>
            <li>
              <strong>Review:</strong> We will review your request within 2-3 business days
            </li>
            <li>
              <strong>Paddle Processing:</strong> If approved, Paddle will process the refund
            </li>
            <li>
              <strong>Refund Timeline:</strong> Refunds typically appear within 5-10 business days, depending on your payment method
            </li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            7. Refund Processing
          </Typography>
          <Typography variant="body1" paragraph>
            <strong>Processing Time:</strong> Approved refunds are processed by Paddle within 2-3 business days. 
            The time it takes for the refund to appear in your account depends on your payment provider:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Credit/Debit Cards: 5-10 business days</li>
            <li>PayPal: 3-5 business days</li>
            <li>Other payment methods: Varies by provider</li>
          </Typography>
          <Typography variant="body1" paragraph>
            <strong>Refund Method:</strong> Refunds are issued to the original payment method used for the purchase.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            8. Service Disruptions
          </Typography>
          <Typography variant="body1" paragraph>
            If you experience significant service disruptions that prevent you from using Curri:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Contact us immediately at <Link href="mailto:contact@curri.app">contact@curri.app</Link></li>
            <li>We may extend your subscription or provide additional credits</li>
            <li>In cases of extended outages, we may offer prorated refunds</li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            9. Chargebacks
          </Typography>
          <Typography variant="body1" paragraph>
            <strong>Please contact us before initiating a chargeback.</strong> Chargebacks can result in:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Immediate account suspension</li>
            <li>Additional fees from payment processors</li>
            <li>Permanent ban from the service</li>
          </Typography>
          <Typography variant="body1" paragraph>
            We are committed to resolving payment disputes fairly. Most issues can be resolved quickly by contacting 
            our support team.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            10. Exceptions and Special Cases
          </Typography>
          <Typography variant="body1" paragraph>
            We may make exceptions to this policy in cases of:
          </Typography>
          <Typography component="ul" sx={{ pl: 4 }}>
            <li>Technical errors on our part</li>
            <li>Duplicate charges</li>
            <li>Unauthorized charges</li>
            <li>Legal requirements</li>
            <li>Extraordinary circumstances at our discretion</li>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            11. Changes to This Policy
          </Typography>
          <Typography variant="body1" paragraph>
            We may update this Refund Policy from time to time. Changes will be posted on this page with an updated 
            &quot;Last Updated&quot; date. Material changes will be communicated via email.
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            12. Contact Information
          </Typography>
          <Typography variant="body1" paragraph>
            For refund requests or questions about this policy:
          </Typography>
          <Typography variant="body1">
            <strong>Email:</strong> <Link href="mailto:contact@curri.app">contact@curri.app</Link>
            <br />
            <strong>Subject Line:</strong> &quot;Refund Request - [Your Account Email]&quot;
          </Typography>
          <Typography variant="body1" paragraph sx={{ mt: 2 }}>
            For payment-related inquiries, you may also contact Paddle directly:
            <br />
            <Link href="https://www.paddle.com/support" target="_blank" rel="noopener">
              Paddle Support
            </Link>
          </Typography>
        </section>

        <section>
          <Typography variant="h5" gutterBottom>
            13. Governing Law
          </Typography>
          <Typography variant="body1" paragraph>
            This Refund Policy is governed by the same laws as our{' '}
            <Link href="/terms">Terms of Service</Link>. Consumer protection laws in your jurisdiction may provide 
            additional rights.
          </Typography>
        </section>
      </Box>
    </Container>
  );
}
