/** Workbook HTML → plain text (for chat messages, WhatsApp text and short previews). */
export function plain(html = '') {
  const el = document.createElement('div');
  el.innerHTML = html;
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

export function shorten(text, max = 90) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Link back to the site, used at the end of WhatsApp messages. */
export const siteUrl = (path = '') => `${window.location.origin}${path}`;
