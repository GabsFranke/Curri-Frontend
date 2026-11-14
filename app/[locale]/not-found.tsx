import type { Metadata } from "next";
import Box from "@mui/material/Box";
import { DisplayTitle, Lede, NARROW, PublicSection } from "@/components/public";
import NotFoundActions from "./NotFoundActions";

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
        <NotFoundActions />
      </Box>
    </PublicSection>
  );
}
