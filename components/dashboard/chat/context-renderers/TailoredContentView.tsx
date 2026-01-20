import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { formatLabel } from '@/lib/chat/formatUtils';
import { isTailoredContentData } from '@/lib/chat/typeGuards';

interface TailoredContentViewProps {
  data: unknown;
}

const DataRow = ({ label, value }: { label: string; value: string }) => {
  const theme = useTheme();
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
      <Typography
        variant="caption"
        sx={{
          fontWeight: 600,
          color: theme.palette.text.primary,
          minWidth: '70px',
          fontSize: '0.6875rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary, flex: 1 }}>
        {value}
      </Typography>
    </Box>
  );
};

export function TailoredContentView({ data }: TailoredContentViewProps) {
  const theme = useTheme();
  
  if (!isTailoredContentData(data)) {
    return (
      <Typography variant="body2" color="error">
        Invalid tailored content data
      </Typography>
    );
  }
  
  const contentData = data;

  return (
    <Stack spacing={1.5}>
      <DataRow label="CV Title" value={contentData.cv_title} />
      <DataRow label="Role" value={contentData.target_role} />

      {contentData.sections?.length > 0 && (() => {
        // Group sections by section_key and count items
        const sectionCounts = contentData.sections.reduce((acc, section) => {
          const key = section.section_key;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        return (
          <Box>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 600,
                color: theme.palette.text.primary,
                fontSize: '0.6875rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                mb: 0.75,
                display: 'block',
              }}
            >
              Sections ({Object.keys(sectionCounts).length})
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {Object.entries(sectionCounts).map(([sectionKey, count]) => (
                <Chip
                  key={sectionKey}
                  label={`${formatLabel(sectionKey)}${count > 1 ? ` (${count})` : ''}`}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.6875rem',
                    fontWeight: 500,
                    backgroundColor: alpha(theme.palette.success.main, 0.1),
                    color: theme.palette.success.main,
                    border: `1px solid ${alpha(theme.palette.success.main, 0.2)}`,
                  }}
                />
              ))}
            </Box>
          </Box>
        );
      })()}

      {contentData.tailoring_notes && (
        <Box
          sx={{
            p: 1,
            borderRadius: 1,
            backgroundColor: alpha(theme.palette.info.main, 0.05),
            border: `1px solid ${alpha(theme.palette.info.main, 0.1)}`,
          }}
        >
          <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary, fontStyle: 'italic' }}>
            {contentData.tailoring_notes}
          </Typography>
        </Box>
      )}
    </Stack>
  );
}
