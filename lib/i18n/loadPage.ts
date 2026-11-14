/** A full page load of `url`; `replace` keeps the page being left out of the history. A seam for tests, since jsdom cannot navigate. */
export function loadPage(url: string, replace = false): void {
  if (replace) window.location.replace(url);
  else window.location.assign(url);
}
