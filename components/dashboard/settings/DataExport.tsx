'use client';

import { useState } from 'react';
import { Box, Button, Typography, Alert } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { useApiClient } from '@/hooks/useApiClient';

export default function DataExport() {
  const { exportUserData } = useApiClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await exportUserData();
      
      // Create a blob and download
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `curri-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error exporting data:', err);
      setError('Failed to export data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={600} gutterBottom>
        Export Your Data
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Download all your data including profile, CVs, and chat history in JSON format (GDPR compliance).
      </Typography>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Button
        variant="outlined"
        startIcon={<DownloadIcon />}
        onClick={handleExport}
        disabled={loading}
      >
        {loading ? 'Exporting...' : 'Export My Data'}
      </Button>
    </Box>
  );
}
