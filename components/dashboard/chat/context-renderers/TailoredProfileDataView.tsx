import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';

interface TailoredProfileDataViewProps {
  data: unknown;
}

interface TailoredProfileItem {
  enhanced_description?: string;
  highlights?: string[];
  enhancement_notes?: string;
}

interface TailoredProfileData {
  section_type: string;
  items: TailoredProfileItem[];
}

function formatLabel(text: string): string {
  return text
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function TailoredProfileDataView({ data }: TailoredProfileDataViewProps) {
  const theme = useTheme();
  const profileData = data as TailoredProfileData;

  return (
    <Stack spacing={1.5}>
      <Chip
        label={formatLabel(profileData.section_type)}
        size="small"
        sx={{
          height: 20,
          fontSize: '0.6875rem',
          fontWeight: 600,
          alignSelf: 'flex-start',
          backgroundColor: alpha(theme.palette.success.main, 0.1),
          color: theme.palette.success.main,
          border: `1px solid ${alpha(theme.palette.success.main, 0.2)}`,
        }}
      />

      {profileData.items?.map((item, idx) => (
        <Box
          key={idx}
          sx={{
            p: 1.5,
            borderRadius: 1,
            backgroundColor: alpha(theme.palette.background.default, 0.5),
            border: `1px solid ${theme.palette.divider}`,
          }}
        >
          {item.enhanced_description && (
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.8125rem',
                color: theme.palette.text.secondary,
                lineHeight: 1.5,
                mb: item.highlights?.length ? 1.5 : 0,
              }}
            >
              {item.enhanced_description}
            </Typography>
          )}

          {item.highlights && item.highlights.length > 0 && (
            <Box>
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color: theme.palette.text.primary,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  fontSize: '0.6875rem',
                  mb: 0.75,
                  display: 'block',
                }}
              >
                Highlights
              </Typography>
              <Stack spacing={0.5}>
                {item.highlights?.map((highlight, hIdx) => (
                  <Box
                    key={hIdx}
                    sx={{
                      display: 'flex',
                      gap: 1,
                      alignItems: 'flex-start',
                    }}
                  >
                    <Box
                      sx={{
                        width: 4,
                        height: 4,
                        borderRadius: '50%',
                        backgroundColor: theme.palette.primary.main,
                        mt: 0.75,
                        flexShrink: 0,
                      }}
                    />
                    <Typography
                      variant="body2"
                      sx={{
                        fontSize: '0.8125rem',
                        color: theme.palette.text.secondary,
                        lineHeight: 1.5,
                        flex: 1,
                      }}
                    >
                      {highlight}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
          )}

          {item.enhancement_notes && (
            <Box
              sx={{
                mt: 1.5,
                pt: 1.5,
                borderTop: `1px solid ${theme.palette.divider}`,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.75rem',
                  color: theme.palette.text.disabled,
                  fontStyle: 'italic',
                }}
              >
                {item.enhancement_notes}
              </Typography>
            </Box>
          )}
        </Box>
      )) || null}
    </Stack>
  );
}
