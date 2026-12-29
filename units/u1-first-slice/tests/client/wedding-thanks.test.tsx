import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { WeddingThankYou } from '../../client/garden/WeddingThankYou';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
describe('WeddingThankYou', () => {
  it('is dismissible and shows once per guest and ceremony ending', () => {
    const props = { guestId: 'test', endedAt: '2027-02-27T03:00:00Z' };
    const first = render(<WeddingThankYou {...props} />);
    expect(screen.queryByTestId('wedding-thanks')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '감사 인사 닫기' }));
    expect(screen.queryByTestId('wedding-thanks')).toBeNull();
    first.unmount();
    const second = render(<WeddingThankYou {...props} />);
    expect(screen.queryByTestId('wedding-thanks')).toBeNull();
    second.unmount();
    render(<WeddingThankYou {...props} endedAt="2027-02-27T03:30:00Z" />);
    expect(screen.queryByTestId('wedding-thanks')).not.toBeNull();
  });
});
