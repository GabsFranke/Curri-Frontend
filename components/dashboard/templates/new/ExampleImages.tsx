"use client";

import { useLocale, useTranslations } from "next-intl";
import { englishCv, type CvText } from "@/components/dashboard/cv-management/cvText";
import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";

/** Most example images one design run takes. */
export const EXAMPLE_IMAGE_LIMIT = 3;
/** The image types the chat accepts (the backend also takes PDFs, not offered here). */
export const EXAMPLE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
/** The backend's limit for one attached file. */
export const EXAMPLE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const FILE_ACCEPT = EXAMPLE_IMAGE_TYPES.join(",");
const THUMBNAIL_SIZE = 96;

/**
 * The files to keep out of the ones offered, and what to tell the user about
 * the ones left out: the wrong type, over the size limit, or past the limit
 * of images. Pure, so the rules are testable apart from the DOM.
 */
export function acceptExampleImages(
  current: File[],
  offered: File[],
  { t }: CvText = englishCv
): { files: File[]; message: string | null } {
  const files = [...current];
  const problems: string[] = [];
  let overLimit = false;
  for (const file of offered) {
    if (!EXAMPLE_IMAGE_TYPES.includes(file.type)) {
      problems.push(t("exampleImages.notImage", { name: file.name }));
    } else if (file.size > EXAMPLE_IMAGE_MAX_BYTES) {
      problems.push(t("exampleImages.tooLarge", { name: file.name, size: EXAMPLE_IMAGE_MAX_BYTES / (1024 * 1024) }));
    } else if (files.length >= EXAMPLE_IMAGE_LIMIT) {
      overLimit = true;
    } else {
      files.push(file);
    }
  }
  if (overLimit) problems.push(t("exampleImages.overLimit", { count: EXAMPLE_IMAGE_LIMIT }));
  return { files, message: problems.length > 0 ? problems.join(" ") : null };
}

export interface ExampleImagesProps {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}

/**
 * Up to three example images for Curri to take the look from: dropped on the
 * box or chosen with the button, shown as thumbnails with Remove. Files of
 * another type, over the size limit or past the third are refused with a
 * message under the box.
 */
export default function ExampleImages({ files, onChange, disabled = false }: ExampleImagesProps) {
  const t = useTranslations("cv.exampleImages");
  const tCv = useTranslations("cv");
  const locale = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // One object URL per file, released when the file goes or the page does.
  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);

  const add = (offered: File[]) => {
    if (disabled || offered.length === 0) return;
    const result = acceptExampleImages(files, offered, { t: tCv, locale });
    setMessage(result.message);
    if (result.files.length !== files.length) onChange(result.files);
  };

  const remove = (index: number) => {
    setMessage(null);
    onChange(files.filter((_file, fileIndex) => fileIndex !== index));
  };

  const full = files.length >= EXAMPLE_IMAGE_LIMIT;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Box
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          add(Array.from(event.dataTransfer.files));
        }}
        sx={(theme) => ({
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1.5,
          p: 2,
          border: 1,
          borderStyle: "dashed",
          borderColor: dragging ? "primary.main" : "divider",
          borderRadius: `${theme.tokens.radius.md}px`,
          bgcolor: dragging ? theme.palette.primary.soft : "transparent",
          transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        })}
      >
        <Button
          variant="outlined"
          size="small"
          startIcon={<AddPhotoAlternateOutlinedIcon fontSize="small" />}
          onClick={() => inputRef.current?.click()}
          disabled={disabled || full}
        >
          {t("choose")}
        </Button>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("dropHint", { count: EXAMPLE_IMAGE_LIMIT })}
        </Typography>
        <input
          ref={inputRef}
          type="file"
          hidden
          multiple
          accept={FILE_ACCEPT}
          aria-label={t("inputLabel")}
          onChange={(event) => {
            add(Array.from(event.target.files ?? []));
            // The same file can be chosen again after it was removed.
            event.target.value = "";
          }}
        />
      </Box>

      {files.length > 0 && (
        <Box component="ul" sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, m: 0, p: 0, listStyle: "none" }}>
          {files.map((file, index) => (
            <Box component="li" key={`${file.name}-${file.size}-${index}`} sx={{ width: THUMBNAIL_SIZE }}>
              <Box
                component="img"
                src={urls[index]}
                alt={file.name}
                sx={(theme) => ({
                  display: "block",
                  width: THUMBNAIL_SIZE,
                  height: THUMBNAIL_SIZE,
                  objectFit: "cover",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: `${theme.tokens.radius.sm}px`,
                })}
              />
              <Button
                size="small"
                color="inherit"
                onClick={() => remove(index)}
                disabled={disabled}
                aria-label={t("removeLabel", { name: file.name })}
                sx={{ mt: 0.5, color: "text.secondary" }}
              >
                {t("remove")}
              </Button>
            </Box>
          ))}
        </Box>
      )}

      {message && (
        <Typography role="alert" variant="body2" color="error">
          {message}
        </Typography>
      )}
    </Box>
  );
}
