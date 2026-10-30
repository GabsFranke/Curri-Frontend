import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { BlogImage } from "@/types/blog.types";
import { createTokens } from "@/styles/tokens";
import BlogLink from "./BlogLink";
import ZoomableImage from "./ZoomableImage";

interface BlogMarkdownProps {
  markdown: string;
  /** The post's images: an image whose src is one of them gets its width and height. */
  images?: BlogImage[];
}

// Section headings step down from the page title (theme h3, h4, h5, h6), with more space above than below.
const H2_SX = { fontWeight: 700, lineHeight: 1.3, mt: { xs: 5, md: 6 }, mb: 2, fontSize: { xs: "1.375rem", md: "1.5rem" } };
const H3_SX = { fontWeight: 700, lineHeight: 1.35, mt: 4, mb: 1.5, fontSize: { xs: "1.1875rem", md: "1.25rem" } };
const H4_SX = { fontWeight: 700, lineHeight: 1.4, mt: 3, mb: 1 };
const TEXT_SX = { mb: 2, lineHeight: 1.75 };
/** An image's frame; the img keeps its width and height attributes (a Box would turn them into CSS). ZoomableImage rounds it. */
const IMAGE_FRAME_SX = {
  display: "block",
  my: 3,
  "& img": { display: "block", maxWidth: "100%", height: "auto", mx: "auto" },
};

/**
 * Code's font, read from the tokens: this server component cannot hand MUI an
 * sx callback. Geist Mono matches the body text's size, so code keeps it.
 */
const { font, radius } = createTokens("dark");
const MONO = font.mono;

/** A path on this site (`/pricing`), not a protocol-relative URL (`//host`). */
const isSitePath = (href: string) => href.startsWith("/") && !href.startsWith("//");

/**
 * The element's `id`, `aria-*` and `data-*` attributes, which the renderers
 * below keep: remark-gfm's footnote links point at ids and carry them.
 */
function keptAttributes(props: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(props).filter(([key]) => key === "id" || key.startsWith("aria-") || key.startsWith("data-"))
  );
}

/** The markdown's elements as the site's MUI typography; the post's title is the page's only H1. */
function blogMarkdownComponents(images: BlogImage[]): Components {
  const imagesByUrl = new Map(images.map((image) => [image.url, image]));
  return {
    h1: ({ children, ...props }) => (
      <Typography component="h2" variant="h3" sx={H2_SX} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    h2: ({ children, ...props }) => (
      <Typography component="h2" variant="h3" sx={H2_SX} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    h3: ({ children, ...props }) => (
      <Typography component="h3" variant="h4" sx={H3_SX} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    h4: ({ children, ...props }) => (
      <Typography component="h4" variant="h5" sx={H4_SX} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    h5: ({ children, ...props }) => (
      <Typography component="h5" variant="h6" sx={H4_SX} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    h6: ({ children, ...props }) => (
      <Typography component="h6" variant="h6" sx={H4_SX} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    p: ({ children }) => (
      <Typography variant="body1" sx={TEXT_SX}>
        {children}
      </Typography>
    ),
    ul: ({ children }) => (
      <Box component="ul" sx={{ pl: 3, mb: 2 }}>
        {children}
      </Box>
    ),
    ol: ({ children, start }) => (
      <Box component="ol" start={start} sx={{ pl: 3, mb: 2 }}>
        {children}
      </Box>
    ),
    li: ({ children, ...props }) => (
      <Typography component="li" variant="body1" sx={{ mb: 0.75, lineHeight: 1.75 }} {...keptAttributes(props)}>
        {children}
      </Typography>
    ),
    a: ({ href, title, children, ...props }) => {
      const attributes = keptAttributes(props);
      if (href && isSitePath(href)) {
        return (
          <BlogLink href={href} title={title} {...attributes}>
            {children}
          </BlogLink>
        );
      }
      // An anchor on the page stays in the tab; any other site opens in a new one.
      const external = !!href && !href.startsWith("#");
      return (
        <Link
          href={href}
          title={title}
          {...attributes}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {children}
        </Link>
      );
    },
    img: ({ src, alt, title }) => {
      if (typeof src !== "string" || !src) return null;
      const stored = imagesByUrl.get(src);
      // A span: markdown puts images inside paragraphs.
      return (
        <Box component="span" sx={IMAGE_FRAME_SX}>
          <ZoomableImage
            src={src}
            alt={alt || stored?.alt || ""}
            title={title}
            width={stored?.width}
            height={stored?.height}
            loading="lazy"
            decoding="async"
          />
        </Box>
      );
    },
    blockquote: ({ children }) => (
      <Box
        component="blockquote"
        sx={{ mx: 0, my: 3, pl: 2, borderLeft: 4, borderColor: "primary.main", color: "text.secondary" }}
      >
        {children}
      </Box>
    ),
    hr: () => <Divider sx={{ my: 4 }} />,
    pre: ({ children }) => (
      <Box
        component="pre"
        sx={{
          overflowX: "auto",
          p: 2,
          mb: 2,
          borderRadius: `${radius.lg}px`,
          bgcolor: "action.hover",
          "& code": { p: 0, bgcolor: "transparent" },
        }}
      >
        {children}
      </Box>
    ),
    code: ({ children }) => (
      <Box
        component="code"
        sx={{ fontFamily: MONO, px: 0.5, borderRadius: `${radius.sm}px`, bgcolor: "action.hover" }}
      >
        {children}
      </Box>
    ),
    table: ({ children }) => (
      <TableContainer sx={{ my: 3, border: 1, borderColor: "divider", borderRadius: `${radius.lg}px` }}>
        <Table size="small">{children}</Table>
      </TableContainer>
    ),
    thead: ({ children }) => <TableHead>{children}</TableHead>,
    tbody: ({ children }) => <TableBody>{children}</TableBody>,
    tr: ({ children }) => <TableRow>{children}</TableRow>,
    // Inside TableHead a cell renders as a th, inside TableBody as a td; GFM's column alignment comes as `style`.
    th: ({ children, style }) => (
      <TableCell style={style} sx={{ fontWeight: 600 }}>
        {children}
      </TableCell>
    ),
    td: ({ children, style }) => <TableCell style={style}>{children}</TableCell>,
  };
}

/**
 * A blog post's markdown body, rendered on the server: GitHub-flavored
 * markdown (tables, task lists, strikethrough) with the site's typography.
 * Raw HTML in the markdown is dropped, never rendered; links to this site
 * are client-side `next/link` navigations, and images load lazily at their
 * stored size, so the page does not shift as they arrive, and open full
 * size when clicked.
 */
export default function BlogMarkdown({ markdown, images = [] }: BlogMarkdownProps) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} skipHtml components={blogMarkdownComponents(images)}>
      {markdown}
    </Markdown>
  );
}
