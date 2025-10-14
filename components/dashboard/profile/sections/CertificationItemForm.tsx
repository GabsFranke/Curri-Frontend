import React from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TextField, Grid, Box, useTheme } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import { CertificationItem } from "@/store/profileSlices/types";
import FormActionButtons, {
  FormActionButton,
} from "../shared/FormActionButtons";
import {
  certificationItemSchema,
  CertificationItemFormData,
} from "@/lib/validation/schemas/certificationSchema";

interface CertificationItemFormProps {
  initialData?: Partial<CertificationItem> | null;
  onSave: (data: CertificationItemFormData) => void;
  onCancel: () => void;
  isSaving: boolean;
}

const CertificationItemForm: React.FC<CertificationItemFormProps> = ({
  initialData,
  onSave,
  onCancel,
  isSaving,
}) => {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CertificationItemFormData>({
    resolver: zodResolver(certificationItemSchema),
    defaultValues: {
      id: initialData?.id || undefined,
      name: initialData?.name || "",
      issuing_organization: initialData?.issuing_organization || "",
      issue_date: initialData?.issue_date || null,
      expiration_date: initialData?.expiration_date || null,
      credential_id: initialData?.credential_id || "",
      credential_url: initialData?.credential_url || "",
    },
  });

  const handleFormSubmit: SubmitHandler<CertificationItemFormData> = (data) => {
    onSave(data);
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
      onClick: handleSubmit(handleFormSubmit),
      variant: "contained",
      color: "primary",
      isLoading: isSaving,
      type: "submit",
    },
  ];

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box
        component="form"
        onSubmit={handleSubmit(handleFormSubmit)}
        noValidate
        sx={{ mt: 1 }}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  required
                  fullWidth
                  label="Certification Name"
                  autoFocus
                  error={!!errors.name}
                  helperText={errors.name?.message}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Controller
              name="issuing_organization"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  required
                  fullWidth
                  label="Issuing Organization"
                  error={!!errors.issuing_organization}
                  helperText={errors.issuing_organization?.message}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Controller
              name="issue_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Issue Date"
                  value={field.value ? dayjs(field.value) : null}
                  onChange={(date) =>
                    field.onChange(date ? date.format("YYYY-MM-DD") : null)
                  }
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      required: false,
                      error: !!errors.issue_date,
                      helperText: errors.issue_date?.message,
                      sx: {
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      },
                    },
                  }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Controller
              name="expiration_date"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Expiration Date (Optional)"
                  value={field.value ? dayjs(field.value) : null}
                  onChange={(date) =>
                    field.onChange(date ? date.format("YYYY-MM-DD") : null)
                  }
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      error: !!errors.expiration_date,
                      helperText: errors.expiration_date?.message,
                      sx: {
                        "& .MuiOutlinedInput-root": {
                          borderRadius: theme.shape.borderRadius,
                        },
                      },
                    },
                  }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Controller
              name="credential_id"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Credential ID (Optional)"
                  error={!!errors.credential_id}
                  helperText={errors.credential_id?.message}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Controller
              name="credential_url"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Credential URL (Optional)"
                  type="url"
                  error={!!errors.credential_url}
                  helperText={errors.credential_url?.message}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: theme.shape.borderRadius,
                    },
                  }}
                />
              )}
            />
          </Grid>
        </Grid>
        <FormActionButtons buttons={formButtons} />
      </Box>
    </LocalizationProvider>
  );
};

export default CertificationItemForm;
