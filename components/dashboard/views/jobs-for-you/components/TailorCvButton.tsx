"use client";

import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import type { FeedItem } from "@/types/jobs.types";
import { cvPath, newCvPath } from "@/components/dashboard/cv-management/cvRoutes";

export interface TailorCvButtonProps {
  item: FeedItem;
}

/**
 * "Tailor CV" button that opens the New CV page for this job. Once the job
 * has a tailored CV, the primary action opens that CV and a secondary
 * "New CV" (named "Tailor a new CV") opens the New CV page, which then
 * makes a new CV instead of reusing the tailored one.
 */
export default function TailorCvButton({ item }: TailorCvButtonProps) {
  const t = useTranslations("jobsForYou");
  const router = useRouter();
  const { tailoredCvId } = item.state;
  const openNewCv = () => router.push(newCvPath(item.postingId));

  if (tailoredCvId) {
    return (
      <>
        <Button
          size="small"
          variant="outlined"
          startIcon={<DescriptionOutlinedIcon fontSize="small" />}
          onClick={() => router.push(cvPath(tailoredCvId))}
        >
          {t("tailorCvButton.openTailored")}
        </Button>
        <Button
          size="small"
          variant="text"
          startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
          onClick={openNewCv}
          aria-label={t("tailorCvButton.newCvLabel")}
        >
          {t("tailorCvButton.newCv")}
        </Button>
      </>
    );
  }
  return (
    <Button size="small" variant="outlined" startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />} onClick={openNewCv}>
      {t("tailorCvButton.tailor")}
    </Button>
  );
}
