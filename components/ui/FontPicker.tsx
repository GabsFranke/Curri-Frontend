"use client";

import { useEffect, type ReactNode } from "react";
import SelectRow, { type SelectRowOption } from "@/components/ui/SelectRow";
import { AVAILABLE_FONTS, type FontDefinition } from "@/config/fonts";
import { useTranslations } from "next-intl";

export interface FontPickerProps {
  label: ReactNode;
  /** A CSS font-family value, e.g. "'Lato', sans-serif". */
  value: string;
  onChange: (value: string) => void;
  /** The fonts to offer; every font a CV can load by default. */
  fonts?: FontDefinition[];
}

const STYLESHEET_ID = "font-picker-faces";

/** A family stack compared loosely: no quotes, spaces or case. */
const normalize = (stack: string) => stack.replace(/["'\s]/g, "").toLowerCase();
const firstFamily = (stack: string) => stack.split(",")[0].replace(/["']/g, "").trim();

/** Loads the web fonts once per page, so each option shows in its own face. */
function useFontFaces(fonts: FontDefinition[]) {
  useEffect(() => {
    if (document.getElementById(STYLESHEET_ID)) return;
    const families = fonts
      .filter((font) => font.provider === "google")
      .map((font) => `family=${font.label.replace(/ /g, "+")}`);
    if (families.length === 0) return;
    const link = document.createElement("link");
    link.id = STYLESHEET_ID;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
    document.head.appendChild(link);
  }, [fonts]);
}

/**
 * A font out of the fonts a CV can use, each shown in its own face, web
 * fonts then system fonts. A font the value names that is not on the list
 * shows first, as the one in use.
 */
export default function FontPicker({ label, value, onChange, fonts = AVAILABLE_FONTS }: FontPickerProps) {
  const t = useTranslations("common");
  useFontFaces(fonts);
  const current = normalize(value);
  const match =
    fonts.find((font) => normalize(font.value) === current) ??
    fonts.find((font) => font.label.toLowerCase() === firstFamily(value).toLowerCase());

  const options: SelectRowOption[] = fonts.map((font) => ({
    value: font.value,
    label: font.label,
    fontFamily: font.value,
    group: font.provider === "google" ? t("ui.fontPicker.web") : t("ui.fontPicker.system"),
  }));
  if (!match && value.trim()) {
    options.unshift({ value, label: firstFamily(value) || value, fontFamily: value, group: t("ui.fontPicker.inUse") });
  }

  return (
    <SelectRow
      label={label}
      options={options}
      value={match?.value ?? value}
      onChange={(next) => {
        if (next !== (match?.value ?? value)) onChange(next);
      }}
    />
  );
}
