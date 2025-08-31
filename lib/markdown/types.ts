import { ReactNode, HTMLAttributes, AnchorHTMLAttributes } from "react";

/**
 * Base props for markdown component elements
 */
export interface MarkdownElementProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
}

/**
 * Props for code elements - compatible with react-markdown
 */
export interface CodeElementProps extends HTMLAttributes<HTMLElement> {
  inline?: boolean;
  className?: string;
  children?: ReactNode;
  node?: unknown;
}

/**
 * Props for link elements - compatible with react-markdown
 */
export interface LinkElementProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href?: string;
  children?: ReactNode;
}

/**
 * Props for heading elements
 */
export interface HeadingElementProps
  extends HTMLAttributes<HTMLHeadingElement> {
  level?: number;
  children?: ReactNode;
}

/**
 * Props for list elements
 */
export interface ListElementProps
  extends HTMLAttributes<HTMLUListElement | HTMLOListElement> {
  ordered?: boolean;
  start?: number;
  children?: ReactNode;
}

/**
 * Props for table elements
 */
export interface TableElementProps
  extends HTMLAttributes<HTMLTableElement | HTMLTableCellElement> {
  isHeader?: boolean;
  align?: "left" | "center" | "right";
  children?: ReactNode;
}
