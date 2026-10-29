import type { FaqItem } from "@/components/public";

/** What every account gets, whatever it pays. */
export const INCLUDED = [
  "Both AI models: Claude Sonnet and GLM",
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
      "No. You can buy credits once and use them whenever you like. A subscription adds bonus credits and refills them every month.",
  },
  {
    question: "Do one-time credits expire?",
    answer: "No. Credits you buy once never expire, so you can use them next month or next year.",
  },
  {
    question: "What about subscription credits?",
    answer:
      "They renew every month. Unused subscription credits don't roll over, and each month starts with a fresh amount.",
  },
  {
    question: "Can I cancel my subscription?",
    answer: "Yes, any time. Your plan stays active until the end of the month you've paid for.",
  },
  {
    question: "Are all features included?",
    answer: "Yes. Every account gets every feature and every template. There are no premium tiers.",
  },
  {
    question: "What if I run out of credits?",
    answer: "Buy more with a one-time top-up or start a monthly plan. Credits are added as soon as the payment goes through.",
  },
  {
    question: "What's the difference between Claude and GLM?",
    answer:
      "Both make professional CVs with the same features. GLM costs about 70% less per CV, and Claude Sonnet costs more. Pick the one that fits your budget.",
  },
  {
    question: "Can I switch between AI models?",
    answer: "Yes. Change your model any time in your dashboard settings. The features stay the same; only the price per CV changes.",
  },
];
