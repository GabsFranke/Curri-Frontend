import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { PublicSection, SectionHead } from "@/components/public";
import DiffWidget from "./widgets/DiffWidget";
import FlowWidget from "./widgets/FlowWidget";
import ImportWidget from "./widgets/ImportWidget";

/** How it works: three steps, each with a small working widget. */
export default function StepsSection() {
  const t = useTranslations("marketing");
  const steps: { widget: ReactNode; title: string; text: string }[] = [
    { widget: <ImportWidget />, title: t("landing.steps.items.import.title"), text: t("landing.steps.items.import.text") },
    { widget: <DiffWidget />, title: t("landing.steps.items.tailor.title"), text: t("landing.steps.items.tailor.text") },
    { widget: <FlowWidget />, title: t("landing.steps.items.track.title"), text: t("landing.steps.items.track.text") },
  ];
  return (
    <PublicSection id="steps" labelledBy="steps-title">
      <SectionHead eyebrow={t("landing.steps.eyebrow")} title={t("landing.steps.title")} titleId="steps-title" />
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 3,
          [theme.breakpoints.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)" },
        })}
      >
        {steps.map((step, index) => (
          <Box component="article" key={step.title} sx={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
            {step.widget}
            <Typography
              variant="caption"
              component="span"
              sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, lineHeight: 1, color: "primary.text" })}
            >
              {t("landing.steps.step", { number: index + 1 })}
            </Typography>
            <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, lineHeight: 1.3, letterSpacing: "-0.01em" }}>
              {step.title}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {step.text}
            </Typography>
          </Box>
        ))}
      </Box>
    </PublicSection>
  );
}
