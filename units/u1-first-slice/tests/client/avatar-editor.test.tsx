import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuestAvatarEditor } from '../../client/entry/GuestAvatarEditor';
import { bootWith, MINJI } from './fixtures';

afterEach(cleanup);
describe('guest avatar editor', () => {
  it('shows editable existing parts and only saves on confirmation', async () => {
    const saved = { ...MINJI, avatar: { ...MINJI.avatar, parts: { ...MINJI.avatar.parts, skinTone: 'skin-4' } } };
    const save = vi.fn(async () => saved);
    const onSaved = vi.fn();
    render(<GuestAvatarEditor guest={MINJI} onSaved={onSaved} onCancel={vi.fn()} availability={bootWith().avatars} save={save} />);
    fireEvent.click(screen.getByTestId('option-skin-4'));
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '이 모습으로 저장' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(save).toHaveBeenCalledWith(saved.avatar);
  });
});
