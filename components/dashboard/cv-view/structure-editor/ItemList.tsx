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
  Chip,
  Tooltip,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  ChevronRight as ChevronRightIcon,
  DragIndicator as DragIndicatorIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";
import { ItemData, FieldData } from "./SectionList";
import FieldList from "./FieldList";
import VisibilityToggle from "./VisibilityToggle";
import OverrideIndicator, { OverrideMetadata } from "./OverrideIndicator";
import RevertButton from "./RevertButton";

// ==================== TYPES ====================

export interface ItemListProps {
  items: ItemData[];
  sectionType: string;
  onItemVisibilityToggle: (canonicalId: string) => void;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  onRevertItem: (canonicalId: string) => void;
  onNavigateToProfile: (canonicalId: string) => void;
  disabled?: boolean;
}

// ==================== ITEM COMPONENT ====================

interface ItemComponentProps {
  item: ItemData;
  sectionType: string;
  onItemVisibilityToggle: (canonicalId: string) => void;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  onRevertItem: (canonicalId: string) => void;
  onNavigateToProfile: (canonicalId: string) => void;
  disabled?: boolean;
}

const ItemComponent: React.FC<ItemComponentProps> = React.memo(({
  item,
  sectionType,
  onItemVisibilityToggle,
  onFieldVisibilityToggle,
  onRevertItem,
  onNavigateToProfile,
  disabled,
}) => {
  const [expanded, setExpanded] = React.useState(false);

  const handleToggleExpand = () => {
    setExpanded(!expanded);
  };

  // Get display title - use displayName if available, otherwise fallback to data extraction
  const getItemTitle = (): string => {
    if (item.displayName) {
      return item.displayName;
    }
    
    const data = item.data;
    
    switch (sectionType) {
      case "experience":
        return `${data.job_title || "Untitled"} at ${data.company_name || "Unknown Company"}`;
      case "education":
        return `${data.degree_name || "Degree"} at ${data.institution_name || "Unknown Institution"}`;
      case "projects":
        return data.project_name as string || "Untitled Project";
      case "certifications":
        return data.name as string || "Untitled Certification";
      case "awards":
        return data.title as string || "Untitled Award";
      case "publications":
        return data.title as string || "Untitled Publication";
      case "volunteer_experience":
        return `${data.role || "Role"} at ${data.organization || "Unknown Organization"}`;
      case "languages":
        return data.language as string || "Language";
      case "skills":
        return data.skill_name as string || "Skill";
      case "about_me":
        return `${data.name || ""} ${data.lastName || ""}`.trim() || "Personal Details";
      case "summary":
        return "Summary";
      default:
        return "Item";
    }
  };

  const getItemSubtitle = (): string => {
    const data = item.data;
    
    switch (sectionType) {
      case "experience":
      case "education":
      case "volunteer_experience":
        const startDate = data.start_date as string;
        const endDate = data.end_date as string;
        if (startDate || endDate) {
          return `${startDate || "?"} - ${endDate || "Present"}`;
        }
        return "";
      case "certifications":
        return data.issuing_organization as string || "";
      case "publications":
        return data.publisher as string || "";
      default:
        return "";
    }
  };

  return (
    <Box sx={{ mb: 0.5 }}>
      <ListItem
        sx={{
          bgcolor: "background.default",
          borderRadius: 1,
          border: 1,
          borderColor: "divider",
          "&:hover": {
            bgcolor: "action.hover",
          },
          pl: 1,
        }}
      >
        {/* Drag Handle */}
        <IconButton
          size="small"
          sx={{ cursor: "grab", mr: 0.5 }}
          disabled={disabled}
        >
          <DragIndicatorIcon fontSize="small" />
        </IconButton>

        {/* Expand/Collapse (only if has fields or children) */}
        {((item.fields && item.fields.length > 0) || (item.children && item.children.length > 0)) && (
          <IconButton
            size="small"
            onClick={handleToggleExpand}
            sx={{ mr: 0.5 }}
          >
            {expanded ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
          </IconButton>
        )}

        {/* Item Info */}
        <ListItemText
          primary={
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography variant="body2">
                {getItemTitle()}
                {!item.visible && (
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
              {item.hasOverride && (
                <OverrideIndicator metadata={item.overrideMetadata} />
              )}
            </Box>
          }
          secondary={
            getItemSubtitle() && (
              <Typography variant="caption" color="text.secondary">
                {getItemSubtitle()}
              </Typography>
            )
          }
        />

        {/* Visibility Toggle */}
        <VisibilityToggle
          visible={item.visible}
          onToggle={() => onItemVisibilityToggle(item.canonical_id)}
          disabled={disabled}
          tooltipVisible="Hide item"
          tooltipHidden="Show item"
        />

        {/* Revert Item Button (only show if has override) */}
        {item.hasOverride && (
          <RevertButton
            onRevert={() => onRevertItem(item.canonical_id)}
            disabled={disabled}
            tooltip="Revert this item to profile data"
            variant="icon"
            size="small"
          />
        )}

        {/* Link to Profile Button */}
        <Tooltip title="Edit in profile">
          <span>
            <IconButton
              onClick={(e) => {
                e.stopPropagation();
                onNavigateToProfile(item.canonical_id);
              }}
              disabled={disabled}
              size="small"
              aria-label="Edit in profile"
            >
              <OpenInNewIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </ListItem>

      {/* Fields List */}
      {item.fields && item.fields.length > 0 && (
        <Collapse in={expanded} timeout="auto" unmountOnExit>
          <Box sx={{ pl: 3, pt: 0.5 }}>
            <FieldList
              fields={item.fields}
              canonicalId={item.canonical_id}
              onFieldVisibilityToggle={onFieldVisibilityToggle}
              disabled={disabled}
            />
          </Box>
        </Collapse>
      )}

      {/* Nested Children (for skills categories/skills) */}
      {item.children && item.children.length > 0 && (
        <Collapse in={expanded} timeout="auto" unmountOnExit>
          <Box sx={{ pl: item.nestedLevel === 1 ? 3 : 5, pt: 0.5 }}>
            <List sx={{ width: "100%", p: 0 }}>
              {item.children.map((childItem) => (
                <ItemComponent
                  key={childItem.canonical_id}
                  item={childItem}
                  sectionType={sectionType}
                  onItemVisibilityToggle={onItemVisibilityToggle}
                  onFieldVisibilityToggle={onFieldVisibilityToggle}
                  onRevertItem={onRevertItem}
                  onNavigateToProfile={onNavigateToProfile}
                  disabled={disabled}
                />
              ))}
            </List>
          </Box>
        </Collapse>
      )}
    </Box>
  );
});

ItemComponent.displayName = "ItemComponent";

// ==================== MAIN COMPONENT ====================

const ItemList: React.FC<ItemListProps> = React.memo(({
  items,
  sectionType,
  onItemVisibilityToggle,
  onFieldVisibilityToggle,
  onRevertItem,
  onNavigateToProfile,
  disabled,
}) => {
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No items
      </Typography>
    );
  }

  return (
    <List sx={{ width: "100%", p: 0 }}>
      {items.map((item) => (
        <ItemComponent
          key={item.canonical_id}
          item={item}
          sectionType={sectionType}
          onItemVisibilityToggle={onItemVisibilityToggle}
          onFieldVisibilityToggle={onFieldVisibilityToggle}
          onRevertItem={onRevertItem}
          onNavigateToProfile={onNavigateToProfile}
          disabled={disabled}
        />
      ))}
    </List>
  );
});

ItemList.displayName = "ItemList";

export default ItemList;
