"use client";

import type { ReactNode } from "react";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import {
  CtaBand,
  DisplayTitle,
  FaqList,
  Lede,
  NARROW,
  PublicSection,
  SectionHead,
  START_FREE_HREF,
  focusRing,
} from "@/components/public";
import { FAQStructuredData } from "@/components/common/StructuredData";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney } from "@/lib/pricing";
import { blogPostPath } from "@/app/blog/blogSeo";
import type { FeatureContent, FeatureExample, RelatedPost } from "./types";

export interface FeaturePageProps {
  content: FeatureContent;
  /** The product visual next to the hero copy (below it on phones). */
  visual: ReactNode;
  /** Blog posts on the page's subject; the section is left out when there are none. */
  relatedPosts: RelatedPost[];
  /** A band right after the hero (the templates gallery), drawn on the alternate ground: it takes the first alternation, and the bands after it keep alternating. */
  afterHero?: ReactNode;
}

export const START_FREE_LABEL = `Start free with $${SIGNUP_CREDIT} credit`;
const MICRO = `No subscription needed. About ${formatMoney(MODEL_PRICES.glm.cv)} per CV with ${MODEL_PRICES.glm.label}.`;

const ids = {
  hero: "feature-title",
  cards: "feature-cards-title",
  steps: "feature-steps-title",
  example: "feature-example-title",
  related: "feature-related-title",
  faq: "feature-faq-title",
  cta: "feature-cta-title",
};

/** A card that links somewhere: a bordered panel that lights its border on hover. */
const linkCardSx = (theme: Theme) => ({
  display: "flex",
  flexDirection: "column" as const,
  gap: 1,
  minWidth: 0,
  p: 3,
  bgcolor: "background.paper",
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: `${theme.tokens.radius.lg}px`,
  color: "text.primary",
  textDecoration: "none",
  transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "&:hover": { borderColor: theme.palette.primary.line },
  "&:focus-visible": focusRing(theme),
});

/** "Read more" with the accent arrow, at the foot of a link card. */
function ArrowLabel({ children }: { children: ReactNode }) {
  return (
    <Typography variant="body2" component="span" sx={{ mt: "auto", pt: 1, fontWeight: 600 }}>
      {children}{" "}
      <Box component="span" aria-hidden sx={{ color: "primary.text" }}>
        →
      </Box>
    </Typography>
  );
}

