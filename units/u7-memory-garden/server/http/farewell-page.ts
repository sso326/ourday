/**
 * The farewell page served on /garden after the retention end (rules.md BR4.6; entities.md
 * FarewellPage; frontend-components.md). One HTML page with no script: the thank-you text,
 * the wedding date, the venue, the invitation link, and the MEM-002 picture only when it is
 * approved with usage memory. Every value is HTML-escaped; no guest record (nickname,
 * message, photo) is ever on it. The colours are DESIGN.md Paper and Forest.
 */

export const FAREWELL_MESSAGE =
  '약속한 날이 지나 정원에 남은 이름과 꽃, 메시지, 사진을 모두 지웠어요. 함께해 주셔서 고맙습니다.';

export interface FarewellValues {
  /** YYYY-MM-DD (C2 WeddingInfo.weddingDate). */
  readonly weddingDate: string;
  readonly venueName: string;
  /** https:// address or empty (U3 BR3.3). */
  readonly invitationUrl: string;
  /** URL of the approved farewell picture, or null. */
  readonly pictureUrl: string | null;
}

/** Content Security Policy of the page: no script, pictures from this server only. */
export const FAREWELL_CSP =
  "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; " +
  "form-action 'none'; frame-ancestors 'none'";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "2027년 2월 27일" for 2027-02-27; the value as it is when it is not a date. */
export function koreanDateText(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  return `${Number(match[1])}년 ${Number(match[2])}월 ${Number(match[3])}일`;
}

function safeLink(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function renderFarewellPage(values: FarewellValues): string {
  const link = safeLink(values.invitationUrl);
  const picture =
    values.pictureUrl === null
      ? ''
      : `<img class="art" src="${escapeHtml(values.pictureUrl)}" alt="" width="240" height="160">`;
  const venue = values.venueName.trim().length > 0 ? `<p>${escapeHtml(values.venueName)}</p>` : '';
  const invitation =
    link === null
      ? ''
      : `<p><a href="${escapeHtml(link)}" rel="noopener noreferrer">청첩장 보기</a></p>`;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>OUR DAY</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f6f1e7;color:#2f4a3a;font-family:system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;line-height:1.6}
main{max-width:28rem;padding:2rem 1.5rem;text-align:center}
h1{font-size:1.25rem;margin:0 0 1rem}
.art{max-width:100%;height:auto;image-rendering:pixelated}
a{color:#2f4a3a;font-weight:600}
</style>
</head>
<body>
<main>
${picture}
<h1>${escapeHtml(FAREWELL_MESSAGE)}</h1>
<p>${escapeHtml(koreanDateText(values.weddingDate))}</p>
${venue}
${invitation}
</main>
</body>
</html>
`;
}
