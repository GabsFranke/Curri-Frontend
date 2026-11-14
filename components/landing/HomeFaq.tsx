import Box from "@mui/material/Box";
import { useTranslations } from "next-intl";
import { FaqList, PublicSection, SectionHead, type FaqItem } from "@/components/public";
import { FAQStructuredData } from "@/components/common/StructuredData";
import { GLM_SAVING_PERCENT, MONTHLY_PLAN } from "@/lib/pricing";
import type { MarketingT } from "./marketingT";

/** The home page's questions, shown word for word and given to `FAQStructuredData`. */
export const homeFaqs = (t: MarketingT): FaqItem[] => [
  {
    question: t("landing.faq.items.subscription.question"),
    answer: t("landing.faq.items.subscription.answer", { credits: MONTHLY_PLAN.credits, price: MONTHLY_PLAN.price }),
  },
  {
    question: t("landing.faq.items.models.question"),
    answer: t("landing.faq.items.models.answer", { percent: GLM_SAVING_PERCENT }),
  },
  {
    question: t("landing.faq.items.edit.question"),
    answer: t("landing.faq.items.edit.answer"),
  },
  {
    question: t("landing.faq.items.providers.question"),
    answer: t("landing.faq.items.providers.answer"),
  },
];

/** The FAQ band, with its FAQPage JSON-LD. */
export default function HomeFaq() {
  const t = useTranslations("marketing");
  const faqs = homeFaqs(t);
  return (
    <PublicSection alt labelledBy="faq-title">
      <FAQStructuredData faqs={faqs} />
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "minmax(0, .8fr) minmax(0, 1.2fr)",
          gap: 6,
          [theme.breakpoints.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
        })}
      >
        <SectionHead eyebrow={t("landing.faq.eyebrow")} title={t("landing.faq.title")} titleId="faq-title" />
        <FaqList items={faqs} defaultOpen={0} />
      </Box>
    </PublicSection>
  );
}
