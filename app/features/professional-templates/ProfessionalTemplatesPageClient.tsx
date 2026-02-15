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
import StyleIcon from "@mui/icons-material/Style";
import PaletteIcon from "@mui/icons-material/Palette";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";

interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  capabilities: string[];
}

const features: Feature[] = [
  {
    icon: StyleIcon,
    title: "Professional Resume Templates Gallery",
    description:
      "Browse our collection of professionally designed resume templates and CV templates. Choose from ATS-optimized templates for applicant tracking systems, or creative designs that stand out to human recruiters.",
    capabilities: [
      "Multiple professional resume templates for different industries",
      "ATS-friendly templates with clean, parseable structure",
      "Creative templates with unique visual elements",
      "Preview templates before applying",
      "Filter by style and industry",
      "Easy template switching between your CVs",
    ],
  },
  {
    icon: PaletteIcon,
    title: "Customizable Resume Design",
    description:
      "Make any template your own with our resume design tools. Customize colors, fonts, spacing, and layout to match your personal brand while maintaining professional standards.",
    capabilities: [
      "Customize colors (primary, secondary, accents, backgrounds)",
      "Change fonts and typography (family, sizes, weights)",
      "Adjust spacing (margins, padding, gaps)",
      "Modify borders and visual effects",
      "Section-specific styling options",
    ],
  },
  {
    icon: AutoAwesomeIcon,
    title: "AI Template Designer",
    description:
      "Create completely custom templates through conversation. Describe your vision and our AI design team will plan and implement it for you.",
    capabilities: [
      "Conversational template creation",
      "AI design planning and specifications",
      "Automatic HTML and CSS implementation",
      "Custom layouts and structures",
      "Unique visual elements and styling",
      "Iterative refinement until perfect",
    ],
  },
];

const faqs = [
  {
    question: "Are all templates ATS-friendly?",
    answer:
      "We offer both ATS-optimized templates and creative templates. ATS-friendly templates use clean HTML structure, standard section headers, and formatting that applicant tracking systems can parse correctly. Creative templates prioritize visual impact and may include design elements that aren't optimized for ATS parsing. Each template is clearly labeled so you can choose based on your needs.",
  },
  {
    question: "Can I customize the templates?",
    answer:
      "Absolutely. You can customize colors, fonts, spacing, borders, and more through our comprehensive style editor. The AI can also make advanced CSS customizations for you. Every template is fully customizable. Note that heavy customization of ATS-friendly templates may affect their parseability by applicant tracking systems.",
  },
  {
    question: "How does the AI template designer work?",
    answer:
      "Simply describe what you want in natural language. Our AI will understand your vision, create a design plan, and implement it as a fully functional template. You can iterate and refine until it's exactly what you want.",
  },
  {
    question: "Can I create a template from scratch?",
    answer:
      "Yes. You can create completely custom templates either by modifying existing ones or starting from scratch with the AI designer. Describe your vision and the AI will implement it.",
  },
  {
    question: "Can I switch templates after creating a CV?",
    answer:
      "Yes. You can apply any template to any of your CVs at any time. Your content stays the same, only the visual design changes. This makes it easy to try different looks.",
  },
  {
    question: "How many templates are available?",
    answer:
      "We currently have 8 professionally designed templates, with new ones being added regularly. However, you're not limited to these - you can create unlimited custom templates using our AI designer, which means you can have exactly the design you envision.",
  },
  {
    question: "Can I save my customizations?",
    answer:
      "Yes. When you customize a template, your changes are saved with that specific CV. You can also create custom templates that you can reuse across multiple CVs.",
  },
  {
    question: "What fonts are available?",
    answer:
      "We offer 20+ professional fonts including popular choices like Inter, Roboto, Open Sans, Lato, Merriweather, and more. All fonts are optimized for both screen and print readability.",
  },
  {
    question: "Can I preview templates before applying them?",
    answer:
      "Yes. You can browse the template gallery and preview each template with sample content before applying it to your CV. You can also see how your actual content looks in different templates.",
  },
];

