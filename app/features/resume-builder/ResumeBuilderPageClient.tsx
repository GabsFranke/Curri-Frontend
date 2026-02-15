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
import UploadFileIcon from "@mui/icons-material/UploadFile";
import ChatIcon from "@mui/icons-material/Chat";
import EditIcon from "@mui/icons-material/Edit";

interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  capabilities: string[];
}

const features: Feature[] = [
  {
    icon: UploadFileIcon,
    title: "Import & Build Your Resume",
    description:
      "Upload your current CV in PDF, Word, or paste from LinkedIn. Our online resume builder automatically extracts your information, enhances the content, and builds your complete profile in minutes.",
    capabilities: [
      "Automatic extraction of experience, education, skills, and achievements",
      "AI-powered content enhancement using proven frameworks",
      "Smart deduplication to prevent duplicate entries",
      "Metadata extraction (technologies, tools, metrics)",
      "Support for PDF, Word, and text formats",
    ],
  },
  {
    icon: ChatIcon,
    title: "Build Your Profile Conversationally",
    description:
      "Don't have a resume? No problem. Use our resume creator to chat naturally with our AI assistant and build your profile section by section. It asks strategic questions to help you remember important details.",
    capabilities: [
      "Strategic questioning to uncover achievements",
      "Guided section-by-section profile building",
      "Helps quantify your impact with metrics",
      "Identifies skills and technologies automatically",
      "Validates information before saving",
    ],
  },
  {
    icon: EditIcon,
    title: "Manage Your Complete Profile",
    description:
      "Edit and organize all aspects of your professional profile. Add, update, or remove any section with full control over your career information.",
    capabilities: [
      "Experience: titles, companies, dates, responsibilities, achievements",
      "Education: degrees, institutions, specializations",
      "Skills: technical and soft skills with proficiency levels",
      "Projects: personal and professional with technologies used",
      "Certifications, awards, publications, volunteer work",
      "Languages with proficiency levels",
      "Contact information and professional summary",
    ],
  },
];

const faqs = [
  {
    question: "How long does it take to build a profile?",
    answer:
      "With an existing resume, your profile is ready in 2-3 minutes. Building from scratch through conversation takes 10-15 minutes. You can always add more details later.",
  },
  {
    question: "What file formats can I upload?",
    answer:
      "You can upload PDF documents. You can also paste text directly from LinkedIn or any other source. Maximum file size is 2MB.",
  },
  {
    question: "Will my content be improved automatically?",
    answer:
      "Yes, by default all imported content is enhanced using AI. We rewrite descriptions with action verbs, quantify achievements, and apply the STAR method (Situation, Task, Action, Result) to highlight your impact.",
  },
  {
    question: "Can I edit the AI-generated content?",
    answer:
      "Absolutely. You have full control over all content. You can edit any section, add new information, or remove anything you don't want. Just ask the AI assistant to make changes.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Yes. Your data is stored in a secure database and only you can access it. We use Auth0 for login security, and your PDFs are stored with access controls. We don't share your information with anyone.",
  },
  {
    question: "What profile sections can I manage?",
    answer:
      "You can manage all standard resume sections: work experience, education, skills (technical and soft), projects, certifications, awards, publications, volunteer work, languages, and contact information. Each section supports rich details and metadata.",
  },
  {
    question: "What if my resume has an unusual format?",
    answer:
      "Our AI handles most resume formats, but complex layouts (heavy graphics, tables, columns) may require manual review. If extraction isn't perfect, you can easily edit or add information through conversation with the AI assistant.",
  },
  {
    question: "How much does it cost?",
    answer:
      "Profile building and management is included in all plans. You only pay for AI interactions (chat messages). Check our pricing page for current rates and subscription options.",
  },
];

export default function ResumeBuilderPageClient() {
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
            Online Resume Builder & CV Creator
          </Typography>
          <Typography
            variant="h5"
            align="center"
            color="text.secondary"
            sx={{ mb: 4, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
          >
            Create your resume online with our CV builder. Import your existing resume, build your profile conversationally, or start from scratch.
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
                  Start Building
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
                2-3 min
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Average time to import and enhance an existing resume
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                95%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Successful extraction rate from uploaded resumes
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                8+
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Profile sections supported (experience, education, skills, projects, etc.)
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
            Why Choose Curri?
          </Typography>
          <Paper sx={{ overflow: "hidden" }}>
            <Box sx={{ overflowX: "auto" }}>
              <Box component="table" sx={{ width: "100%", borderCollapse: "collapse" }}>
                <Box component="thead">
                  <Box component="tr" sx={{ bgcolor: "background.paper" }}>
                    <Box component="th" sx={{ p: 2, textAlign: "left", borderBottom: `2px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Feature</Typography>
                    </Box>
                    <Box component="th" sx={{ p: 2, textAlign: "center", borderBottom: `2px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: "primary.main" }}>Curri</Typography>
                    </Box>
                    <Box component="th" sx={{ p: 2, textAlign: "center", borderBottom: `2px solid ${theme.palette.divider}` }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Traditional Builders</Typography>
                    </Box>
                  </Box>
                </Box>
                <Box component="tbody">
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">AI-powered content enhancement</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>✓</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>✗</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Conversational profile building</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>✓</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>✗</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Automatic resume import</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>✓</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "warning.main" }}>Limited</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">STAR method achievement framing</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "success.main", fontWeight: 600 }}>✓</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>✗</Typography>
                    </Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2">Manual form filling required</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "text.disabled" }}>✗</Typography>
                    </Box>
                    <Box component="td" sx={{ p: 2, textAlign: "center", borderBottom: `1px solid ${theme.palette.divider}` }}>
                      <Typography variant="body2" sx={{ color: "error.main", fontWeight: 600 }}>✓</Typography>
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
          Three Ways to Build Your Profile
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
                      border: "2px solid",
                      borderColor: "primary.main",
                    })}
                  >
                    <feature.icon sx={{ fontSize: 48 }} />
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
                      Key Capabilities:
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
          Ready to Build Your Professional Profile?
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
              Start creating your resume in minutes. Sign up to get started.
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
