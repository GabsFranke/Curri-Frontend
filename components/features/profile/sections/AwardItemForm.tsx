import React, { useState, useEffect } from "react";
import {
  Box,
  TextField,
  Grid,
  Card,
  CardContent,
  InputAdornment,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs, { Dayjs } from "dayjs";
import {
  AwardItem,
  CreateAwardDto,
  UpdateAwardDto,
} from "@/store/profileSlices/types";
import HighlightsManager from "../shared/HighlightsManager";
import FormActionButtons, {
  FormActionButton,
} from "../shared/FormActionButtons";
import FormSubSection from "../shared/FormSubSection"; // Corrected: Default import
import { MetadataEditor } from "../shared/MetadataEditor"; // Added MetadataEditor
import logger from "@/lib/logger";

// Icons
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import DescriptionIcon from "@mui/icons-material/Description";
import StarIcon from "@mui/icons-material/Star";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import DataObjectIcon from "@mui/icons-material/DataObject"; // Corrected Icon import

interface AwardItemFormProps {
  initialData?: AwardItem | null;
  onSubmit: (data: CreateAwardDto | UpdateAwardDto) => Promise<void>;
  onCancel: () => void;
  isEditMode: boolean;
  isSubmitting?: boolean;
}

const AwardItemForm: React.FC<AwardItemFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  isEditMode,
  isSubmitting = false,
}) => {
  const [title, setTitle] = useState("");
  const [awarder, setAwarder] = useState("");
  const [date, setDate] = useState<Dayjs | null>(null);
  const [description, setDescription] = useState("");
  const [highlights, setHighlights] = useState<string[]>([]);
  const [metadata, setMetadata] = useState<Record<string, unknown>>({});

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || "");
      setAwarder(initialData.awarder || "");
      setDate(initialData.date ? dayjs(initialData.date) : null);
      setDescription(initialData.description || "");
      setHighlights(initialData.highlights || []);
      setMetadata((initialData.metadata as Record<string, unknown>) || {});
    } else {
      setTitle("");
      setAwarder("");
      setDate(null);
      setDescription("");
      setHighlights([]);
      setMetadata({});
    }
  }, [initialData]);

  const validate = (): boolean => {
    const newErrors: { [key: string]: string } = {};
    if (!title.trim()) {
      newErrors.title = "Title is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate() || isSubmitting) {
      logger.warn("Award form validation failed or already submitting", errors);
      return;
    }

    const commonData = {
      title: title.trim(),
      awarder: awarder.trim() || null,
      date: date ? date.format("YYYY-MM-DD") : null,
      description: description.trim() || null,
      highlights: highlights.filter((h) => h.trim() !== ""),
      metadata: metadata,
    };

    let formData: CreateAwardDto | UpdateAwardDto;
    if (isEditMode && initialData) {
      formData = { ...commonData } as UpdateAwardDto;
    } else {
      formData = commonData as CreateAwardDto;
    }

    logger.info("Submitting award form data:", formData);
    await onSubmit(formData);
  };

  const formButtons: FormActionButton[] = [
    {
      id: "cancel-award",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      color: "secondary",
      startIcon: <CancelIcon />,
      disabled: isSubmitting,
    },
    {
      id: "save-award",
      label: isEditMode ? "Save Changes" : "Add Award",
      onClick: handleSubmit,
      variant: "contained",
      color: "primary",
      type: "submit",
      startIcon: <SaveIcon />,
      isLoading: isSubmitting,
      disabled: isSubmitting,
    },
  ];

  return (
    <Card
      elevation={0}
      sx={{ borderRadius: 0, boxShadow: "none", overflow: "visible" }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <FormSubSection title="Award Details" icon={EmojiEventsIcon}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  name="title"
                  required
                  fullWidth
                  label="Award Title / Name"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  error={!!errors.title}
                  helperText={errors.title}
                  disabled={isSubmitting}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  name="awarder"
                  fullWidth
                  label="Awarder / Issuing Organization"
                  value={awarder}
                  onChange={(e) => setAwarder(e.target.value)}
                  disabled={isSubmitting}
                  variant="outlined"
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <DatePicker
                  label="Date Received"
                  value={date}
                  onChange={(newDate) => setDate(newDate)}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      name: "date",
                      variant: "outlined",
                      sx: { "& .MuiOutlinedInput-root": { borderRadius: 2 } },
                      InputProps: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <CalendarTodayIcon color="action" />
                          </InputAdornment>
                        ),
                      },
                      helperText: errors.date || "Optional",
                      error: !!errors.date,
                    },
                  }}
                  disabled={isSubmitting}
                />
              </Grid>
            </Grid>
          </FormSubSection>

          <FormSubSection title="Description" icon={DescriptionIcon}>
            <TextField
              name="description"
              fullWidth
              label="Description (Optional)"
              multiline
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              variant="outlined"
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
              placeholder="Provide more details about the award or honor..."
            />
          </FormSubSection>

          <FormSubSection title="Highlights" icon={StarIcon}>
            <HighlightsManager
              highlights={highlights}
              onHighlightsChange={setHighlights}
              disabled={isSubmitting}
            />
          </FormSubSection>

          <FormSubSection
            title="Additional Facts / Metadata"
            icon={DataObjectIcon}
            noDivider
          >
            <MetadataEditor initialData={metadata} onDataChange={setMetadata} />
          </FormSubSection>

          <FormActionButtons
            buttons={formButtons}
            showTopBorder
            sx={{ mt: 4 }}
          />
        </Box>
      </CardContent>
    </Card>
  );
};

export default AwardItemForm;
