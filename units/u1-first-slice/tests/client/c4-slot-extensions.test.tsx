/**
 * C4 contract extensions for U4 (functional design "공유 계약과 다른 폴더에 필요한 변경" 2-3,
 * [Q3] A): garden layers, realtime subscriptions, sheet params, session, dock button
 * updates and approved asset URLs. Lives under tests/client because it renders U1's
 * shell (DOM code stays out of the Node typecheck).
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type {
  GardenLayerRegistration,
  GuestAppSlots,
  RealtimeSubscriptionRegistration,
  SheetProps,
} from '@contracts/guest-app-slots';
import { GuestAppShell } from '../../client/shell/GuestAppShell';
import { createSlotRegistry, type SlotRegistry } from '../../client/shell/slots';
import { bootWith, GARDEN_STATE } from './fixtures';

const ASSETS = [
  { id: 'INT-001', path: 'assets/pixel/interactions/flowers/guest-flowers.png' },
  { id: 'INT-002', path: 'assets/ui/bubbles/' },
];

function shellMarkup(slots: SlotRegistry): string {
  return renderToStaticMarkup(
    <GuestAppShell slots={slots} boot={bootWith()} gardenState={GARDEN_STATE}>
      <div data-testid="normal-garden">정원</div>
    </GuestAppShell>,
  );
}

const layer = (id: string): GardenLayerRegistration => ({
  id,
  attach: () => () => ({ handled: false, walk: true }),
});

const subscription = (id: string): RealtimeSubscriptionRegistration => ({
  id,
  types: ['flowerPlanted'],
  onMessage: () => undefined,
  onCatchUp: () => undefined,
});

function ParamsSheet({ params }: SheetProps) {
  return <p data-testid="params">{String(params?.['flowerId'] ?? 'none')}</p>;
}

describe('C4 slot extensions (U1 implements, U4 uses)', () => {
  it('draws exactly the same app frame as before when nothing is registered', () => {
    expect(shellMarkup(createSlotRegistry())).toBe(
      '<div class="od-shell" data-testid="guest-app-shell">' +
        '<main class="od-mode-area" data-testid="mode-area">' +
        '<div data-testid="normal-garden">정원</div>' +
        '</main></div>',
    );
  });

  it('refuses a garden layer or a realtime subscription registered twice under one id', () => {
    const slots: GuestAppSlots = createSlotRegistry();
    expect(slots.registerGardenLayer(layer('flowers')).ok).toBe(true);
    expect(slots.registerGardenLayer(layer('flowers'))).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_ID' },
    });
    expect(slots.registerRealtimeSubscription(subscription('flowers')).ok).toBe(true);
    expect(slots.registerRealtimeSubscription(subscription('flowers'))).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_ID' },
    });
  });

  it('openSheet(id, params) opens the registered sheet with its title and hands it the params', () => {
    const slots = createSlotRegistry();
    slots.registerSheet({ id: 'flower-card', title: '꽃 카드', component: ParamsSheet });
    expect(slots.openSheet('flower-card', { flowerId: 'flower-7' }).ok).toBe(true);
    const markup = shellMarkup(slots);
    expect(markup).toContain('<p data-testid="params">flower-7</p>');
    expect(markup).toContain('꽃 카드');
  });

  it('openSheet refuses a sheet nobody registered and opens nothing', () => {
    const slots = createSlotRegistry();
    expect(slots.openSheet('missing')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(shellMarkup(slots)).not.toContain('role="dialog"');
  });

  it('lets a piece rename, disable and annotate its dock button; unknown ids are NOT_FOUND', () => {
    const slots = createSlotRegistry();
    slots.registerActionDockButton({
      id: 'flower',
      order: 1,
      label: '꽃 심기',
      icon: 'INT-001',
      opensSheet: 'flower-plant',
      visibleWhen: () => true,
    });
    expect(
      slots.updateActionDockButton('flower', {
        disabled: true,
        note: '연결되면 심을 수 있어요',
      }).ok,
    ).toBe(true);
    let markup = shellMarkup(slots);
    expect(markup).toContain('aria-disabled="true"');
    expect(markup).toContain('꽃 심기');
    expect(markup).toContain('연결되면 심을 수 있어요');

    slots.updateActionDockButton('flower', { label: '내 꽃 보기', disabled: false, note: null });
    markup = shellMarkup(slots);
    expect(markup).toContain('내 꽃 보기');
    expect(markup).not.toContain('aria-disabled');
    expect(markup).not.toContain('연결되면 심을 수 있어요');

    expect(slots.updateActionDockButton('photo', { label: '사진' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('gives a URL only for approved assets; a folder entry needs one plain file name', () => {
    const slots: GuestAppSlots = createSlotRegistry({ assets: ASSETS });
    expect(slots.assetUrl('INT-001')).toBe('/assets/pixel/interactions/flowers/guest-flowers.png');
    expect(slots.assetUrl('INT-002', 'tail-down.svg')).toBe('/assets/ui/bubbles/tail-down.svg');
    expect(slots.assetUrl('INT-009')).toBeUndefined();
    expect(slots.assetUrl('INT-002')).toBeUndefined();
    expect(slots.assetUrl('INT-002', '../secret.svg')).toBeUndefined();
    expect(slots.assetUrl('INT-001', 'other.png')).toBeUndefined();
  });

  it('has no approved assets when the page carries no boot data', () => {
    expect(createSlotRegistry().assetUrl('INT-001')).toBeUndefined();
  });

  it('starts with no known guest and no connection, and tells listeners when that changes', () => {
    const slots = createSlotRegistry();
    expect(slots.getSession()).toEqual({ guestId: null, connected: false });
    const seen: unknown[] = [];
    const stop = slots.subscribeSession((session) => seen.push(session));
    slots.setSession({ guestId: 'guest-minji', connected: true });
    stop();
    slots.setSession({ guestId: 'guest-minji', connected: false });
    expect(seen).toEqual([{ guestId: 'guest-minji', connected: true }]);
    expect(slots.getSession()).toEqual({ guestId: 'guest-minji', connected: false });
  });
});
