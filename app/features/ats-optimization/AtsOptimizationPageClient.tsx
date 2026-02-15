"use client";

import React from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useTheme } from "@mui/material/styles";
import { stylePatterns, responsive } from "@/styles/themeUtils";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";

// Icons
import AnalyticsIcon from "@mui/icons-material/Analytics";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";

interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  capabilities: string[];
}

const features: Feature[] = [
  {
    icon: AnalyticsIcon,
    title: "Beat ATS with Intelligent Job Analysis",
    description:
      "Our ATS resume optimization analyzes job descriptions to understand exactly what employers are looking for. It identifies critical keywords, distinguishes required from preferred qualifications, and creates a tailoring strategy.",
    capabilities: [
      "Extracts technical skills, technologies, and key qualifications",
      "Identifies ATS keywords that systems scan for",
      "Distinguishes must-have vs nice-to-have requirements",
      "Recognizes industry-specific terminology and buzzwords",
      "Categorizes requirements by importance and impact",
      "Determines expected experience level (entry, mid, senior, lead)",
    ],
  },
  {
    icon: AutoFixHighIcon,
    title: "ATS-Friendly Resume Optimization",
    description:
      "Keywords are integrated naturally into your ATS-friendly resume content, maintaining readability for human recruiters while optimizing for ATS scoring. No keyword stuffing or awkward phrasing.",
    capabilities: [
      "Incorporates keywords in appropriate context",
      "Uses STAR method (Situation, Task, Action, Result) for achievements",
      "Quantifies accomplishments with specific metrics",
      "Adapts tone and terminology to match industry standards",
      "Balances technical details with business impact",
      "Maintains authentic voice while optimizing for ATS",
    ],
  },
  {
    icon: CheckCircleIcon,
    title: "ATS-Compatible Formatting",
    description:
      "All templates are designed to be parsed correctly by applicant tracking systems. Clean structure, proper section headers, and compatible formatting ensure your resume gets through.",
    capabilities: [
      "Clean, parseable HTML structure",
      "Standard section headers recognized by ATS",
      "Proper date and title formatting",
      "Compatible with major ATS platforms",
      "Avoids elements that confuse parsers (complex tables, headers/footers)",
      "Optimized for both ATS scanning and human readability",
    ],
  },
];

const faqs = [
  {
    question: "What is an ATS and why does it matter?",
    answer:
      "An Applicant Tracking System (ATS) is software used by employers to filter and rank resumes before they reach human recruiters. 75% of all employers use ATS, including 98% of Fortune 500 companies and 89% of large organizations. Studies show 75% of resumes are rejected by ATS before human review, even when candidates are qualified.",
  },
  {
    question: "How does Curri optimize my resume for ATS?",
    answer:
      "We analyze the job description to identify critical keywords and requirements. Then we tailor content from your profile to naturally include these keywords while highlighting relevant experience. Our templates use ATS-friendly formatting that parsers can read correctly.",
  },
  {
    question: "Will my resume still look good to human recruiters?",
    answer:
      "Absolutely. We balance ATS optimization with human readability. Keywords are integrated naturally, content is compelling and achievement-focused, and the design is professional. Your resume will pass ATS screening AND impress human recruiters.",
  },
  {
    question: "Do I need to paste the job description every time?",
    answer:
      "Yes, for best results. Each job has different requirements and keywords. By analyzing the specific job description, we can tailor your resume to maximize your chances for that particular role. It only takes a few seconds to paste the description.",
  },
  {
    question: "Can I see what keywords were added?",
    answer:
      "Yes. During the CV generation process, our AI explains what keywords were identified and how they were integrated into your content. You can review and adjust any changes before downloading the final PDF.",
  },
  {
    question: "Will my resume work with different ATS platforms?",
    answer:
      "Our templates are designed with ATS compatibility in mind. We use clean HTML structure, standard section headers, proper formatting, and avoid elements that commonly cause parsing issues (like complex tables or text in headers/footers). While we can't test against every ATS platform, we follow industry best practices that work with modern applicant tracking systems.",
  },
  {
    question: "What if I don't have a job description?",
    answer:
      "You can still create a general-purpose resume without job-specific optimization. However, for best results, we recommend tailoring your resume to each application. Even a brief job posting provides valuable keywords for optimization.",
  },
  {
    question: "How do you avoid keyword stuffing?",
    answer:
      "Our AI integrates keywords naturally within the context of your actual achievements and responsibilities. We use the STAR method to frame accomplishments, ensuring keywords appear in meaningful sentences that demonstrate your value, not just as a list.",
  },
  {
    question: "Can ATS optimization hurt my chances?",
    answer:
      "No. Proper ATS optimization improves both machine parsing and human readability. We don't sacrifice quality for keywords. The goal is to ensure your resume gets through the ATS filter so recruiters can see your qualifications.",
  },
  {
    question: "How often should I update my ATS optimization?",
    answer:
      "You should create a new optimized version for each job application. Different roles emphasize different skills and keywords. Our system makes it quick and easy to generate tailored versions from your master profile.",
  },
];

