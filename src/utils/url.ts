export type UrlValidation = { ok: true; url: string } | { ok: false; reason: string }

export function validateMediaUrl(input: string): UrlValidation {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, reason: 'Paste a link to a video or audio page.' }

  let parsed: URL
  try {
    parsed = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return { ok: false, reason: 'That doesn’t look like a web address.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http and https links are supported.' }
  }
  if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
    return { ok: false, reason: 'That doesn’t look like a web address.' }
  }
  return { ok: true, url: parsed.toString() }
}

/** For clipboard detection: a single http(s) URL and nothing else. */
export function looksLikeUrl(text: string): boolean {
  const t = text.trim()
  return /^https?:\/\/\S+$/i.test(t) && validateMediaUrl(t).ok
}
