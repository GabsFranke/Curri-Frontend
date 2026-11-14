"use client";

import Pagination from "@/components/jobs/Pagination";
import { blogPageHref } from "@/app/[locale]/blog/blogSeo";

interface BlogPaginationProps {
  page: number;
  pageSize: number;
  total: number;
}

/** The blog list's pages as crawlable links (`/blog`, `/blog?page=2`, ...). Nothing when one page holds every post. */
export default function BlogPagination({ page, pageSize, total }: BlogPaginationProps) {
  return (
    <Pagination
      page={page}
      limit={pageSize}
      total={total}
      getPageHref={blogPageHref}
      maxPages={Number.MAX_SAFE_INTEGER}
      unit="posts"
      sx={{ mt: 5 }}
    />
  );
}
