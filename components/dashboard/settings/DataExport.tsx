'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Alert } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { useApiClient } from '@/hooks/useApiClient';
import { SettingRow } from '@/components/ui/SettingsSection';

export default function DataExport() {
  const t = useTranslations('app.settings.dataExport');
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
      setError(t('failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SettingRow
      title={t('title')}
      description={t('description')}
      control={
        <Button
          variant="outlined"
          size="small"
          startIcon={<DownloadIcon />}
          onClick={handleExport}
          disabled={loading}
        >
          {loading ? t('exporting') : t('export')}
        </Button>
      }
    >
      {error && <Alert severity="error">{error}</Alert>}
    </SettingRow>
  );
}
