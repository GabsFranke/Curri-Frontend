"use client";

/**
 * The public primitives the blog's server pages render, as client
 * components: their sx callbacks cannot be handed from a server component
 * to MUI's (client) components, so they render on the client side of the
 * boundary. Their own props are plain values.
 */
import { CtaBand, DisplayTitle, Eyebrow, Lede } from "@/components/public";

export { CtaBand, DisplayTitle, Eyebrow, Lede };
