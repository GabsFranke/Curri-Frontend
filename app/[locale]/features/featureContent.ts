import type { useTranslations } from "next-intl";
import type {
  FeatureContent,
  FeatureDetails,
  FeaturePageLink,
  FeatureSeo,
  TourBand,
  TourBandId,
  TourContent,
} from "@/components/features/types";
import { AVAILABLE_FONTS } from "@/config/fonts";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney, formatWholeMoney } from "@/lib/pricing";

/*
 * The words of the features overview (the tour) and the feature pages. Plain facts
 * about what Curri does: no user counts, success rates, ratings or borrowed
 * statistics (a test checks for the usual ones). The text lives in messages/en/pages.json
 * (`features`); this module adds what is not text (paths, links, keywords) and the numbers
 * the text names.
 */

/** The `pages` translator: `useTranslations("pages")` in a component, `getTranslations("pages")` on the server. */
export type PagesTranslator = ReturnType<typeof useTranslations<"pages">>;

const glm = MODEL_PRICES.glm;
const claude = MODEL_PRICES.claude;

/** The backend's FREE_SCORES (jobs-dashboard.constants.ts): the scores every account gets before scores are paid. */
const FREE_SCORES = 25;

/**
 * The numbers and model names the messages name, the amounts in the format of `locale`. A message
 * inside an array has no argument types (an array's items are plain strings to TypeScript), so the
 * values are passed as `never`.
 */
const messageValues = (locale: string) =>
  ({
    glmCv: formatMoney(glm.cv, locale),
    glmImport: formatMoney(glm.profileImport, locale),
    glmLabel: glm.label,
    claudeCv: formatMoney(claude.cv, locale),
    claudeImport: formatMoney(claude.profileImport, locale),
    claudeLabel: claude.label,
    signupCredit: formatWholeMoney(SIGNUP_CREDIT, locale),
    fontCount: AVAILABLE_FONTS.length,
    freeScores: FREE_SCORES,
  }) as never;

/** Every feature page's link, in the tour's order: the "Other features" row of each page lists the rest. */
const PAGE_HREFS = [
  "/features/resume-builder",
  "/features/ats-optimization",
  "/templates",
  "/features/job-search",
  "/features/application-tracker",
  "/features/career-coaching",
];

/** Every feature page, in the tour's order: the "Other features" row of each page lists the rest. */
export function featurePageLinks(t: PagesTranslator): FeaturePageLink[] {
  const texts = t.raw("features.pageLinks") as Omit<FeaturePageLink, "href">[];
  return PAGE_HREFS.map((href, index) => ({ ...texts[index], href }));
}

/** The tour's bands, in order: where each band's links go (the first is the band's main link). */
const TOUR_BANDS: { id: TourBandId; hrefs: string[] }[] = [
  { id: "profile", hrefs: ["/features/resume-builder"] },
  { id: "tailoring", hrefs: ["/features/ats-optimization"] },
  { id: "templates", hrefs: ["/templates"] },
  { id: "jobs", hrefs: ["/features/job-search", "/jobs"] },
  { id: "applications", hrefs: ["/features/application-tracker"] },
  { id: "coaching", hrefs: ["/features/career-coaching"] },
];

type SeoText = Omit<FeatureSeo, "path">;
type TourText = Omit<TourContent, "seo" | "blogKeywords" | "bands"> & {
  seo: SeoText;
  bands: (Omit<TourBand, "id" | "links"> & { links: { label: string }[] })[];
};
type FeatureText = Omit<FeatureContent, "seo" | "secondary" | "blogKeywords" | "details"> & {
  seo: SeoText;
  details?: FeatureDetails;
  secondaryLabel?: string;
};

/** `items` with the text of the one at `index` replaced. */
const withAnswer = <T extends { answer: string }>(items: T[], index: number, answer: string): T[] =>
  items.map((item, position) => (position === index ? { ...item, answer } : item));

