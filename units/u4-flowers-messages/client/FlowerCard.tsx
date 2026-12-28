/**
 * FlowerCard (G10): name, message and "D-n에 심음" (BR7.3). The message goes in as
 * a text node only, keeping line breaks and emoji; long text without spaces still
 * wraps inside the card (BR3.5, flowers.css). A hidden or missing message shows no
 * line. Realtime changes show at once while the card is open (W3 5).
 * The INT-002 tail is added only when approved (BR7.2); the card shows without it.
 * "메시지 고치기" / "메시지 붙이기" only on my flower while the garden takes writes; never in
 * Memory Garden, which is read only (U7 BR2.3).
 */
import { useEffect } from 'react';
import type { SheetProps } from '@contracts/guest-app-slots';
import { plantedDayLabel, WEDDING_DATE } from '../domain/planted-day';
import { COPY } from './copy';
import { useFlowerState, type FlowerStore } from './flower-store';

export interface FlowerCardProps extends SheetProps {
  readonly store: FlowerStore;
  /** INT-002 tail picture URL, or undefined when not approved. */
  readonly tailUrl: string | undefined;
  readonly openEdit: () => void;
  readonly returnLabel?: string;
}

export function FlowerCard(props: FlowerCardProps) {
  const { store, close } = props;
  const state = useFlowerState(store);
  const flowerId = typeof props.params?.flowerId === 'string' ? props.params.flowerId : null;
  const flower = flowerId ? state.flowers.get(flowerId) : undefined;

  // A flower that is gone (deleted guest, caught up) closes its card.
  useEffect(() => {
    if (!flower && state.loadState === 'ready') close();
  }, [flower, state.loadState, close]);
  if (!flower) return null;

  const mine = flower.flowerId === state.myFlowerId;
  const canWrite = state.writable && props.gardenState.mode !== 'memory';
  // Test or partial states may lack the wedding info; the wedding day is fixed (BR7.3).
  const weddingDate = props.gardenState.weddingInfo?.weddingDate || WEDDING_DATE;

  return (
    <article className="u4-card" data-testid="flower-card">
      {props.tailUrl && (
        <img
          className="u4-card-tail"
          src={props.tailUrl}
          alt=""
          aria-hidden="true"
          data-testid="flower-card-tail"
        />
      )}
      <header className="u4-card-head">
        <strong className="u4-card-name" data-testid="flower-card-name">
          {flower.nickname}
        </strong>
        <span className="u4-card-day" data-testid="flower-card-day">
          {plantedDayLabel(flower.plantedAt, weddingDate)}
        </span>
      </header>
      {flower.message && (
        <p className="u4-card-message" data-testid="flower-card-message">
          {flower.message.text}
        </p>
      )}
      <div className="u4-card-actions">
        {mine && canWrite && (
          <button
            type="button"
            className="od-pill-button"
            data-testid="flower-card-edit"
            onClick={props.openEdit}
          >
            {flower.message ? COPY.editMessage : COPY.addMessage}
          </button>
        )}
        <button
          type="button"
          className="od-pill-button"
          data-testid="flower-card-close"
          onClick={close}
        >
          {props.returnLabel ?? COPY.close}
        </button>
      </div>
    </article>
  );
}
