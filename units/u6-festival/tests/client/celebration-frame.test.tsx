// The celebration frame card (BR1.5, BR1.7, BR1.9): plain text only, swipes, a photo that
// fails is passed over, the venue variant has no controls.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CelebrationFrame } from '../../client/CelebrationFrame';
import type { FrameItem } from '../../domain/frame-round';

afterEach(cleanup);

const items: FrameItem[] = [
  { kind: 'message', messageId: 'm1', nickname: '수아', text: '<b>축하</b> 해요' },
  {
    kind: 'photo',
    photoId: 'p1',
    nickname: '민준',
    url: 'https://store.test/p1',
    urlExpiresAt: '2027-02-27T04:00:00.000Z',
  },
];

const base = {
  items,
  index: 0,
  paused: false,
  motion: 'turn' as const,
  photoFrames: [],
  onPhotoError: () => undefined,
};

describe('CelebrationFrame', () => {
  it('shows message text as text, never as HTML, with "- nickname"', () => {
    render(<CelebrationFrame variant="guest" {...base} />);
    expect(screen.getByTestId('frame-message').textContent).toBe('<b>축하</b> 해요');
    expect(screen.getByTestId('frame-message').querySelector('b')).toBeNull();
    expect(screen.getByText('- 수아')).toBeTruthy();
  });

  it('swiping left goes to the next turn, right to the previous one', () => {
    const onNext = vi.fn();
    const onPrevious = vi.fn();
    render(<CelebrationFrame variant="guest" {...base} onNext={onNext} onPrevious={onPrevious} />);
    const frame = screen.getByTestId('celebration-frame');
    fireEvent.pointerDown(frame, { clientX: 200 });
    fireEvent.pointerUp(frame, { clientX: 100 });
    fireEvent.pointerDown(frame, { clientX: 100 });
    fireEvent.pointerUp(frame, { clientX: 200 });
    fireEvent.pointerDown(frame, { clientX: 100 });
    fireEvent.pointerUp(frame, { clientX: 110 });
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrevious).toHaveBeenCalledTimes(1);
  });

  it('a photo that fails to load reports its id (the player passes it over)', () => {
    const onPhotoError = vi.fn();
    render(<CelebrationFrame variant="guest" {...base} index={1} onPhotoError={onPhotoError} />);
    const img = screen.getByAltText('민준님이 올린 사진');
    fireEvent.error(img);
    expect(onPhotoError).toHaveBeenCalledWith('p1');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('uses an approved photo frame over the photo when there is one', () => {
    render(
      <CelebrationFrame
        variant="guest"
        {...base}
        index={1}
        photoFrames={['/assets/editorial/festival/fes-003-frame-b.svg']}
      />,
    );
    expect(screen.getByTestId('celebration-frame').getAttribute('data-art')).toBe('fes');
    expect(screen.getByTestId('frame-photo').className).toContain('u6-frame-photo-b');
  });

  it('the venue variant has no pause button and no turn count', () => {
    render(<CelebrationFrame variant="venue" {...base} />);
    expect(screen.queryByTestId('frame-pause')).toBeNull();
    expect(screen.queryByTestId('frame-position')).toBeNull();
  });
});
