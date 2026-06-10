import { environment } from '../../../environments/environment';

/**
 * Normalize a backend-returned image URL to the configured API origin.
 *
 * The backend hard-codes `https://localhost:5000/...` into `publicUrl`, but
 * that host has no listener (HTTPS runs on :5001; only http://localhost:5000
 * is bound). We rewrite localhost origins to `environment.apiUrl` while
 * leaving external hosts (e.g. placehold.co) untouched.
 */
export function resolveImageUrl(url: string | null | undefined): string {
  if (!url) {
    return '';
  }
  try {
    const parsed = new URL(url, environment.apiUrl);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (isLocal) {
      const base = new URL(environment.apiUrl);
      parsed.protocol = base.protocol;
      parsed.host = base.host;
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Trigger a browser download of an image, fetching it as a blob so cross-origin URLs still save. */
export async function downloadImage(url: string, fileName?: string): Promise<void> {
  const resolved = resolveImageUrl(url);
  const name = fileName || resolved.split('/').pop()?.split('?')[0] || 'image.png';
  try {
    const res = await fetch(resolved);
    if (!res.ok) {
      throw new Error(`Download failed: HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerAnchorDownload(objectUrl, name);
    // Defer revoking the object URL. Revoking it synchronously right after the
    // click cancels the download before the browser has read the blob.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
  } catch {
    // Fallback: open in a new tab if the blob fetch is blocked (e.g. CORS).
    triggerAnchorDownload(resolved, name, true);
  }
}

function triggerAnchorDownload(href: string, name: string, newTab = false): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  // Keep the throwaway anchor out of layout and the focus order, so injecting
  // and clicking it can't scroll, shift, or visually "zoom" the page.
  a.style.position = 'fixed';
  a.style.left = '-9999px';
  a.style.width = '0';
  a.style.height = '0';
  a.style.opacity = '0';
  a.tabIndex = -1;
  a.setAttribute('aria-hidden', 'true');
  if (newTab) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Copy text to the clipboard, with a legacy fallback. Resolves to success. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