export default function ProfessionalTemplatesPageClient() {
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
            Professional Resume Templates
          </Typography>
          <Typography
            variant="h5"
            align="center"
            color="text.secondary"
            sx={{ mb: 4, fontSize: { xs: "1.25rem", md: "1.5rem" } }}
          >
            Choose from ATS-optimized or creative templates, customize every detail, or create your own design with AI assistance.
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
              <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard/cv-templates" passHref>
                <Button variant="contained" color="primary" size="large">
                  Browse Templates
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
                Growing
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Curated collection of professional templates, with new designs added regularly
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                Unlimited
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Create custom templates with AI or choose from our growing collection
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h3" sx={{ fontWeight: "bold", color: "primary.main", mb: 1 }}>
                50+
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Customization options per template (colors, fonts, spacing)
              </Typography>
            </Paper>
          </Grid>
        </Grid>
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
          Templates That Work for You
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
                      What You Can Do:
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

      {/* What Makes Us Different */}
      <Box sx={{ bgcolor: "background.alternate", py: responsive.paddingLarge }}>
        <Container maxWidth="lg">
          <Typography
            component="h2"
            variant="h3"
            align="center"
            color="text.primary"
            gutterBottom
            sx={{ fontWeight: "bold", mb: 2, fontSize: { xs: "2rem", md: "2.75rem" } }}
          >
            What Makes Curri Different
          </Typography>
          <Typography
            variant="body1"
            align="center"
            color="text.secondary"
            sx={{ mb: 5, maxWidth: 700, mx: "auto" }}
          >
            Most resume builders limit you to preset templates with minimal customization. We give you complete creative control.
          </Typography>
          <Grid container spacing={4}>
            <Grid size={{ xs: 12, md: 4 }}>
              <Paper sx={{ p: 4, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h5" gutterBottom sx={{ fontWeight: "bold", color: "primary.main", mb: 2 }}>
                  AI Template Designer
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                  Describe your vision in natural language and our AI design team will create a completely custom template for you. No other resume builder offers this.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
                  &ldquo;I want a modern two-column layout with a sidebar for skills&rdquo; → AI builds it for you
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Paper sx={{ p: 4, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h5" gutterBottom sx={{ fontWeight: "bold", color: "primary.main", mb: 2 }}>
                  Deep Customization Control
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                  Customize every visual detail through our comprehensive style editor. Control colors, typography, spacing, borders, and layout with precision. The AI can also edit CSS directly for advanced customizations.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
                  Fine-tune every aspect of your resume&apos;s appearance
                </Typography>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Paper sx={{ p: 4, height: "100%", ...stylePatterns.card(theme) }}>
                <Typography variant="h5" gutterBottom sx={{ fontWeight: "bold", color: "primary.main", mb: 2 }}>
                  31 Professional Fonts
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                  Choose from 21 Google Fonts and 10 system fonts. Most resume builders offer 3-5 fonts or lock you into one font per template.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
                  From classic serif to modern sans-serif, find the perfect typography for your brand
                </Typography>
              </Paper>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Customization Examples */}
      <Container maxWidth="lg" sx={{ py: responsive.paddingLarge }}>
        <Typography
          component="h2"
          variant="h3"
          align="center"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 4, fontSize: { xs: "2rem", md: "2.75rem" } }}
        >
          Customize Everything
        </Typography>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold" }}>
                Colors
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Primary, secondary, accent colors, backgrounds, and borders
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold" }}>
                Typography
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Font families, sizes, weights, line heights, and letter spacing
              </Typography>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper sx={{ p: 3, textAlign: "center", ...stylePatterns.card(theme) }}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold" }}>
                Layout
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Spacing, margins, padding, section organization, and structure
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      </Container>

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
            Ready to Design Your Perfect Resume?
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
                Browse professional templates or create your own custom design with AI.
              </Typography>
              <Link href="/auth/login?screen_hint=signup&returnTo=/dashboard/cv-templates" passHref>
                <Button variant="contained" color="primary" size="large">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </Container>
      </Box>
    </Box>
  );
}
