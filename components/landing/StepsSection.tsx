import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { PublicSection, SectionHead } from "@/components/public";
import DiffWidget from "./widgets/DiffWidget";
import FlowWidget from "./widgets/FlowWidget";
import ImportWidget from "./widgets/ImportWidget";

const STEPS: { widget: ReactNode; title: string; text: string }[] = [
  {
    widget: <ImportWidget />,
    title: "Import your CV",
    text: "Upload a PDF and Curri fills your profile with your roles, schools, skills and links.",
  },
  {
    widget: <DiffWidget />,
    title: "Tailor it to the posting",
    text: "Curri rewrites the wording and the order for each job, using the facts in your profile.",
  },
  {
    widget: <FlowWidget />,
    title: "Track what you sent",
    text: "Every application in one place, and a chart of where they went: no reply yet, interviews or offers.",
  },
];

/** How it works: three steps, each with a small working widget. */
export default function StepsSection() {
  return (
    <PublicSection id="steps" labelledBy="steps-title">
      <SectionHead eyebrow="How it works" title="From your old CV to a sent application." titleId="steps-title" />
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 3,
          [theme.breakpoints.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)" },
        })}
      >
        {STEPS.map((step, index) => (
          <Box component="article" key={step.title} sx={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
            {step.widget}
            <Typography
              variant="caption"
              component="span"
              sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, lineHeight: 1, color: "primary.text" })}
            >
              Step {index + 1}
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
