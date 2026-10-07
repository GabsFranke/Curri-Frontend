import { Container } from "@mui/material";
import { JobCardGrid } from "@/components/jobs";

export default function JobsLoading() {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <JobCardGrid loading skeletonCount={6} aria-label="Loading jobs" />
    </Container>
  );
}
