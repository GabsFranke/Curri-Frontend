"use client";

import React from "react";
import {
  Box,
  List,
  ListItem,
  ListItemText,
  Typography,
  Collapse,
  IconButton,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  ChevronRight as ChevronRightIcon,
  DragIndicator as DragIndicatorIcon,
} from "@mui/icons-material";
import { CV_SECTIONS, getSectionByKey } from "@/config/cvSections";
import ItemList from "./ItemList";
import VisibilityToggle from "./VisibilityToggle";
import RevertButton from "./RevertButton";
import { OverrideMetadata } from "./OverrideIndicator";

// ==================== TYPES ====================

export interface SectionData {
  sectionType: string;
  visible: boolean;
  items: ItemData[];
}

export interface ItemData {
  canonical_id: string;
  visible: boolean;
  hasOverride: boolean;
  overrideMetadata?: OverrideMetadata;
  data: Record<string, unknown>;
  displayName?: string; // Display name for the item
  fields?: FieldData[];
  children?: ItemData[]; // Nested items (for skills categories/skills)
  isNested?: boolean; // Whether this is a nested item
  nestedLevel?: number; // Nesting level (1 = category, 2 = individual skill)
}

export interface FieldData {
  name: string;
  visible: boolean;
  value: unknown;
}

export interface SectionListProps {
  sections: SectionData[];
  onSectionVisibilityToggle: (sectionType: string) => void;
  onItemVisibilityToggle: (canonicalId: string) => void;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  onRevertItem: (canonicalId: string) => void;
  onRevertSection: (sectionType: string) => void;
  onNavigateToProfile: (canonicalId: string) => void;
  disabled?: boolean;
}

// ==================== SECTION ITEM COMPONENT ====================

interface SectionItemProps {
  section: SectionData;
  onSectionVisibilityToggle: (sectionType: string) => void;
  onItemVisibilityToggle: (canonicalId: string) => void;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  onRevertItem: (canonicalId: string) => void;
  onRevertSection: (sectionType: string) => void;
  onNavigateToProfile: (canonicalId: string) => void;
  disabled?: boolean;
}

const SectionItem: React.FC<SectionItemProps> = React.memo(({
  section,
  onSectionVisibilityToggle,
  onItemVisibilityToggle,
  onFieldVisibilityToggle,
  onRevertItem,
  onRevertSection,
  onNavigateToProfile,
  disabled,
}) => {
  const [expanded, setExpanded] = React.useState(true);
  const sectionConfig = getSectionByKey(section.sectionType);

  const handleToggleExpand = () => {
    setExpanded(!expanded);
  };

  if (!sectionConfig) {
    return null;
  }

  return (
    <Box sx={{ mb: 1 }}>
      <ListItem
        sx={{
          bgcolor: "background.paper",
          borderRadius: 1,
          border: 1,
          borderColor: "divider",
          "&:hover": {
            bgcolor: "action.hover",
          },
        }}
      >
        {/* Drag Handle */}
        <IconButton
          size="small"
          sx={{ cursor: "grab", mr: 1 }}
          disabled={disabled}
        >
          <DragIndicatorIcon />
        </IconButton>

        {/* Expand/Collapse */}
        <IconButton
          size="small"
          onClick={handleToggleExpand}
          sx={{ mr: 1 }}
        >
          {expanded ? <ExpandMoreIcon /> : <ChevronRightIcon />}
        </IconButton>

        {/* Section Info */}
        <ListItemText
          primary={
            <Typography variant="subtitle2" fontWeight="bold">
              {sectionConfig.label}
              {!section.visible && (
                <Typography
                  component="span"
                  variant="caption"
                  color="text.secondary"
                  sx={{ ml: 1 }}
                >
                  (Hidden)
                </Typography>
              )}
            </Typography>
          }
          secondary={
            <Typography variant="caption" color="text.secondary">
              {section.items.length} item{section.items.length !== 1 ? "s" : ""}
            </Typography>
          }
        />

        {/* Visibility Toggle */}
        <VisibilityToggle
          visible={section.visible}
          onToggle={() => onSectionVisibilityToggle(section.sectionType)}
          disabled={disabled}
          tooltipVisible="Hide section"
          tooltipHidden="Show section"
        />

        {/* Revert Section Button */}
        <RevertButton
          onRevert={() => onRevertSection(section.sectionType)}
          disabled={disabled}
          tooltip="Revert all items in this section to profile data"
          variant="icon"
          size="small"
        />
      </ListItem>

      {/* Items List */}
      <Collapse in={expanded} timeout="auto" unmountOnExit>
        <Box sx={{ pl: 4, pt: 1 }}>
          {section.items.length > 0 ? (
            <ItemList
              items={section.items}
              sectionType={section.sectionType}
              onItemVisibilityToggle={onItemVisibilityToggle}
              onFieldVisibilityToggle={onFieldVisibilityToggle}
              onRevertItem={onRevertItem}
              onNavigateToProfile={onNavigateToProfile}
              disabled={disabled}
            />
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
              No items in this section
            </Typography>
          )}
        </Box>
      </Collapse>
    </Box>
  );
});

SectionItem.displayName = "SectionItem";

// ==================== MAIN COMPONENT ====================

const SectionList: React.FC<SectionListProps> = React.memo(({
  sections,
  onSectionVisibilityToggle,
  onItemVisibilityToggle,
  onFieldVisibilityToggle,
  onRevertItem,
  onRevertSection,
  onNavigateToProfile,
  disabled,
}) => {
  if (sections.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No sections available
      </Typography>
    );
  }

  return (
    <List sx={{ width: "100%", p: 0 }}>
      {sections.map((section) => (
        <SectionItem
          key={section.sectionType}
          section={section}
          onSectionVisibilityToggle={onSectionVisibilityToggle}
          onItemVisibilityToggle={onItemVisibilityToggle}
          onFieldVisibilityToggle={onFieldVisibilityToggle}
          onRevertItem={onRevertItem}
          onRevertSection={onRevertSection}
          onNavigateToProfile={onNavigateToProfile}
          disabled={disabled}
        />
      ))}
    </List>
  );
});

SectionList.displayName = "SectionList";

export default SectionList;
