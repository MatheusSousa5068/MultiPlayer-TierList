const PREFIX = "tlm:token:";

export function tokenKey(slug: string): string {
  return PREFIX + slug;
}

export function readToken(slug: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(tokenKey(slug));
  } catch {
    return null;
  }
}

export function writeToken(slug: string, token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(tokenKey(slug), token);
  } catch {
    // localStorage may be disabled (private mode, quota); ignore.
  }
}

export function clearToken(slug: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(tokenKey(slug));
  } catch {
    // ignore
  }
}
