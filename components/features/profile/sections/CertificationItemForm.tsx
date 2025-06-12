import React, { useState, useEffect, useCallback } from "react"; // Added useCallback
import { TextField, Grid, Box } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import { CertificationItem } from "@/store/profileSlices/types";
import FormActionButtons, {
  FormActionButton,
} from "../shared/FormActionButtons";

interface CertificationItemFormProps {
  initialData?: Partial<CertificationItem> | null;
  onSave: (data: Partial<CertificationItem>) => void;
  onCancel: () => void;
  isSaving: boolean;
}

const CertificationItemForm: React.FC<CertificationItemFormProps> = ({
  initialData,
  onSave,
  onCancel,
  isSaving,
}) => {
  const getInitialFormData = useCallback((): Partial<CertificationItem> => {
    const defaults: Partial<CertificationItem> = {
      name: "",
      issuingOrganization: "",
      issueDate: null, // Stored as string | null
      expirationDate: null, // Stored as string | null
      credentialId: "",
      credentialUrl: "",
    };
    if (initialData) {
      // Ensure dates from initialData are strings if they are Dayjs objects
      const processedInitialData = { ...initialData };
      if (
        processedInitialData.issueDate &&
        typeof processedInitialData.issueDate !== "string"
      ) {
        processedInitialData.issueDate = dayjs(
          processedInitialData.issueDate
        ).toISOString();
      }
      if (
        processedInitialData.expirationDate &&
        typeof processedInitialData.expirationDate !== "string"
      ) {
        processedInitialData.expirationDate = dayjs(
          processedInitialData.expirationDate
        ).toISOString();
      }
      return { ...defaults, ...processedInitialData };
    }
    return defaults;
  }, [initialData]); // Added initialData as a dependency for useCallback

  const [formData, setFormData] =
    useState<Partial<CertificationItem>>(getInitialFormData);

  // useEffect to update formData when initialData changes
  useEffect(() => {
    // getInitialFormData is now memoized and will only change if initialData changes.
    setFormData(getInitialFormData());
  }, [getInitialFormData]); // Use the memoized getInitialFormData as a dependency

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleDateChange = (
    name: keyof CertificationItem,
    date: dayjs.Dayjs | null
  ) => {
    setFormData((prev) => ({
      ...prev,
      [name]: date ? date.toISOString() : null,
    }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    // Convert Dayjs objects back to ISO strings before saving if they aren't already
    const dataToSave = {
      ...formData,
      issueDate: formData.issueDate
        ? dayjs(formData.issueDate).toISOString()
        : null,
      expirationDate: formData.expirationDate
        ? dayjs(formData.expirationDate).toISOString()
        : null,
    };
    onSave(dataToSave);
  };

  const formButtons: FormActionButton[] = [
    {
      id: "cancel",
      label: "Cancel",
      onClick: onCancel,
      variant: "outlined",
      color: "secondary",
      disabled: isSaving,
    },
    {
      id: "save",
      label: initialData?.id ? "Save Changes" : "Add Certification",
      onClick: handleSubmit, // Or pass handleSubmit directly if it doesn't need event
      variant: "contained",
      color: "primary",
      isLoading: isSaving,
      type: "submit", // Make this the submit button
    },
  ];

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 1 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <TextField
              required
              fullWidth
              id="name"
              label="Certification Name"
              name="name"
              value={formData.name || ""}
              onChange={handleChange}
              autoFocus
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField
              required
              fullWidth
              id="issuingOrganization"
              label="Issuing Organization"
              name="issuingOrganization"
              value={formData.issuingOrganization || ""}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <DatePicker
              label="Issue Date"
              value={formData.issueDate ? dayjs(formData.issueDate) : null}
              onChange={(date) => handleDateChange("issueDate", date)}
              slotProps={{ textField: { fullWidth: true, required: false } }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <DatePicker
              label="Expiration Date (Optional)"
              value={
                formData.expirationDate ? dayjs(formData.expirationDate) : null
              }
              onChange={(date) => handleDateChange("expirationDate", date)}
              slotProps={{ textField: { fullWidth: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              id="credentialId"
              label="Credential ID (Optional)"
              name="credentialId"
              value={formData.credentialId || ""}
              onChange={handleChange}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              id="credentialUrl"
              label="Credential URL (Optional)"
              name="credentialUrl"
              type="url"
              value={formData.credentialUrl || ""}
              onChange={handleChange}
            />
          </Grid>
        </Grid>
        <FormActionButtons buttons={formButtons} />
      </Box>
    </LocalizationProvider>
  );
};

export default CertificationItemForm;
