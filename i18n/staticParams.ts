import { routing } from "./routing";

/**
 * One prerender per live locale. The locale layout exports it, and so does every Open Graph image under
 * app/[locale]: the layout's does not reach a metadata image, which is otherwise rendered on every request.
 */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