/** Every page's content, in the language of `t` (`locale` is its locale, for the amounts). */
export function buildFeatureContent(t: PagesTranslator, locale: string) {
  const values = messageValues(locale);
  const allFeatures = { label: t("features.allFeatures"), href: "/features" };

  const tourText = t.raw("features.tour") as TourText;
  const tourContent: TourContent = {
    ...tourText,
    seo: { path: "/features", ...tourText.seo },
    blogKeywords: ["tailor", "ats", "template", "versions"],
    faqs: withAnswer(tourText.faqs, 0, t("features.tour.faqs.0.answer", values)),
    bands: tourText.bands.map((band, index) => ({
      ...band,
      id: TOUR_BANDS[index].id,
      facts: index === 2 ? [t("features.tour.bands.2.facts.0", values), ...band.facts.slice(1)] : band.facts,
      links: band.links.map((link, position) => ({ ...link, href: TOUR_BANDS[index].hrefs[position] })),
    })),
  };

  /** A feature page: its text, with its path, where its second link goes and the words that pick its related posts. */
  const page = (
    text: FeatureText,
    path: string,
    blogKeywords: string[],
    edits: Partial<Pick<FeatureContent, "faqs" | "details" | "seo">> = {}
  ): FeatureContent => {
    const { secondaryLabel, ...rest } = text;
    return {
      ...rest,
      seo: { path, ...text.seo },
      secondary: secondaryLabel ? { label: secondaryLabel, href: "/jobs" } : allFeatures,
      blogKeywords,
      ...edits,
    };
  };

  const resumeBuilderText = t.raw("features.resumeBuilder") as FeatureText;
  const resumeBuilderContent = page(
    resumeBuilderText,
    "/features/resume-builder",
    ["summary", "bullet", "versions", "results"],
    { faqs: withAnswer(resumeBuilderText.faqs, 1, t("features.resumeBuilder.faqs.1.answer", values)) }
  );

  const atsOptimizationText = t.raw("features.atsOptimization") as FeatureText;
  const atsOptimizationContent = page(
    atsOptimizationText,
    "/features/ats-optimization",
    ["ats", "applicant tracking", "tailor", "must-have", "job description"],
    { faqs: withAnswer(atsOptimizationText.faqs, 4, t("features.atsOptimization.faqs.4.answer", values)) }
  );

  const templatesText = t.raw("features.templates") as FeatureText;
  const templatesContent = page(templatesText, "/templates", ["template", "format", "layout"], {
    seo: {
      path: "/templates",
      ...templatesText.seo,
      featureList: templatesText.seo.featureList.map((feature, index) =>
        index === 1 ? t("features.templates.seo.featureList.1", values) : feature
      ),
    },
  });

  const careerCoachingContent = page(
    t.raw("features.careerCoaching") as FeatureText,
    "/features/career-coaching",
    ["interview", "career", "requirement", "follow"]
  );

  const jobSearchText = t.raw("features.jobSearch") as FeatureText;
  const jobSearchContent = page(jobSearchText, "/features/job-search", ["job", "apply", "posting", "requirement"], {
    details: jobSearchText.details && {
      ...jobSearchText.details,
      sections: jobSearchText.details.sections.map((section, index) =>
        index === 1
          ? { ...section, paragraphs: [section.paragraphs[0], t("features.jobSearch.details.sections.1.paragraphs.1", values)] }
          : section
      ),
    },
    faqs: withAnswer(jobSearchText.faqs, 3, t("features.jobSearch.faqs.3.answer", values)),
  });

  const applicationTrackerContent = page(
    t.raw("features.applicationTracker") as FeatureText,
    "/features/application-tracker",
    ["follow", "interview", "offer", "application"]
  );

  /** Every page's content, for the content checks. */
  const allFeatureContent = {
    resumeBuilder: resumeBuilderContent,
    atsOptimization: atsOptimizationContent,
    templates: templatesContent,
    jobSearch: jobSearchContent,
    applicationTracker: applicationTrackerContent,
    careerCoaching: careerCoachingContent,
  };

  return {
    tourContent,
    resumeBuilderContent,
    atsOptimizationContent,
    templatesContent,
    careerCoachingContent,
    jobSearchContent,
    applicationTrackerContent,
    allFeatureContent,
  };
}