/** `text` with each of `marks` under the highlighter. */
function marked(text: string, marks: string[]): ReactNode[] {
  const found = marks.filter((mark) => mark && text.includes(mark));
  if (found.length === 0) return [text];
  const pattern = new RegExp(`(${found.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
  return text.split(pattern).map((part, index) =>
    found.includes(part) ? (
      <Box
        component="mark"
        key={index}
        sx={(theme) => ({ bgcolor: theme.tokens.paper.mark, color: "inherit", borderRadius: "2px", px: "1px" })}
      >
        {part}
      </Box>
    ) : (
      part
    )
  );
}

/** The example: the input in an app panel, an arrow, and what Curri wrote on CV paper. */
function ExampleVisual({ example }: { example: FeatureExample }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1.2fr)",
        alignItems: "center",
        gap: 2,
        [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
      }}
    >
      <Box
        sx={(theme) => ({
          p: 2.5,
          bgcolor: "background.paper",
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: `${theme.tokens.radius.lg}px`,
          boxShadow: theme.tokens.shadow.md,
        })}
      >
        <Typography
          variant="overline"
          component="p"
          sx={[{
            color: "text.secondary"
          }, (theme) => ({ fontFamily: theme.tokens.font.mono, lineHeight: 1.4, mb: 1.5 })]}>
          {example.input.label}
        </Typography>
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 1 }}>
          {example.input.lines.map((line) => (
            <Typography
              key={line}
              component="li"
              variant="body2"
              sx={(theme) => ({
                position: "relative",
                pl: 2,
                "&::before": {
                  content: '""',
                  position: "absolute",
                  left: 0,
                  top: "0.6em",
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  bgcolor: theme.palette.primary.main,
                },
              })}
            >
              {line}
            </Typography>
          ))}
        </Box>
      </Box>
      <Box
        aria-hidden
        sx={(theme) => ({
          typography: "h5",
          fontFamily: theme.tokens.font.mono,
          color: "primary.text",
          textAlign: "center",
          [NARROW]: { transform: "rotate(90deg)" },
        })}
      >
        →
      </Box>
      <Box
        sx={(theme) => ({
          p: 3,
          bgcolor: theme.tokens.paper.bg,
          color: theme.tokens.paper.ink,
          border: `1px solid ${theme.tokens.paper.line}`,
          borderRadius: `${theme.tokens.radius.sm}px`,
          boxShadow: theme.tokens.shadow.lg,
        })}
      >
        <Typography
          variant="caption"
          component="p"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: theme.tokens.paper.muted, mb: 1.5 })}
        >
          {example.output.label}
        </Typography>
        <Typography
          variant="caption"
          component="p"
          sx={(theme) => ({
            fontWeight: 600,
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            pb: 0.75,
            mb: 1,
            borderBottom: `1px solid ${theme.tokens.paper.line}`,
          })}
        >
          {example.output.heading}
        </Typography>
        <Typography variant="body1" component="p" sx={{ lineHeight: 1.6 }}>
          {marked(example.output.text, example.output.marks)}
        </Typography>
      </Box>
    </Box>
  );
}

/**
 * The one template of the features overview and the four feature pages:
 * hero with a product visual, (the overview's feature grid), three steps, one
 * concrete example, related blog posts, the FAQ (with its structured data)
 * and the closing call to action.
 */
export default function FeaturePage({ content, visual, relatedPosts, afterHero }: FeaturePageProps) {
  // Bands after the hero alternate grounds, whichever optional ones are shown.
  let band = 0;
  const nextAlt = () => band++ % 2 === 0;
  // The slot's band draws itself on the alternate ground, so it takes the first turn.
  if (afterHero) nextAlt();

  return (
    <>
      <PublicSection labelledBy={ids.hero} sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 0.95fr) minmax(0, 1.1fr)",
            gap: 5,
            alignItems: "center",
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 4.5 },
          }}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <DisplayTitle level={1} id={ids.hero} eyebrow={content.eyebrow}>
              {content.title}
            </DisplayTitle>
            <Lede>{content.lede}</Lede>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center" }}>
              <Button variant="contained" size="large" href={START_FREE_HREF} sx={{ height: 48, px: 2.5 }}>
                {START_FREE_LABEL}
              </Button>
              <Box
                component={NextLink}
                href={content.secondary.href}
                sx={(theme) => ({
                  display: "inline-flex",
                  gap: 0.75,
                  py: 1.5,
                  px: 0.5,
                  fontWeight: 600,
                  color: "text.primary",
                  textDecoration: "none",
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  "& > span": {
                    color: "primary.text",
                    transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                  },
                  "&:hover > span": { transform: "translateX(3px)" },
                  "&:focus-visible": focusRing(theme),
                })}
              >
                {content.secondary.label}
                <span aria-hidden>→</span>
              </Box>
            </Box>
            <Typography
              variant="caption"
              component="p"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, lineHeight: 1.5 })]}>
              {MICRO}
            </Typography>
          </Box>
          {/* Every hero visual (a step widget or the templates visual) in the same frame: at least 300px, the large shadow. */}
          <Box sx={(theme) => ({ minWidth: 0, "& > *": { minHeight: 300, boxShadow: theme.tokens.shadow.lg } })}>{visual}</Box>
        </Box>
      </PublicSection>

      {afterHero}

      {content.cards && (
        <PublicSection labelledBy={ids.cards} alt={nextAlt()}>
          <SectionHead eyebrow="Features" title={content.cards.title} titleId={ids.cards} />
          <Box
            component="ul"
            sx={{
              m: 0,
              p: 0,
              listStyle: "none",
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 2,
              [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
            }}
          >
            {content.cards.items.map((card) => (
              <Box component="li" key={card.href} sx={{ display: "flex", minWidth: 0 }}>
                <Box component={NextLink} href={card.href} sx={(theme) => ({ ...linkCardSx(theme), flex: 1 })}>
                  <Typography variant="h6" component="h3">
                    {card.title}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {card.text}
                  </Typography>
                  <ArrowLabel>Read more</ArrowLabel>
                </Box>
              </Box>
            ))}
          </Box>
        </PublicSection>
      )}

      <PublicSection labelledBy={ids.steps} alt={nextAlt()}>
        <SectionHead eyebrow="How it works" title={content.stepsTitle} titleId={ids.steps} />
        <Box
          component="ol"
          sx={{
            m: 0,
            p: 0,
            listStyle: "none",
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 3,
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
          }}
        >
          {content.steps.map((step, index) => (
            <Box
              component="li"
              key={step.title}
              sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0, pt: 2.5, borderTop: 1, borderColor: "divider" }}
            >
              <Typography
                variant="caption"
                component="span"
                sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, lineHeight: 1, color: "primary.text" })}
              >
                Step {index + 1}
              </Typography>
              <Typography variant="h6" component="h3">
                {step.title}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {step.text}
              </Typography>
            </Box>
          ))}
        </Box>
      </PublicSection>

      <PublicSection labelledBy={ids.example} alt={nextAlt()}>
        <SectionHead
          eyebrow={content.example.eyebrow}
          title={content.example.title}
          titleId={ids.example}
          text={content.example.text}
        />
        <ExampleVisual example={content.example} />
      </PublicSection>

      {relatedPosts.length > 0 && (
        <PublicSection labelledBy={ids.related} alt={nextAlt()}>
          <SectionHead eyebrow="From the blog" title="Related reading" titleId={ids.related} />
          <Box
            component="ul"
            sx={{
              m: 0,
              p: 0,
              listStyle: "none",
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 2,
              [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" },
            }}
          >
            {relatedPosts.map((post) => (
              <Box component="li" key={post.slug} sx={{ display: "flex", minWidth: 0 }}>
                <Box
                  component={NextLink}
                  href={blogPostPath(post.slug)}
                  sx={(theme) => ({ ...linkCardSx(theme), flex: 1 })}
                >
                  <Typography variant="h6" component="h3">
                    {post.title}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "text.secondary",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden"
                    }}>
                    {post.excerpt}
                  </Typography>
                  <ArrowLabel>Read the post</ArrowLabel>
                </Box>
              </Box>
            ))}
          </Box>
        </PublicSection>
      )}

      <PublicSection labelledBy={ids.faq} alt={nextAlt()}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 0.8fr) minmax(0, 1.2fr)",
            gap: 6,
            [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
          }}
        >
          <SectionHead eyebrow="FAQ" title={content.faqTitle} titleId={ids.faq} />
          <FaqList items={content.faqs} defaultOpen={0} />
        </Box>
        <FAQStructuredData faqs={content.faqs} />
      </PublicSection>

      <CtaBand
        title={content.ctaTitle}
        titleId={ids.cta}
        buttonLabel={START_FREE_LABEL}
        href={START_FREE_HREF}
        micro={MICRO}
      />
    </>
  );
}
