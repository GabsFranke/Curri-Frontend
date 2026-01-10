import { Box, Typography, Stack, Chip } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import { formatLabel } from '@/lib/chat/formatUtils';
import { isTailoredProfileData } from '@/lib/chat/typeGuards';

interface TailoredProfileDataViewProps {
  data: unknown;
}

export function TailoredProfileDataView({ data }: TailoredProfileDataViewProps) {
  const theme = useTheme();
  
  if (!isTailoredProfileData(data)) {
    return (
      <Typography variant="body2" color="error">
        Invalid tailored profile data
      </Typography>
    );
  }
  
  const profileData = data;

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

      {profileData.items?.map((item, index) => (
        <Box
          key={item.canonical_id || `item-${profileData.section_type}-${index}`}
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
                {item.highlights?.map((highlight, highlightIndex) => (
                  <Box
                    key={`${highlight.substring(0, 50)}-${highlightIndex}`}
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
      ))}
    </Stack>
  );
}
