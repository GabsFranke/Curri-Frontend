import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { BlogPostLink } from "@/types/blog.types";
import { blogPostPath } from "@/app/[locale]/blog/blogSeo";
import { createTokens } from "@/styles/tokens";
import BlogLink from "./BlogLink";

/** Read from the tokens: this server component cannot hand MUI an sx callback. */
const { radius } = createTokens("dark");

interface BlogPostNavProps {
  /** The closest older post. */
  previous?: BlogPostLink | null;
  /** The closest newer post. */
  next?: BlogPostLink | null;
}

/** One side of the nav: its label over the post's title, the whole box a link. */
function NavLink({ label, post, align }: { label: string; post: BlogPostLink; align: "left" | "right" }) {
  return (
    <BlogLink
      href={blogPostPath(post.slug)}
      underline="none"
      sx={{
        display: "block",
        p: 2,
        borderRadius: `${radius.lg}px`,
        border: 1,
        borderColor: "divider",
        textAlign: align,
        // The newer post stays on the right when there is no older one.
        gridColumn: { sm: align === "right" ? 2 : 1 },
        transition: "border-color 0.2s",
        "&:hover": { borderColor: "primary.main" },
      }}
    >
      <Typography
        component="span"
        variant="caption"
        sx={{
          color: "text.secondary",
          display: "block",
          mb: 0.5
        }}>
        {label}
      </Typography>
      <Typography
        component="span"
        variant="body1"
        sx={{
          color: "text.primary",
          display: "block",
          fontWeight: 600
        }}>
        {post.title}
      </Typography>
    </BlogLink>
  );
}

/** The posts before and after this one: the older on the left, the newer on the right. Nothing without either. */
export default function BlogPostNav({ previous, next }: BlogPostNavProps) {
  const t = useTranslations("pages");
  if (!previous && !next) return null;
  return (
    <Box
      component="nav"
      aria-label={t("blog.nav.label")}
      sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, mt: 6 }}
    >
      {previous && <NavLink label={t("blog.nav.previous")} post={previous} align="left" />}
      {next && <NavLink label={t("blog.nav.next")} post={next} align="right" />}
    </Box>
  );
}
