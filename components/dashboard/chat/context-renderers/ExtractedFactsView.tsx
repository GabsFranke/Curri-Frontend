import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { ExtractedFactsData } from '@/types/context-gathering.types';

interface ExtractedFactsViewProps {
  data: unknown;
}

function formatLabel(text: string): string {
  return text
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function ExtractedFactsView({ data }: ExtractedFactsViewProps) {
  const theme = useTheme();
  const factsData = data as ExtractedFactsData;

  return (
    <Stack spacing={1.5}>
      <Chip
        label={formatLabel(factsData.section_type)}
        size="small"
        sx={{
          height: 20,
          fontSize: '0.6875rem',
          fontWeight: 600,
          alignSelf: 'flex-start',
          backgroundColor: alpha(theme.palette.info.main, 0.1),
          color: theme.palette.info.main,
          border: `1px solid ${alpha(theme.palette.info.main, 0.2)}`,
        }}
      />

      {factsData.items.map((item, idx) => (
        <Box
          key={idx}
          sx={{
            p: 1.5,
            borderRadius: 1,
            backgroundColor: alpha(theme.palette.background.default, 0.5),
            border: `1px solid ${theme.palette.divider}`,
          }}
        >
          {item.facts?.map((factCategory, fIdx) => (
            <Box key={fIdx} sx={{ mb: fIdx < (item.facts?.length || 0) - 1 ? 1.5 : 0 }}>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color: theme.palette.text.primary,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  fontSize: '0.6875rem',
                  mb: 0.5,
                  display: 'block',
                }}
              >
                {formatLabel(factCategory.category)}
              </Typography>

              {factCategory.items && (
                <Typography
                  variant="body2"
                  sx={{
                    fontSize: '0.8125rem',
                    color: theme.palette.text.secondary,
                    lineHeight: 1.5,
                  }}
                >
                  {factCategory.items.join(', ')}
                </Typography>
              )}

              {factCategory.structured_items && (
                <Stack spacing={0.25} sx={{ mt: 0.5 }}>
                  {factCategory.structured_items.map((si, siIdx) => (
                    <Typography
                      key={siIdx}
                      variant="body2"
                      sx={{
                        fontSize: '0.8125rem',
                        color: theme.palette.text.secondary,
                        lineHeight: 1.5,
                      }}
                    >
                      <Box component="span" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                        {formatLabel(si.key)}:
                      </Box>{' '}
                      {si.value}
                    </Typography>
                  ))}
                </Stack>
              )}
            </Box>
          )) || null}
        </Box>
      ))}
    </Stack>
  );
}
