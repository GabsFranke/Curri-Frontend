import type { FaqItem } from "@/components/public";
import { GLM_SAVING_PERCENT } from "@/lib/pricing";

/** What every account gets, whatever it pays. */
export const INCLUDED = [
  "Three AI levels: Fast, Standard and Best",
  "Every CV template",
  "Importing your profile from a PDF",
  "Your own custom templates",
  "Editing your CVs and templates",
  "The free job board",
];

/** The pricing FAQ: shown on the page and, word for word, in its FAQPage JSON-LD. */
export const FAQS: FaqItem[] = [
  {
    question: "Do I need a subscription?",
    answer:
      "No. You can buy credits once and use them whenever you like. A subscription gives you its credits for each billing period.",
  },
  {
    question: "Do one-time credits expire?",
    answer: "No. Credits you buy once never expire, so you can use them next month or next year.",
  },
  {
    question: "What about subscription credits?",
    answer:
      "Each renewal gives you the plan's credits for that period. Subscription credits you have not used by the end of the period expire.",
  },
  {
    question: "Can I cancel my subscription?",
    answer:
      "Yes, any time. You keep the plan and its credits until the end of the period you paid for; when it ends without renewing, its remaining credits end with it. Credits you bought once stay in your account.",
  },
  {
    question: "Are all features included?",
    answer: "Yes. Every account gets every feature and every template. There are no premium tiers.",
  },
  {
    question: "What if I run out of credits?",
    answer: "Buy more with a one-time top-up or start a subscription. Credits are added as soon as the payment goes through.",
  },
  {
    question: "What's the difference between Claude and GLM?",
    answer: `Both make professional CVs with the same features. GLM costs about ${GLM_SAVING_PERCENT}% less per CV, and Claude Sonnet costs more. Pick the one that fits your budget.`,
  },
  {
    question: "Can I switch between AI models?",
    answer:
      "Yes. Pick Fast, Standard or Best in your dashboard settings, and change it any time. The features stay the same; only the price per CV changes. The prices on this page are for Standard, which runs Claude Sonnet or GLM.",
  },
];
