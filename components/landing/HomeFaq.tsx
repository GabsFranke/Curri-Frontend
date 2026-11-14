import Box from "@mui/material/Box";
import { FaqList, PublicSection, SectionHead, type FaqItem } from "@/components/public";
import { FAQStructuredData } from "@/components/common/StructuredData";
import { GLM_SAVING_PERCENT, MONTHLY_PLAN } from "@/lib/pricing";

/** The home page's questions, shown word for word and given to `FAQStructuredData`. */
export const HOME_FAQ: FaqItem[] = [
  {
    question: "Do I need a subscription?",
    answer: `No. Credits you buy once never expire. A subscription gives you its credits for each billing period, and the ones you have not used by the end of the period expire. The monthly plan gives $${MONTHLY_PLAN.credits} for $${MONTHLY_PLAN.price}.`,
  },
  {
    question: "What's the difference between Claude and GLM?",
    answer: `The features are the same. At the Standard level GLM costs about ${GLM_SAVING_PERCENT}% less per CV than Claude Sonnet. You can switch between Fast, Standard and Best any time in settings.`,
  },
  {
    question: "Can I edit the CV myself?",
    answer: "Yes. Edit any section directly, change the template, or ask the chat for changes.",
  },
  {
    question: "Who handles sign-in and payments?",
    answer: "Sign-in runs on Auth0 and payments on Lemon Squeezy, so your card details never reach Curri.",
  },
];

/** The FAQ band, with its FAQPage JSON-LD. */
export default function HomeFaq() {
  return (
    <PublicSection alt labelledBy="faq-title">
      <FAQStructuredData faqs={HOME_FAQ} />
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "minmax(0, .8fr) minmax(0, 1.2fr)",
          gap: 6,
          [theme.breakpoints.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
        })}
      >
        <SectionHead eyebrow="FAQ" title="Questions people ask first." titleId="faq-title" />
        <FaqList items={HOME_FAQ} defaultOpen={0} />
      </Box>
    </PublicSection>
  );
}
