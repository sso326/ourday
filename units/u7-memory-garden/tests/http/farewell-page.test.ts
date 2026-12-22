// rules.md BR4.6; entities.md FarewellPage: no script, escaped values, no guest record.
import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  FAREWELL_MESSAGE,
  koreanDateText,
  renderFarewellPage,
} from '../../server/http/farewell-page';

const base = {
  weddingDate: '2027-02-27',
  venueName: '매화홀',
  invitationUrl: 'https://invitation.test/ourday',
  pictureUrl: null,
};

describe('renderFarewellPage', () => {
  it('shows the thank-you text, the date, the venue and the invitation link, and no script', () => {
    const html = renderFarewellPage(base);
    expect(html).toContain(FAREWELL_MESSAGE);
    expect(html).toContain('2027년 2월 27일');
    expect(html).toContain('매화홀');
    expect(html).toContain('href="https://invitation.test/ourday"');
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/\son[a-z]+=/i);
    expect(html).toContain('<html lang="ko">');
  });

  it('escapes the venue and the link', () => {
    const html = renderFarewellPage({
      ...base,
      venueName: '<img src=x onerror=alert(1)>',
      invitationUrl: 'https://invitation.test/?a=1&b="2"',
    });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('a=1&amp;b=%222%22');
  });

  it('drops a link that is not https, and an empty venue', () => {
    const html = renderFarewellPage({
      ...base,
      venueName: '  ',
      invitationUrl: 'javascript:alert(1)',
    });
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('청첩장 보기');
    expect(html).not.toContain('<p>  </p>');
  });

  it('draws the picture only when an approved one is given', () => {
    expect(renderFarewellPage(base)).not.toContain('<img');
    const html = renderFarewellPage({
      ...base,
      pictureUrl: '/assets/editorial/memory/mem-002.svg',
    });
    expect(html).toContain('<img class="art" src="/assets/editorial/memory/mem-002.svg" alt=""');
  });
});

describe('helpers', () => {
  it('escapes the five HTML characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });

  it('writes a Korean date, and leaves a non-date as it is', () => {
    expect(koreanDateText('2027-02-07')).toBe('2027년 2월 7일');
    expect(koreanDateText('미정')).toBe('미정');
  });
});
