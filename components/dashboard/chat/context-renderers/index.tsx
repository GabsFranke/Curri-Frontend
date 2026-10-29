import Box from '@mui/material/Box';
import { ExtractedFactsView } from './ExtractedFactsView';
import { JobAnalysisView } from './JobAnalysisView';
import { DesignSpecView } from './DesignSpecView';
import { TailoredContentView } from './TailoredContentView';
import { GatheredInfoView } from './GatheredInfoView';
import { TailoredProfileDataView } from './TailoredProfileDataView';

/**
 * Render context data based on message type
 */
export function renderContextData(messageType: string, data: unknown) {
  switch (messageType) {
    case 'design_specification':
      return <DesignSpecView data={data} />;

    case 'extracted_facts':
      return <ExtractedFactsView data={data} />;

    case 'job_analysis':
      return <JobAnalysisView data={data} />;

    case 'tailored_content':
      return <TailoredContentView data={data} />;

    case 'tailored_profile_data':
      return <TailoredProfileDataView data={data} />;

    case 'gathered_information':
      return <GatheredInfoView data={data} />;

    default:
      // Fallback: pretty-printed JSON
      return (
        <Box
          component="pre"
          sx={(theme) => ({ typography: 'body2', fontFamily: theme.tokens.font.mono, overflow: 'auto', m: 0 })}
        >
          {JSON.stringify(data, null, 2)}
        </Box>
      );
  }
}
