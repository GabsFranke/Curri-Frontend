"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

interface JsonLdScriptProps {
  /** Serialized JSON-LD; every `<` must already be escaped (`serializeJsonLd`). */
  json: string;
}

/**
 * JSON-LD `<script>` that only renders on the URL it was first rendered for.
 * On client navigation to a route without its own `@structured` page, Next
 * keeps the slot's previous content mounted (`default.tsx` only applies to
 * full page loads), so this drops the stale script once the URL changes.
 * A `[...catchAll]` slot page would clear it too, but it adds a root route
 * that serves every unknown URL as an indexable 200 instead of a 404.
 */
export default function JsonLdScript({ json }: JsonLdScriptProps) {
  const pathname = usePathname();
  const [ownPathname] = useState(pathname);
  if (pathname !== ownPathname) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
