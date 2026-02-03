import React, { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  LinearProgress,
  Collapse,
  Alert,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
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
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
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

  return (
    <Box sx={{ py: isMobile ? 1 : 2 }}>
      <Typography
        variant={isMobile ? 'h6' : 'h5'}
        sx={{ mb: isMobile ? 1.5 : 2, fontWeight: 600, textAlign: 'center' }}
      >
        {hasProfile ? "Enhance Your Profile" : "Import Your Profile"}
      </Typography>

      <Typography
        variant="body2"
        color="text.secondary"
        sx={{
          mb: isMobile ? 2 : 3,
          textAlign: 'center',
          fontSize: isMobile ? '0.875rem' : '1rem',
        }}
      >
        {hasProfile 
          ? "Import another CV to add more experience, or continue to explore the platform."
          : "Upload your existing CV or resume to get started quickly, or skip to build your profile manually."
        }
      </Typography>

      {/* File upload dropzone */}
      <Box
        onDrop={!hasCredits || isCheckingProfile ? undefined : handleDrop}
        onDragOver={!hasCredits || isCheckingProfile ? undefined : handleDragOver}
        onDragLeave={!hasCredits || isCheckingProfile ? undefined : handleDragLeave}
        sx={{
          border: `2px dashed ${
            isDragging ? theme.palette.primary.main : theme.palette.divider
          }`,
          borderRadius: 2,
          p: isMobile ? 3 : 4,
          textAlign: 'center',
          backgroundColor: isDragging
            ? theme.palette.primary.main + '08'
            : theme.palette.background.default,
          transition: 'all 0.2s ease-in-out',
          cursor: isUploading || !hasCredits || isCheckingProfile ? 'not-allowed' : 'pointer',
          opacity: !hasCredits || isCheckingProfile ? 0.5 : 1,
          // Touch-friendly spacing
          minHeight: isMobile ? 180 : 200,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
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
          disabled={isUploading || !hasCredits || isCheckingProfile}
        />

        <CloudUploadIcon
          sx={{
            fontSize: isMobile ? 48 : 64,
            color: theme.palette.primary.main,
            mb: isMobile ? 1.5 : 2,
          }}
        />

        {isUploading ? (
          <>
            <Typography variant="body1" sx={{ mb: 2 }}>
              Uploading...
            </Typography>
            <LinearProgress sx={{ width: '100%', maxWidth: 300 }} />
          </>
        ) : isCheckingProfile ? (
          <>
            <Typography variant="body1" sx={{ mb: 2 }}>
              Checking profile...
            </Typography>
            <LinearProgress sx={{ width: '100%', maxWidth: 300 }} />
          </>
        ) : !hasCredits ? (
          <>
            <Typography
              variant="body1"
              sx={{ mb: 1, fontSize: isMobile ? '0.875rem' : '1rem' }}
            >
              Credits required to import
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontSize: isMobile ? '0.75rem' : '0.875rem' }}
            >
              Go back to get credits or skip to continue
            </Typography>
          </>
        ) : (
          <>
            <Typography
              variant="body1"
              sx={{ mb: 1, fontSize: isMobile ? '0.875rem' : '1rem' }}
            >
              Drag and drop your file here
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontSize: isMobile ? '0.75rem' : '0.875rem' }}
            >
              or click to browse
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ mt: 1.5, fontSize: isMobile ? '0.7rem' : '0.75rem' }}
            >
              Supported format: PDF (max 2MB)
            </Typography>
          </>
        )}
      </Box>

      {/* Error message */}
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}

      {/* LinkedIn instructions */}
      <Box sx={{ mt: isMobile ? 2 : 3 }}>
        <Button
          onClick={() => setShowLinkedInInstructions(!showLinkedInInstructions)}
          endIcon={
            showLinkedInInstructions ? <ExpandLessIcon /> : <ExpandMoreIcon />
          }
          sx={{
            width: '100%',
            justifyContent: 'space-between',
            textTransform: 'none',
            // Touch-friendly button height
            minHeight: isMobile ? 48 : 40,
          }}
        >
          How to download from LinkedIn
        </Button>

        <Collapse in={showLinkedInInstructions}>
          <Box
            sx={{
              mt: 1.5,
              p: isMobile ? 1.5 : 2,
              backgroundColor: theme.palette.background.default,
              borderRadius: 1,
              border: `1px solid ${theme.palette.divider}`,
            }}
          >
            <Typography
              variant="body2"
              component="ol"
              sx={{
                pl: isMobile ? 2 : 2.5,
                m: 0,
                '& li': {
                  mb: 1,
                  fontSize: isMobile ? '0.8rem' : '0.875rem',
                },
              }}
            >
              <li>Go to your LinkedIn profile</li>
              <li>Click the &quot;More&quot; button below your profile picture</li>
              <li>Select &quot;Save to PDF&quot;</li>
              <li>Download the PDF and upload it here</li>
            </Typography>
          </Box>
        </Collapse>
      </Box>
    </Box>
  );
};

export default ProfileImportStep;
