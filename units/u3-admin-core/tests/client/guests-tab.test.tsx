import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuestRecordsTab } from '../../client/guests/GuestRecordsTab';
import {
  createFakeServer as createBaseServer,
  deferred,
  fail,
  guestList,
  guestRow,
  ok,
  type FakeServer,
} from './fixtures';

afterEach(cleanup);

/** A fake server with an empty deletion history; a test may override any route after. */
function createFakeServer(): FakeServer {
  const server = createBaseServer();
  server.on('GET', '/deletions', () => ok({ records: [] }));
  return server;
}

function renderTab(server: FakeServer) {
  return render(<GuestRecordsTab api={server.api} onSessionEnded={vi.fn()} />);
}

describe('GuestRecordsTab (A5)', () => {
  it('shows "불러오는 중…" then the empty message', async () => {
    const server = createFakeServer();
    const pending = deferred<ReturnType<typeof ok>>();
    server.on('GET', '/guests', () => pending.promise);
    renderTab(server);
    expect(screen.getByTestId('guests-loading').textContent).toBe('불러오는 중…');
    pending.resolve(ok(guestList([])));
    expect((await screen.findByTestId('guests-empty')).textContent).toBe(
      '아직 정원에 들어온 하객이 없어요',
    );
  });

  it('shows the error with a reload that reads again', async () => {
    const server = createFakeServer();
    let calls = 0;
    server.on('GET', '/guests', () =>
      ++calls === 1 ? fail('INTERNAL', true) : ok(guestList([guestRow('g1', '민지')])),
    );
    renderTab(server);
    expect((await screen.findByTestId('guests-error')).textContent).toContain(
      '하객 목록을 불러오지 못했어요',
    );
    await userEvent.click(screen.getByTestId('guests-reload'));
    expect(await screen.findByTestId('guest-row-g1')).toBeTruthy();
  });

  it('shows "?" for an unknown column and the partial note, never 0', async () => {
    const server = createFakeServer();
    server.on('GET', '/guests', () =>
      ok(guestList([guestRow('g1', '민지', { flowers: 2, photos: null })], true)),
    );
    renderTab(server);
    expect((await screen.findByTestId('guests-partial')).textContent).toContain(
      '일부 수를 불러오지 못했어요',
    );
    expect(screen.getByTestId('guest-counts').textContent).toBe('꽃 2 · 사진 ?');
  });

  it('filters by name and says when nothing matches', async () => {
    const server = createFakeServer();
    server.on('GET', '/guests', () =>
      ok(guestList([guestRow('g1', '민지'), guestRow('g2', '하늘')])),
    );
    renderTab(server);
    const user = userEvent.setup();
    await user.type(await screen.findByTestId('guest-search'), '민');
    expect(screen.getAllByTestId('guest-nickname').map((n) => n.textContent)).toEqual(['민지']);
    await user.clear(screen.getByTestId('guest-search'));
    await user.type(screen.getByTestId('guest-search'), '별');
    expect(screen.getByTestId('guests-no-match').textContent).toBe("'별' 이름의 하객이 없어요");
  });

  it('shows a nickname as text only, never as markup', async () => {
    const server = createFakeServer();
    const tricky = '<img src=x onerror=alert(1)>';
    server.on('GET', '/guests', () => ok(guestList([guestRow('g1', tricky)])));
    const { container } = renderTab(server);
    expect((await screen.findByTestId('guest-nickname')).textContent).toBe(tricky);
    expect(container.querySelector('img')).toBeNull();
  });

  it('deletes from the card, says "지웠어요" and reads the list and history again', async () => {
    const server = createFakeServer();
    let listed = [guestRow('g1', '민지')];
    server.on('GET', '/guests', () => ok(guestList(listed)));
    server.on('GET', '/deletions', () => ok({ records: [] }));
    server.on('POST', '/deletions', () => {
      listed = [];
      return ok({ deletionId: 'd1', stepsDone: ['identity.revoke-access', 'identity.delete'] });
    });
    renderTab(server);
    const user = userEvent.setup();
    await user.click(await screen.findByTestId('guest-row-g1'));
    expect(screen.getByTestId('guest-card').textContent).toContain('민지 님의 기록');
    await user.click(screen.getByTestId('delete-guest-button'));
    await user.click(within(screen.getByTestId('delete-dialog')).getByTestId('delete-confirm'));
    expect((await screen.findByTestId('guests-toast')).textContent).toBe('지웠어요');
    expect(await screen.findByTestId('guests-empty')).toBeTruthy();
    expect(server.calls.find((c) => c.method === 'POST')?.body).toEqual({
      guestId: 'g1',
      requestedOn: null,
    });
    expect(server.count('GET', '/deletions')).toBe(2);
  });

  async function deleteFromCard(server: FakeServer, stepsSkipped: string[]) {
    let listed = [guestRow('g1', '민지')];
    server.on('GET', '/guests', () => ok(guestList(listed)));
    server.on('POST', '/deletions', () => {
      listed = [];
      return ok({
        deletionId: 'd1',
        stepsDone: ['identity.revoke-access', 'identity.delete'],
        stepsSkipped,
      });
    });
    renderTab(server);
    const user = userEvent.setup();
    await user.click(await screen.findByTestId('guest-row-g1'));
    await user.click(screen.getByTestId('delete-guest-button'));
    await user.click(within(screen.getByTestId('delete-dialog')).getByTestId('delete-confirm'));
    return (await screen.findByTestId('guests-toast')).textContent;
  }

  it('says which kinds were skipped when steps were not registered (BR4.2)', async () => {
    expect(
      await deleteFromCard(createFakeServer(), ['records.flowers-messages', 'photos.photos']),
    ).toBe('지웠어요. 꽃·메시지, 사진은 아직 저장하는 곳이 없어 건너뛰었어요');
  });

  it('says plainly "지웠어요" when nothing was skipped', async () => {
    expect(await deleteFromCard(createFakeServer(), [])).toBe('지웠어요');
  });

  it('names a single skipped kind with the right particle, and never shows a step id', async () => {
    expect(await deleteFromCard(createFakeServer(), ['records.flowers-messages'])).toBe(
      '지웠어요. 꽃·메시지는 아직 저장하는 곳이 없어 건너뛰었어요',
    );
    cleanup();
    const unknown = await deleteFromCard(createFakeServer(), ['other.step']);
    expect(unknown).toBe('지웠어요. 일부 기록은 아직 저장하는 곳이 없어 건너뛰었어요');
    expect(unknown).not.toContain('other.step');
  });
});
