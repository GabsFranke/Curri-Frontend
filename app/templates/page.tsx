import type { Metadata } from "next";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { PublicTemplate } from "@/components/features/types";
import PublicTemplateCard from "@/components/public-templates/PublicTemplateCard";
import { CARD_WIDTH } from "@/components/public-templates/sizes";
import StyleLink from "@/components/public-templates/StyleLink";
import TemplateScrollRow from "@/components/public-templates/TemplateScrollRow";
import { CtaBand, DisplayTitle, Lede, NARROW, NAV_HEIGHT, PublicSection, PRICE_LINE, START_FREE_HREF, START_FREE_LABEL } from "@/components/public";
import { styleGroups, styleSectionId } from "@/lib/templates/publicTemplateStyles";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";

const TITLE = "Resume Templates";
const DESCRIPTION =
  "Browse every Curri resume template on a sample CV: modern, classic, creative, with or without a photo, and 3D designs. Pick one when you make a CV and switch at any time.";
const PAGE_URL = "https://curri-ai.com/templates";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    siteName: "Curri",
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Curri - AI-Powered CV Builder" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.png"],
  },
};

/** The templates are read from the backend, kept by the Next server as long as its answers. */
export const revalidate = 300;

/** How many cards, from the top of the page, load their previews at once. */
const EAGER_CARDS = 4;
/** A section's anchor lands below the sticky navbar. */
const anchorSx = { scrollMarginTop: `${NAV_HEIGHT + 1}px` };

/**
 * Every public template on a sample CV: a row per style used by three or
 * more templates, then all of them in a grid, each card linking to the
 * template's own page. When the backend cannot be read the page keeps its
 * hero and the closing call to action.
 */
export default async function TemplatesPage() {
  const templates = await fetchAllPublicTemplates();
  const groups = templates ? styleGroups(templates) : [];
  let eagerLeft = EAGER_CARDS;
  const card = (template: PublicTemplate) => (
    <PublicTemplateCard key={template.id} template={template} eager={eagerLeft-- > 0} />
  );
  // Bands after the hero alternate grounds.
  let band = 0;
  const nextAlt = () => band++ % 2 === 0;

  return (
    <>
      <PublicSection labelledBy="templates-title" sx={{ pt: 8, pb: 6, [NARROW]: { pt: 5, pb: 4 } }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <DisplayTitle level={1} id="templates-title">
            Resume templates
          </DisplayTitle>
          <Lede>
            Every template Curri offers, shown on a sample CV. Pick one when you make a CV, switch to another at any time without
            touching your content, or change its fonts, colours and spacing.
          </Lede>
          {templates === null && (
            <Typography variant="body1" sx={{ color: "text.secondary" }}>
              The templates could not be loaded right now. Try again in a moment.
            </Typography>
          )}
          {groups.length > 0 && (
            <Box component="nav" aria-label="Template styles" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {groups.map(({ style, templates: list }) => (
                <StyleLink key={style} href={`#${styleSectionId(style)}`} name={style} count={list.length} />
              ))}
            </Box>
          )}
        </Box>
      </PublicSection>

      {groups.map(({ style, templates: list }) => {
        const titleId = `${styleSectionId(style)}-title`;
        return (
          <PublicSection key={style} id={styleSectionId(style)} labelledBy={titleId} alt={nextAlt()} sx={anchorSx}>
            <DisplayTitle level={2} id={titleId} sx={{ mb: 4 }}>
              {`${style} resume templates`}
            </DisplayTitle>
            <TemplateScrollRow label={`${style} templates`}>{list.map(card)}</TemplateScrollRow>
          </PublicSection>
        );
      })}

      {templates && templates.length > 0 && (
        <PublicSection id="all-templates" labelledBy="all-templates-title" alt={nextAlt()} sx={anchorSx}>
          <DisplayTitle level={2} id="all-templates-title" sx={{ mb: 4 }}>
            All templates
          </DisplayTitle>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_WIDTH}px, 1fr))`,
              gap: 2,
            }}
          >
            {templates.map(card)}
          </Box>
        </PublicSection>
      )}

      <CtaBand
        title="Make a CV with any template."
        titleId="templates-cta-title"
        buttonLabel={START_FREE_LABEL}
        href={START_FREE_HREF}
        micro={PRICE_LINE}
      />
    </>
  );
}
