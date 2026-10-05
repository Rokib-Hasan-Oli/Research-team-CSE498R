const KEY = 'chatRead';

/** { [week]: ISO time of the newest message this browser has seen } */
export function getChatRead() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function markChatRead(week, at) {
  if (!at) return;
  const read = getChatRead();
  if (read[week] && new Date(read[week]) >= new Date(at)) return;
  read[week] = new Date(at).toISOString();
  try {
    localStorage.setItem(KEY, JSON.stringify(read));
  } catch {}
  window.dispatchEvent(new Event('chat:read'));
}
