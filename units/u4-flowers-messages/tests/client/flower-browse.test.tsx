import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FlowerBrowseSheet } from '../../client/FlowerBrowseSheet';
import { createFlowerStore } from '../../client/flower-store';
import { createFakeFlowersApi, flowerAt } from './fake-api';

afterEach(cleanup);
describe('flower browsing', () => {
  it('filters public flowers by nickname/message and opens the selected flower', async () => {
    const first = flowerAt('t1-1', {
      nickname: '민지',
      message: { messageId: 'm1', text: '행복하세요!' },
    });
    const second = flowerAt('t2-2', { nickname: '준호' });
    const fake = createFakeFlowersApi({ flowers: [first, second] });
    const store = createFlowerStore({ api: fake.api, spots: [] });
    await store.load();
    const onOpen = vi.fn();
    render(<FlowerBrowseSheet store={store} onOpen={onOpen} />);
    expect(screen.getByText('꽃 2송이 · 축하 메시지 1개')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.queryByText(/준호님의 꽃/)).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '행복' } });
    fireEvent.click(screen.getByRole('button', { name: /민지님의 꽃/ }));
    expect(onOpen).toHaveBeenCalledWith(first);
  });
});
