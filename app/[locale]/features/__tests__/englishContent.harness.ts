/** The feature pages' content in English, as the pages build it from messages/en: the fixture the tests read. */
import { createTranslator } from "next-intl";
import messages from "@/messages/en";
import { buildFeatureContent, featurePageLinks } from "../featureContent";

const t = createTranslator({ locale: "en", messages, namespace: "pages" });

export const {
  tourContent,
  resumeBuilderContent,
  atsOptimizationContent,
  templatesContent,
  careerCoachingContent,
  jobSearchContent,
  applicationTrackerContent,
  allFeatureContent,
} = buildFeatureContent(t, "en");

export const featurePages = featurePageLinks(t);
