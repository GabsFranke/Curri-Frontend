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
import PsychologyIcon from "@mui/icons-material/Psychology";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";

interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  capabilities: string[];
}

const features: Feature[] = [
  {
    icon: PsychologyIcon,
    title: "Strategic Career Coaching",
    description:
      "Get personalized career advice from an AI coach that understands your background and goals. Receive strategic guidance on positioning, career transitions, and professional development.",
    capabilities: [
      "Career strategy and positioning advice",
      "Exploration of career paths and opportunities",
      "Analysis of market expectations by level (entry, mid, senior, lead)",
      "Guidance on career transitions and pivots",
      "Identification of your unique value proposition",
      "Realistic, honest feedback on your profile",
    ],
  },
  {
    icon: TrendingUpIcon,
    title: "Profile Quality & Gap Analysis",
    description:
      "Understand where your profile stands and what you need to improve. Get detailed analysis of completeness, quality, and areas for development.",
    capabilities: [
      "Comprehensive profile quality audit",
      "Identification of missing or incomplete sections",
      "Detection of experiences lacking quantifiable metrics",
      "Analysis of skills gaps for target roles",
      "Recommendations for certifications and courses",
      "Suggestions for projects to fill experience gaps",
    ],
  },
  {
    icon: AutoFixHighIcon,
    title: "Content Enhancement & Interview Prep",
    description:
      "Improve your resume content and prepare for interviews. Get specific recommendations on how to better articulate your value and handle tough questions.",
    capabilities: [
      "Content quality improvement suggestions",
      "Achievement framing and storytelling optimization",
      "Interview question simulation and preparation",
      "Strategies for articulating your value",
      "Techniques for answering difficult questions",
      "Analysis of fit for specific roles",
    ],
  },
];

const faqs = [
  {
    question: "How does the AI career coach work?",
    answer:
      "The AI coach analyzes your complete profile and provides personalized advice based on your experience, skills, and goals. You can ask questions naturally through chat, and it will provide strategic guidance, identify areas for improvement, and help you prepare for interviews.",
  },
  {
    question: "Can it help me prepare for interviews?",
    answer:
      "Yes. The coach can simulate common interview questions, help you prepare answers based on your specific experience, and provide strategies for articulating your value. It analyzes your profile to identify which experiences and achievements to highlight.",
  },
  {
    question: "Will it tell me what skills I'm missing?",
    answer:
      "Absolutely. The coach performs gap analysis by comparing your profile with market expectations for your target roles. It identifies missing skills, suggests certifications or courses, and recommends projects to fill experience gaps.",
  },
  {
    question: "Is the advice personalized to my situation?",
    answer:
      "Yes. All advice is based on your actual profile data, experience level, and stated goals. The coach understands your background and provides recommendations specific to your situation, not generic advice.",
  },
  {
    question: "Can it help with career transitions?",
    answer:
      "Yes. The coach can provide guidance on career transitions, help you identify transferable skills, suggest how to position yourself for new roles, and recommend steps to make your transition successful.",
  },
  {
    question: "How is this different from ChatGPT?",
    answer:
      "Unlike general AI assistants, our career coach has full access to your complete profile data and understands the context of your career history. It provides advice specifically tailored to your situation, not generic responses.",
  },
  {
    question: "Does it understand my industry?",
    answer:
      "Yes. The coach uses advanced AI models with broad knowledge across technical, creative, business, and academic fields. It understands industry-specific terminology, career paths, and expectations. Combined with your complete profile data, it provides relevant, context-aware advice for your specific situation.",
  },
  {
    question: "Can it review my LinkedIn profile?",
    answer:
      "While the coach can't directly access LinkedIn, you can paste your LinkedIn content or import it into your Curri profile. The coach will then provide feedback on how to improve your professional presence and positioning.",
  },
  {
    question: "How often should I consult the coach?",
    answer:
      "Use the coach whenever you need guidance. Common times include: before job applications, when updating your profile, preparing for interviews, considering career moves, or when you need honest feedback on your positioning.",
  },
];

