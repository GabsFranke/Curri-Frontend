"use client";

import { useLocale } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { localePath } from "@/lib/i18n/seo";

/** The 404 page's buttons: the home page and the job board, in the visitor's locale (full page loads, as before). */
export default function NotFoundActions() {
  const locale = useLocale();
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 1 }}>
      <Button variant="contained" size="large" href={localePath(locale, "/")} sx={{ height: 48, px: 2.5 }}>
        Go to the home page
      </Button>
      <Button variant="outlined" size="large" href={localePath(locale, "/jobs")} sx={{ height: 48, px: 2.5 }}>
        Browse jobs
      </Button>
    </Box>
  );
}