export default function AtsOptimizationPageClient() {
  const theme = useTheme();
  const { enabled: waitlistEnabled } = useWaitlistEnabled();

  return (
    <Box sx={{ bgcolor: "background.default" }}>
      {/* Hero Section */}
      <Box
        sx={{
          bgcolor: "background.paper",
          pt: responsive.paddingLarge,
          pb: responsive.padding,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Container maxWidth="md">
          <Typography
            component="h1"
            variant="h2"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", fontSize: { xs: "2.5rem", md: "3.5rem" } }}
          >
            Beat Applicant Tracking Systems
          </Typography>
          <Typography
            variant="h5"
            align="center"
            color="text.secondary"
            sx={{ mb: 4, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
          >
            Get past ATS screening and reach human recruiters. Our AI analyzes job descriptions and optimizes your resume with the right keywords and formatting.
          </Typography>
          {waitlistEnabled ? (
            <>
              <Typography
                variant="body1"
                align="center"
                color="text.secondary"
                sx={{ mb: 3, fontStyle: "italic" }}
              >
                Curri is currently invite-only.{" "}
                <Link
                  href="/#waitlist-section"
                  style={{
                    color: "inherit",
                    textDecoration: "underline",
                    fontWeight: 600,
                  }}
                >
                  Join our waitlist
                </Link>{" "}
                to get early access{" "}
                <Box component="span" sx={{ color: "primary.main", fontWeight: 700 }}>
                  + $5 in free credits
                </Box>
                !
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "center", gap: 2, flexWrap: "wrap" }}>
                <Link href="/#waitlist-section" passHref>
                  <Button variant="contained" color="primary" size="large">
                    Join Waitlist
                  </Button>
                </Link>
                <Link href="/features" passHref>
                  <Button variant="outlined" color="primary" size="large">
                    All Features
                  </Button>
                </Link>
              </Box>
            </>
          ) : (
            <Box sx={{ display: "flex", justifyContent: "center", gap: 2, flexWrap: "wrap" }}>
              <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard" passHref>
                <Button variant="contained" color="primary" size="large">
                  Optimize My Resume
                </Button>
              </Link>
              <Link href="/features" passHref>
                <Button variant="outlined" color="primary" size="large">
                  All Features
                </Button>
              </Link>
            </Box>
          )}
        </Container>
      </Box>

      {/* Stats Section */}
      <Container maxWidth="lg" sx={{ py: responsive.padding }}>
        <Paper
          sx={{
            p: 4,
            bgcolor: "background.paper",
            border: `1px solid ${theme.palette.primary.main}`,
            borderRadius: 2,
          }}
        >
          <Grid container spacing={4} alignItems="center">
            <Grid size={{ xs: 12, md: 8 }}>
              <Typography variant="h5" sx={{ fontWeight: "bold", mb: 1 }}>
                75% of employers use ATS to filter resumes
              </Typography>
              <Typography variant="body1" color="text.secondary">
                From Fortune 500 companies (98%) to mid-sized businesses, most employers use applicant tracking systems. Studies show 75% of resumes are rejected by ATS before human review, even when candidates are qualified.
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }} sx={{ textAlign: { xs: "left", md: "right" } }}>
              <Typography variant="h2" sx={{ fontWeight: "bold", color: "primary.main" }}>
                75%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                of all employers
              </Typography>
            </Grid>
          </Grid>
        </Paper>
      </Container>

      {/* Comparison Table */}
      <Container maxWidth="lg" sx={{ py: responsive.paddingLarge }}>
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 4, fontSize: { xs: "2rem", md: "2.75rem" } }}
        >
          ATS-Optimized vs Standard Resumes
        </Typography>
        <Paper sx={{ overflow: "hidden" }}>
          <Box sx={{ overflowX: "auto" }}>
            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse" }}>
              <Box component="thead">
                <Box component="tr" sx={{ bgcolor: "background.paper" }}>
                  <Box component="th" sx={{ p: 2, textAlign: "left", borderBottom: `2px solid ${theme.palette.divider}` }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Aspect</Typography>
                  </Box>
                  <Box component="th" sx={{ p: 2, textAlign: "center", borderBottom: `2px solid ${theme.palette.divider}` }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: "primary.main" }}>ATS-Optimized</Typography>
                  </Box>
                  <Box component="th" sx={{ p: 2, textAlign: "center", borderBottom: `2px solid ${theme.palette.divider}` }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Standard Resume</Typography>
                  </Box>
                </Box>
              </Box>
              <Box component="tbody">
                <Box component="tr">
                  <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Keyword optimization</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Tailored to job description</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2" sx={{ color: "text.disabled" }}>Generic content</Typography>
                  </Box>
                </Box>
                <Box component="tr">
                  <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Formatting</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Clean, parseable structure</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2" sx={{ color: "text.disabled" }}>May confuse parsers</Typography>
                  </Box>
                </Box>
                <Box component="tr">
                  <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Section headers</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Standard, recognized labels</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2" sx={{ color: "text.disabled" }}>Creative, non-standard</Typography>
                  </Box>
                </Box>
                <Box component="tr">
                  <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">ATS screening success</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>Higher pass rate</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2" sx={{ color: "error.main", fontWeight: 600 }}>75% rejected</Typography>
                  </Box>
                </Box>
                <Box component="tr">
                  <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Human readability</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>High</Typography>
                  </Box>
                  <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="body2">Varies</Typography>
                  </Box>
                </Box>
              </Box>
            </Box>
          </Box>
        </Paper>
      </Container>

      {/* Features Section */}
      <Container maxWidth="lg" sx={{ py: responsive.paddingLarge }}>
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: responsive.padding, fontSize: { xs: "2rem", md: "2.75rem" } }}
        >
          How We Optimize Your Resume for ATS
        </Typography>

        <Grid container spacing={4}>
          {features.map((feature, index) => (
            <Grid size={{ xs: 12 }} key={index}>
              <Paper
                sx={{
                  p: 4,
                  ...stylePatterns.card(theme),
                  border: `1px solid ${theme.palette.divider}`,
                }}
              >
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 3, flexDirection: { xs: "column", md: "row" } }}>
                  <Box
                    sx={(theme) => ({
                      color: "primary.main",
                      bgcolor: `${theme.palette.primary.main}1A`,
                      borderRadius: 2,
                      p: 2,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      border: "2px solid",
                      borderColor: "primary.main",
                    })}
                  >
                    <feature.icon sx={{ fontSize: 56 }} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography
                      variant="h4"
                      component="h3"
                      gutterBottom
                      sx={{ fontWeight: "bold", fontSize: { xs: "1.5rem", md: "1.75rem" } }}
                    >
                      {feature.title}
                    </Typography>
                    <Typography
                      variant="body1"
                      color="text.secondary"
                      sx={{ fontSize: "1.125rem", lineHeight: 1.7, mb: 2 }}
                    >
                      {feature.description}
                    </Typography>
                    <Typography
                      variant="subtitle2"
                      color="text.primary"
                      sx={{ fontWeight: 600, mb: 1 }}
                    >
                      What We Do:
                    </Typography>
                    <Box component="ul" sx={{ m: 0, pl: 3 }}>
                      {feature.capabilities.map((capability, idx) => (
                        <Typography
                          component="li"
                          key={idx}
                          variant="body2"
                          color="text.secondary"
                          sx={{ mb: 0.5, fontSize: "1rem" }}
                        >
                          {capability}
                        </Typography>
                      ))}
                    </Box>
                  </Box>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* FAQ Section */}
      <Box sx={{ bgcolor: "background.alternate", py: responsive.paddingLarge }}>
        <Container maxWidth="md">
          <Typography
            component="h2"
            variant="h3"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", mb: responsive.padding, fontSize: { xs: "2rem", md: "2.75rem" } }}
          >
            Frequently Asked Questions
          </Typography>
          {faqs.map((faq, index) => (
            <Accordion
              key={index}
              sx={{
                mb: 2,
                "&:before": { display: "none" },
                boxShadow: 1,
              }}
            >
              <AccordionSummary
                expandIcon={<ExpandMoreIcon />}
                sx={{ "& .MuiAccordionSummary-content": { my: 2 } }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  {faq.question}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body1" color="text.secondary">
                  {faq.answer}
                </Typography>
              </AccordionDetails>
            </Accordion>
          ))}
        </Container>
      </Box>

      {/* CTA Section */}
      <Container maxWidth="md" sx={{ py: responsive.paddingLarge, textAlign: "center" }}>
        <Typography
          variant="h3"
          component="h2"
          gutterBottom
          sx={{ fontWeight: "bold", fontSize: { xs: "2rem", md: "2.5rem" } }}
        >
          Stop Getting Filtered Out by ATS
        </Typography>
        {waitlistEnabled ? (
          <>
            <Typography variant="h6" color="text.secondary" sx={{ mb: 4 }}>
              Join our waitlist to get early access + $5 in free credits.
            </Typography>
            <Link href="/#waitlist-section" passHref>
              <Button variant="contained" color="primary" size="large">
                Join Waitlist
              </Button>
            </Link>
          </>
        ) : (
          <>
            <Typography variant="h6" color="text.secondary" sx={{ mb: 4 }}>
              Create an ATS-optimized resume that gets you interviews.
            </Typography>
            <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard" passHref>
              <Button variant="contained" color="primary" size="large">
                Get Started
              </Button>
            </Link>
          </>
        )}
      </Container>
    </Box>
  );
}
