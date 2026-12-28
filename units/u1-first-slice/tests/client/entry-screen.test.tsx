import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EntryScreen } from '../../client/entry/EntryScreen';
import type { RegisterResult } from '../../client/entry/registration';
import { bootWith, HANGUL, LOCKED_AVATARS, MINJI } from './fixtures';

afterEach(cleanup);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function setup(register: (input: unknown) => Promise<RegisterResult>, onEntered = vi.fn()) {
  const user = userEvent.setup();
  render(<EntryScreen boot={bootWith()} onEntered={onEntered} register={register} passingMs={0} />);
  return {
    user,
    onEntered,
    input: screen.getByTestId('nickname-input') as HTMLInputElement,
    enter: screen.getByTestId('enter-button') as HTMLButtonElement,
  };
}

const fail = (code: string, suggestion: string | null = null): RegisterResult => ({
  ok: false,
  code,
  suggestion,
});

describe('EntryScreen (G1)', () => {
  it('BR3.3 shows only "정원 준비 중이에요" while no guest avatar is approved', () => {
    render(<EntryScreen boot={bootWith({ avatars: LOCKED_AVATARS })} onEntered={vi.fn()} />);
    expect(screen.getByTestId('entry-locked').textContent).toContain('정원 준비 중이에요');
    expect(screen.queryByTestId('entry-sheet')).toBeNull();
    expect(screen.queryByTestId('enter-button')).toBeNull();
    expect(screen.queryByTestId('avatar-preview')).toBeNull();
  });

  it('turns the main button on only for 2-8 characters after trimming', async () => {
    const { user, input, enter } = setup(vi.fn());
    expect(enter.disabled).toBe(true);
    await user.type(input, '민');
    expect(enter.disabled).toBe(true);
    await user.type(input, '지');
    expect(enter.disabled).toBe(false);
    await user.clear(input);
    await user.type(input, '   ');
    expect(enter.disabled).toBe(true);
    await user.clear(input);
    await user.type(input, '가나다라마바사아자');
    expect(enter.disabled).toBe(true);
  });

  it('BR7.4 disables the button with "들어가는 중" and passes the arch only after success', async () => {
    const pending = deferred<RegisterResult>();
    const { user, input, enter, onEntered } = setup(() => pending.promise);
    await user.type(input, '민지');
    await user.click(enter);

    expect(enter.disabled).toBe(true);
    expect(enter.textContent).toBe('들어가는 중');
    expect(screen.queryByTestId('arch-passing')).toBeNull();
    expect(onEntered).not.toHaveBeenCalled();

    await act(async () => pending.resolve({ ok: true, guest: MINJI, adjustedSlots: [] }));
    expect(screen.getByTestId('arch-passing')).toBeTruthy();
    await waitFor(() => expect(onEntered).toHaveBeenCalledWith(MINJI, []));
  });

  it.each([
    ['TOO_LONG', '이름은 8자 이하로 적어 주세요.'],
    ['RATE_LIMITED', '잠시 뒤 다시 해 주세요'],
    ['FORBIDDEN_ORIGIN', '정원 링크로 다시 들어와 주세요'],
    ['NICKNAME_TAKEN', '이미 쓰는 이름이에요. 다른 이름을 적어 주세요'],
  ])('shows the copy for %s and keeps the input', async (code, text) => {
    const { user, input, enter } = setup(async () => fail(code));
    await user.type(input, '민지');
    await user.click(enter);
    expect((await screen.findByTestId('entry-error')).textContent).toContain(text);
    expect(input.value).toBe('민지');
    expect(screen.getByTestId('preset-preset-1').getAttribute('aria-checked')).toBe('true');
  });

  it('INVALID_AVATAR asks to choose again and moves focus to the preset row', async () => {
    const { user, input, enter } = setup(async () => fail('INVALID_AVATAR'));
    await user.click(screen.getByTestId('preset-preset-3'));
    await user.type(input, '민지');
    await user.click(enter);
    expect((await screen.findByTestId('entry-error')).textContent).toContain(
      '모습을 다시 골라 주세요',
    );
    expect(document.activeElement).toBe(screen.getByTestId('preset-row'));
    expect(screen.getByTestId('preset-preset-3').getAttribute('aria-checked')).toBe('true');
  });

  it('BR2.5 puts the suggestion in the field and focuses the main button; markup stays text (BR2.6)', async () => {
    const { user, input, enter } = setup(async () => fail('NICKNAME_TAKEN', '<b>민지2'));
    await user.type(input, '민지');
    await user.click(enter);

    const suggestion = await screen.findByTestId('suggestion-button');
    expect(suggestion.textContent).toBe('<b>민지2');
    expect(suggestion.querySelector('b')).toBeNull();
    await user.click(suggestion);
    expect(input.value).toBe('<b>민지2');
    expect(document.activeElement).toBe(enter);
  });

  it('INTERNAL offers "다시 시도", which re-sends the same registration key (BR4.3)', async () => {
    const register = vi.fn<(input: unknown) => Promise<RegisterResult>>();
    register
      .mockResolvedValueOnce(fail('INTERNAL'))
      .mockResolvedValueOnce({ ok: true, guest: MINJI, adjustedSlots: [] });
    const { user, input, enter, onEntered } = setup(register);
    await user.type(input, '민지');
    await user.click(enter);
    await user.click(await screen.findByTestId('retry-button'));

    await waitFor(() => expect(onEntered).toHaveBeenCalled());
    const keys = register.mock.calls.map(
      ([arg]) => (arg as { registrationKey: string }).registrationKey,
    );
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]).toMatch(/^[A-Za-z0-9_-]{16,128}$/);
  });

  it('AVATARS_UNAVAILABLE from the server switches to the locked entry', async () => {
    const { user, input, enter } = setup(async () => fail('AVATARS_UNAVAILABLE'));
    await user.type(input, '민지');
    await user.click(enter);
    expect((await screen.findByTestId('entry-locked')).textContent).toContain('정원 준비 중이에요');
  });

  it('customizing changes one slot, summarises it in words, and resets to the preset', async () => {
    const { user } = setup(vi.fn());
    await user.click(screen.getByTestId('customize-button'));
    const skin = screen.getByTestId('option-preview-skin-1');
    expect(skin.querySelector('img[src$="body-skin-1.png"]')).not.toBeNull();
    expect(screen.getByTestId('option-preview-skin-2').querySelector('img[src$="body-skin-2.png"]')).not.toBeNull();
    await user.click(screen.getByTestId('customize-tab-hair'));
    expect(screen.getByTestId('option-preview-hair-silver').querySelector('img[src$="silver-front.png"]')).not.toBeNull();
    await user.click(screen.getByTestId('option-hair-silver'));
    expect(screen.getByTestId('look-summary').textContent).toContain('은발');
    await user.click(screen.getByTestId('reset-look'));
    expect(screen.getByTestId('look-summary').textContent).toContain('짙은 갈색');
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('customize-sheet')).toBeNull();
  });

  it('keeps edited presets on apply, discards them on cancel, and supports arrow selection', async () => {
    const { user } = setup(vi.fn());
    await user.click(screen.getByTestId('customize-button'));
    await user.click(screen.getByTestId('customize-tab-hair'));
    await user.click(screen.getByTestId('option-hair-silver'));
    await user.keyboard('{Escape}');
    await user.click(screen.getByTestId('customize-button'));
    expect(screen.getByTestId('look-summary').textContent).toContain('짙은 갈색');
    await user.click(screen.getByTestId('customize-tab-hair'));
    await user.click(screen.getByTestId('option-hair-silver'));
    await user.click(screen.getByTestId('use-look'));
    screen.getByTestId('preset-preset-1').focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByTestId('preset-preset-2').getAttribute('aria-checked')).toBe('true');
    await user.keyboard('{ArrowLeft}');
    await user.click(screen.getByTestId('customize-button'));
    expect(screen.getByTestId('look-summary').textContent).toContain('은발');
    const tab = screen.getByTestId('customize-tab-skin');
    tab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByTestId('customize-tab-hair').getAttribute('aria-selected')).toBe('true');
  });

  it('does not register while Korean IME composition is in progress', async () => {
    const register = vi.fn(async () => fail('INTERNAL'));
    const { input, enter } = setup(register);
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: '민지' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(enter.disabled).toBe(true);
    expect(register).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    expect(enter.disabled).toBe(false);
  });

  it('BR1.2 shows Korean copy on every visible control', () => {
    setup(vi.fn());
    for (const id of ['enter-button', 'customize-button', 'welcome-panel']) {
      expect(screen.getByTestId(id).textContent).toMatch(HANGUL);
    }
    expect(document.body.textContent).not.toMatch(/\b(Enter|Submit|Loading|Error)\b/);
  });
});
