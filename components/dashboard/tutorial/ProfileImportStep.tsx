import React, { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  LinearProgress,
  Collapse,
  Alert,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUploadOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';

interface ProfileImportStepProps {
  onUploadStart: (file: File) => void;
  onUploadError?: (error: Error) => void;
  isUploading: boolean;
  hasProfile: boolean;
  hasCredits: boolean;
  isCheckingProfile?: boolean;
}

const ProfileImportStep: React.FC<ProfileImportStepProps> = ({
  onUploadStart,
  isUploading,
  hasProfile,
  hasCredits,
  isCheckingProfile = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [showLinkedInInstructions, setShowLinkedInInstructions] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateFile = (file: File): boolean => {
    const validTypes = ['application/pdf'];
    const maxSize = 2 * 1024 * 1024; // 2MB

    if (!validTypes.includes(file.type)) {
      setError('Please upload a PDF file');
      return false;
    }

    if (file.size > maxSize) {
      setError('File size must be less than 2MB');
      return false;
    }

    setError(null);
    return true;
  };

  const handleFileSelect = useCallback(
    (file: File) => {
      if (validateFile(file)) {
        onUploadStart(file);
      }
    },
    [onUploadStart]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect]
  );

  const dropzoneDisabled = !hasCredits || isCheckingProfile;

  return (
    <>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        {hasProfile ? "Enhance Your Profile" : "Import Your Profile"}
      </Typography>

      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {hasProfile 
          ? "Import another CV to add more experience, or continue to explore the platform."
          : "Upload your existing CV or resume to get started quickly, or skip to build your profile manually."
        }
      </Typography>

      {/* File upload dropzone */}
      <Box
        onDrop={dropzoneDisabled ? undefined : handleDrop}
        onDragOver={dropzoneDisabled ? undefined : handleDragOver}
        onDragLeave={dropzoneDisabled ? undefined : handleDragLeave}
        sx={(theme) => ({
          border: 1,
          borderStyle: 'dashed',
          borderColor: isDragging ? 'primary.main' : 'divider',
          borderRadius: `${theme.tokens.radius.lg}px`,
          p: 3,
          textAlign: 'center',
          bgcolor: isDragging ? 'primary.soft' : 'background.default',
          transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          cursor: isUploading || dropzoneDisabled ? 'not-allowed' : 'pointer',
          opacity: dropzoneDisabled ? 0.5 : 1,
          minHeight: 160,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.5,
        })}
        onClick={() => {
          if (!isUploading && hasCredits && !isCheckingProfile) {
            document.getElementById('file-input')?.click();
          }
        }}
      >
        <input
          id="file-input"
          type="file"
          accept=".pdf"
          onChange={handleFileInput}
          style={{ display: 'none' }}
          disabled={isUploading || dropzoneDisabled}
        />

        <CloudUploadIcon sx={{ color: 'text.secondary', mb: 1 }} />

        {isUploading ? (
          <>
            <Typography variant="body2">Uploading...</Typography>
            <LinearProgress sx={{ width: '100%', maxWidth: 300, mt: 1 }} />
          </>
        ) : isCheckingProfile ? (
          <>
            <Typography variant="body2">Checking profile...</Typography>
            <LinearProgress sx={{ width: '100%', maxWidth: 300, mt: 1 }} />
          </>
        ) : !hasCredits ? (
          <>
            <Typography variant="body2">Credits required to import</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Go back to get credits or skip to continue
            </Typography>
          </>
        ) : (
          <>
            <Typography variant="body2">Drag and drop your file here</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              or click to browse
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
                mt: 1
              }}>
              Supported format: PDF (max 2MB)
            </Typography>
          </>
        )}
      </Box>

      {/* Error message */}
      {error && <Alert severity="error">{error}</Alert>}

      {/* LinkedIn instructions */}
      <Box>
        <Button
          onClick={() => setShowLinkedInInstructions(!showLinkedInInstructions)}
          aria-expanded={showLinkedInInstructions}
          endIcon={
            showLinkedInInstructions ? <ExpandLessIcon /> : <ExpandMoreIcon />
          }
          color="inherit"
          size="small"
          sx={{ width: '100%', justifyContent: 'space-between' }}
        >
          How to download from LinkedIn
        </Button>

        <Collapse in={showLinkedInInstructions}>
          <Box
            sx={(theme) => ({
              mt: 1,
              p: 2,
              bgcolor: 'background.default',
              borderRadius: `${theme.tokens.radius.md}px`,
              border: 1,
              borderColor: 'divider',
            })}
          >
            <Typography
              variant="body2"
              component="ol"
              sx={{ pl: 2.5, m: 0, '& li:not(:last-child)': { mb: 1 } }}
            >
              <li>Go to your LinkedIn profile</li>
              <li>Click the &quot;More&quot; button below your profile picture</li>
              <li>Select &quot;Save to PDF&quot;</li>
              <li>Download the PDF and upload it here</li>
            </Typography>
          </Box>
        </Collapse>
      </Box>
    </>
  );
};

export default ProfileImportStep;
