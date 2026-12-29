import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuestMemories, makeMemoryCard, wrapMemoryText } from '../../client/garden/GuestMemories';
import { markVisit, readVisitStamps } from '../../client/garden/memory-stamps';
import { bootWith, MINJI, GARDEN_STATE } from './fixtures';

vi.mock('../../client/avatar/compose', () => ({
  loadImage: vi.fn(async () => new Image()),
  composeAvatar: vi.fn(async () => document.createElement('canvas')),
}));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe('guest memories', () => {
  it('keeps visits per guest, ignores invalid entries and never duplicates a visit', () => {
    const guest = 'test-memory-a';
    localStorage.setItem('ourday:visits:v1:' + guest, JSON.stringify(['invalid', 'album']));
    markVisit(guest, 'fountain');
    markVisit(guest, 'fountain');
    expect([...readVisitStamps(guest)].sort()).toEqual(['album', 'fountain']);
    expect(readVisitStamps('test-memory-b').size).toBe(0);
  });
  it('preserves grapheme clusters and all message lines', () => {
    expect(wrapMemoryText('행복👩‍❤️‍👨\n축하', line => [...new Intl.Segmenter('ko', {granularity:'grapheme'}).segment(line)].length <= 2))
      .toEqual(['행복', '👩‍❤️‍👨', '축하']);
  });
  it('renders the selected flower and approved message in a private PNG', async () => {
    const drawImage = vi.fn();
    const fillText = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage, fillText, fillRect: vi.fn(), strokeRect: vi.fn(), beginPath: vi.fn(),
      moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), measureText: (value: string) => ({width: value.length * 30}),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['png'], {type:'image/png'})));
    const flower = { flowerId:'f', spotId:'t1-2', tileX:1, tileY:2, nickname:'민지', plantedAt:'2027-01-05T03:00:00.000Z', flowerStyle:'rose-pink' as const, message:{messageId:'m',text:'행복하세요'} };
    const props = { guest:MINJI, boot:bootWith({assets:[{id:'INT-007',path:'assets/test/flowers.png'}]}), gardenState:GARDEN_STATE };
    expect((await makeMemoryCard({...props,flower})).type).toBe('image/png');
    expect(drawImage.mock.calls[1]?.[1]).toBe(8 * 32);
    expect(fillText.mock.calls.some(call => call[0] === '행복하세요')).toBe(true);
    fillText.mockClear();
    await makeMemoryCard({...props,flower:{...flower,message:null}});
    expect(fillText.mock.calls.some(call => call[0] === '행복하세요')).toBe(false);
  });
  it('uses server flower data, not a local flower stamp', () => {
    const props = { guest: {...MINJI, guestId: 'test-memory-c'}, boot: bootWith(), gardenState: GARDEN_STATE, flowerState: 'ready' as const, retry: vi.fn() };
    markVisit(props.guest.guestId, 'photo');
    const { rerender } = render(<GuestMemories {...props} flower={null} />);
    expect(screen.getByText('꽃 심기').closest('li')?.dataset.earned).toBe('false');
    expect(screen.getByText('기념사진').closest('li')?.dataset.earned).toBe('true');
    rerender(<GuestMemories {...props} flower={{ flowerId:'f', spotId:'t1-2', tileX:1, tileY:2, nickname:'민지', plantedAt:'2027-01-05T03:00:00.000Z', message:null }} />);
    expect(screen.getByText('꽃 심기').closest('li')?.dataset.earned).toBe('true');
    expect((screen.getByRole('button', {name:'기념 카드 만들기'}) as HTMLButtonElement).disabled).toBe(false);
    rerender(<GuestMemories {...props} flower={null} flowerState="failed" />);
    expect((screen.getByRole('button', {name:'기념 카드 만들기'}) as HTMLButtonElement).disabled).toBe(true);
  });
});
