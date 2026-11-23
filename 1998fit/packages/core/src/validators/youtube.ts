const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

function parseTime(t: string | null): number | null {
  if (!t) return null;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

export interface YoutubeRef {
  id: string;
  startSec: number | null;
}

/** Section 9.4: accepts watch, youtu.be, shorts, m., embed (and nocookie) forms; extracts id and t=/start=. */
export function parseYoutubeUrl(raw: string): YoutubeRef | null {
  let input = (raw ?? '').trim();
  if (!input) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(input)) input = `https://${input}`;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (host === 'youtu.be') id = parts[0] ?? null;
  else if (parts[0] === 'watch') id = url.searchParams.get('v');
  else if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') id = parts[1] ?? null;
  if (!id || !ID_RE.test(id)) return null;
  const startSec = parseTime(url.searchParams.get('t') ?? url.searchParams.get('start'));
  return { id, startSec };
}

export const youtubeEmbedUrl = (id: string, startSec?: number | null, endSec?: number | null): string => {
  const p = new URLSearchParams({ rel: '0', playsinline: '1' });
  if (startSec) p.set('start', String(startSec));
  if (endSec) p.set('end', String(endSec));
  return `https://www.youtube-nocookie.com/embed/${id}?${p.toString()}`;
};
