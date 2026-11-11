/*
 * The public template cards' sizes, in a plain module: a server page that
 * imports a value from a "use client" file gets a reference, not the number.
 */

/** The preview's width: the same as the dashboard's template cards. */
export const THUMBNAIL_WIDTH = 232;

/** A card's width in a sideways row: the preview with its 16px of air on each side. */
export const CARD_WIDTH = THUMBNAIL_WIDTH + 32;
