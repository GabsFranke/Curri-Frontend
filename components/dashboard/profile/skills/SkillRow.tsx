"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineEditable from "@/components/ui/InlineEditable";
import type { SkillItem } from "@/config/schemas/skills.schema";
import type { ProfileItem } from "@/types/profile-schema.types";
import OptionMenu, { type OptionMenuOption } from "./OptionMenu";

export interface SkillRowProps {
  skill: ProfileItem<SkillItem>;
  /** Curri suggests a change to it: it waits, read only, until that is accepted or undone. */
  pending: boolean;
  selected: boolean;
  /** Some skill is selected, so every checkbox shows. */
  selecting: boolean;
  onSelectedChange: (selected: boolean) => void;
  /** Saves a change to the skill; resolves once the section shows the saved data. */
  onSave: (change: Partial<SkillItem>) => Promise<void>;
  onDelete: () => void;
  proficiencyOptions: OptionMenuOption[];
  /** The categories it can move to, "" for none. */
  categoryOptions: OptionMenuOption[];
}

/**
 * One skill: its name edited in place, its proficiency picked from a short
 * list, and a menu to move it to another category or delete it (confirmed
 * in the menu). The checkbox and the menu show while it is pointed at or
 * focused, and the checkboxes stay while any skill is selected.
 */
export default function SkillRow({
  skill,
  pending,
  selected,
  selecting,
  onSelectedChange,
  onSave,
  onDelete,
  proficiencyOptions,
  categoryOptions,
}: SkillRowProps) {
  const t = useTranslations("app.profile.skills");
  // The data just saved, shown until the section has it.
  const [saving, setSaving] = useState<SkillItem | null>(null);
  const data = saving ?? skill.data;
  const name = data.skill_name;
  const category = data.category?.trim() ?? "";

  const save = async (change: Partial<SkillItem>) => {
    const next = { ...data, ...change };
    setSaving(next);
    try {
      await onSave(change);
    } finally {
      setSaving((current) => (current === next ? null : current));
    }
  };

  return (
    <Box
      component="li"
      sx={(theme) => ({
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        minWidth: 0,
        minHeight: 32,
        pr: 0.25,
        // The checkbox hangs in the gap before the row, so the names line up with the add button and suggestions.
        ml: -3.5,
        [theme.containerQueries.down(600)]: { ml: 0 },
        borderRadius: `${theme.tokens.radius.sm}px`,
        bgcolor: selected ? theme.palette.primary.soft : "transparent",
        "& .skill-reveal": { opacity: 0, transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}` },
        "&:hover .skill-reveal, &:focus-within .skill-reveal": { opacity: 1 },
        "@media (hover: none)": { "& .skill-reveal": { opacity: 1 } },
      })}
    >
      <Checkbox
        size="small"
        className={selecting ? undefined : "skill-reveal"}
        checked={selected}
        disabled={pending}
        onChange={(event) => onSelectedChange(event.target.checked)}
        slotProps={{ input: { "aria-label": t("select", { name }) } }}
        sx={{ p: 0.5 }}
      />
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "break-word" }}>
        <InlineEditable
          value={name}
          onSave={(value) => void save({ skill_name: value.trim() })}
          label={t("skillName")}
          variant="body2"
          disabled={pending}
        />
      </Box>
      <OptionMenu
        inline
        className={data.proficiency ? undefined : "skill-reveal"}
        label={t("proficiencyFor", { name, value: data.proficiency || t("none") })}
        options={proficiencyOptions}
        value={data.proficiency ?? ""}
        onSelect={(proficiency) => void save({ proficiency: proficiency || undefined })}
        disabled={pending}
      >
        {data.proficiency || (
          <Box component="span" sx={{ color: "text.disabled" }}>
            {t("proficiency")}
          </Box>
        )}
      </OptionMenu>
      <Box className="skill-reveal" sx={{ display: "flex", flex: "none" }}>
        <EntityMenu
          entityName={t("entityName")}
          label={t("moreFor", { name })}
          confirmQuestion={t("deleteQuestion", { name })}
          actions={[]}
          groups={
            pending
              ? undefined
              : [
                  {
                    heading: t("moveTo"),
                    actions: categoryOptions
                      .filter((option) => option.value !== category)
                      .map((option) => ({ label: option.label, onClick: () => void save({ category: option.value || undefined }) })),
                  },
                ]
          }
          onDelete={onDelete}
        />
      </Box>
    </Box>
  );
}
