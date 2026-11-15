import { notFound } from "next/navigation";

/** Any URL no page matches: the 404 page inside the layout (not-found.tsx). */
export default function NotFoundPage(): never {
  notFound();
}