export default function CareerCoachingPageClient() {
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
            AI Career Coach & Advisor
          </Typography>
          <Typography
            variant="h5"
            align="center"
            color="text.secondary"
            sx={{ mb: 4, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
          >
            Get personalized career advice, profile audits, gap analysis, and interview preparation from an AI coach that understands your goals.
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
                  Talk to Coach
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
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                24/7
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Available anytime for career advice and profile guidance
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                6+
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Key coaching areas (strategy, gaps, interviews, transitions, etc.)
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                100%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Personalized advice based on your actual profile and goals
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      </Container>

      {/* Comparison Table */}
      <Box sx={{ bgcolor: "background.alternate", py: responsive.paddingLarge }}>
        <Container maxWidth="lg">
          <Typography
            component="h2"
            variant="h3"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", mb: 4, fontSize: { xs: "2rem", md: "2.75rem" } }}
          >
            AI Coach vs Traditional Career Coaching
          </Typography>
          <Paper sx={{ overflow: "hidden", mb: 4 }}>
            <Box sx={{ overflowX: "auto" }}>
              <Box component="table" sx={{ width: "100%", borderCollapse: "collapse" }}>
                <Box component="thead">
                  <Box component="tr" sx={{ bgcolor: "background.paper" }}>
                    <Box component="th" sx={{ p: 2, textAlign: "left", borderBottom: `2px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Feature</Typography>
                    </Box>
                    <Box component="th" sx={{ p: 2, textAlign: "center", borderBottom: `2px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: "primary.main" }}>Curri AI Coach</Typography>
                    </Box>
                    <Box component="th" sx={{ p: 2, textAlign: "center", borderBottom: `2px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Traditional Coach</Typography>
                    </Box>
                  </Box>
                </Box>
                <Box component="tbody">
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Availability</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">24/7 instant responses</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>Scheduled sessions</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Cost per session</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Included in subscription</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>$100-300/hour</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Profile analysis</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Instant, comprehensive audit</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Manual review (1-2 days)</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Follow-up questions</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Unlimited, anytime</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>Limited to session time</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Personalization</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>Based on full profile data</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>Based on conversation</Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Box>
          </Paper>
        </Container>
      </Box>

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
          Your Personal Career Advisor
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
                      What You Get:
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

      {/* Example Questions */}
      <Box sx={{ bgcolor: "background.alternate", py: responsive.paddingLarge }}>
        <Container maxWidth="lg">
          <Typography
            component="h2"
            variant="h3"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", mb: 4, fontSize: { xs: "2rem", md: "2.75rem" } }}
          >
            Ask Your Coach Anything
          </Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold", color: "primary.main" }}>
                  &ldquo;How can I improve my profile?&rdquo;
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Get a comprehensive audit with specific recommendations for improvement.
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold", color: "primary.main" }}>
                  &ldquo;What skills do I need for senior roles?&rdquo;
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Understand gaps and get actionable steps to reach your target level.
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold", color: "primary.main" }}>
                  &ldquo;How do I prepare for interviews?&rdquo;
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Practice common questions and learn how to articulate your value.
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold", color: "primary.main" }}>
                  &ldquo;Help me transition to management&rdquo;
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Get strategic advice on career transitions and positioning.
                </Typography>
              </Paper>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* FAQ Section */}
      <Container maxWidth="md" sx={{ py: responsive.paddingLarge }}>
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

      {/* CTA Section */}
      <Box sx={{ bgcolor: "background.alternate", py: responsive.paddingLarge }}>
        <Container maxWidth="md" sx={{ textAlign: "center" }}>
          <Typography
            variant="h3"
            component="h2"
            gutterBottom
            sx={{ fontWeight: "bold", fontSize: { xs: "2rem", md: "2.5rem" } }}
          >
            Get Personalized Career Guidance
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
                Talk to your AI career coach and get strategic advice tailored to your goals.
              </Typography>
              <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard" passHref>
                <Button variant="contained" color="primary" size="large">
                  Start Coaching Session
                </Button>
              </Link>
            </>
          )}
        </Container>
      </Box>
    </Box>
  );
}
