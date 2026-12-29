import { describe, expect, it } from 'vitest';
import { messageCsv } from '../../client/admin/export-messages';
import type { AdminMessage } from '../../client/admin/MessagesTab';
const message: AdminMessage = {
  messageId: 'internal',
  flowerId: 'flower',
  nickname: '소정',
  text: '행복해요, "축하!"',
  hidden: false,
  hiddenAt: null,
  updatedAt: '2027-02-27T01:00:00.000Z',
};
describe('messageCsv', () => {
  it('keeps Korean and quotes, omits hidden and IDs, and blocks formula cells', () => {
    const csv = messageCsv([
      message,
      { ...message, text: '=2+2', nickname: ' @name' },
      { ...message, hidden: true, text: 'secret' },
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"소정","행복해요, ""축하!"""');
    expect(csv).toContain('"\' @name","\'=2+2"');
    expect(csv).not.toContain('secret');
    expect(csv).not.toContain('internal');
    expect(csv).toContain(message.updatedAt);
  });
});
