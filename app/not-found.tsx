import type { Metadata } from "next";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { DisplayTitle, Lede, NARROW, PublicSection } from "@/components/public";

export const metadata: Metadata = {
  title: "Page not found",
};

/** Any URL without a page: the public layout's title and sentence, with the way home and to the job board. */
export default function NotFound() {
  return (
    <PublicSection labelledBy="not-found-title" sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "44rem" }}>
        <DisplayTitle level={1} id="not-found-title" eyebrow="404">
          Page not found.
        </DisplayTitle>
        <Lede>This page does not exist.</Lede>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 1 }}>
          <Button variant="contained" size="large" href="/" sx={{ height: 48, px: 2.5 }}>
            Go to the home page
          </Button>
          <Button variant="outlined" size="large" href="/jobs" sx={{ height: 48, px: 2.5 }}>
            Browse jobs
          </Button>
        </Box>
      </Box>
    </PublicSection>
  );
}
