import FeaturePage from "@/components/features/FeaturePage";
import JobsVisual from "@/components/features/tour/JobsVisual";
import TailoringVisual from "@/components/features/tour/TailoringVisual";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import { jobSearchContent } from "../featureContent";
import { featureMetadata } from "../featureMetadata";
import { loadRelatedPosts } from "../loadRelatedPosts";

export const metadata = featureMetadata(jobSearchContent);

/** Related posts, the newest jobs and the board's size are kept by the Next server as long as their answers. */
export const revalidate = 300;

/**
 * The hero shows the newest jobs on the board; each read fails soft, and
 * without jobs it shows a scored job's requirements, so it is never empty.
 */
export default async function JobSearchPage() {
  const [relatedPosts, jobs, stats] = await Promise.all([
    loadRelatedPosts(jobSearchContent.blogKeywords),
    fetchNewestBoardJobs(),
    fetchBoardStats(),
  ]);
  const { seo } = jobSearchContent;
  return (
    <>
      <FeatureStructuredData
        name={seo.title}
        description={seo.description}
        url={`https://curri-ai.com${seo.path}`}
        featureList={seo.featureList}
      />
      <FeaturePage
        content={jobSearchContent}
        visual={jobs.length > 0 ? <JobsVisual jobs={jobs} stats={stats} /> : <TailoringVisual />}
        relatedPosts={relatedPosts}
      />
    </>
  );
}
