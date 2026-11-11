"use client";

import { useUser } from "@auth0/nextjs-auth0";
import Button from "@mui/material/Button";
import { templateHref } from "@/components/features/TemplatesStrip";

/** Use this template: New CV with the template chosen, through sign-up when the visitor is not signed in. */
export default function UseTemplateButton({ templateId }: { templateId: string }) {
  const { user } = useUser();
  return (
    <Button variant="contained" size="large" href={templateHref(templateId, Boolean(user))} sx={{ height: 48, px: 2.5 }}>
      Use this template
    </Button>
  );
}
