const KEY = 'crowdmix:visitorId';

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function getVisitorId(): Promise<string> {
  const cached = localStorage.getItem(KEY);
  if (cached) return cached;
  const ingredients = [
    navigator.userAgent,
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    navigator.language,
    `${navigator.hardwareConcurrency ?? 0}`,
  ].join('|');
  const hex = await sha256Hex(ingredients);
  const id = hex.slice(0, 32);
  localStorage.setItem(KEY, id);
  return id;
}
