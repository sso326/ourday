import { useEffect, useRef, useState } from 'react';
import {
  BUBBLE_COOLDOWN_MS,
  BUBBLE_MAX_LENGTH,
  bubbleTextSchema,
} from '@contracts/garden-realtime';

import { GARDEN_REACTIONS } from './reaction-art';
import type { AvatarAnchor } from './viewport';
const GREETINGS = ['결혼 축하해요!', '두 분 행복하세요!', '반가워요!'];

export function BubbleComposer({
  anchor,
  connected,
  onOpen,
  send,
  reactionUrl,
  frameUrl,
  tailUrl,
}: {
  anchor: AvatarAnchor | null;
  connected: boolean;
  onOpen?: () => void;
  send: (text: string) => void;
  reactionUrl?: (file: string) => string | undefined;
  frameUrl?: string | undefined;
  tailUrl?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [cooldown, setCooldown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const parsed = bubbleTextSchema.safeParse(draft);
  const choose = (text: string) => {
    const message = bubbleTextSchema.safeParse(text);
    if (!connected || cooldown || !message.success) return;
    send(message.data);
    setDraft('');
    setOpen(false);
    setCooldown(true);
    timer.current = setTimeout(() => setCooldown(false), BUBBLE_COOLDOWN_MS);
  };
  return (
    <div className="od-bubble-control od-avatar-bubble-control">
      {anchor && <button
        type="button"
        className="od-avatar-bubble-trigger"
        style={{ left: anchor.x, top: anchor.y, width: anchor.width }}
        aria-label="말풍선"
        aria-expanded={open}
        title="내 캐릭터에게 말풍선 띄우기"
        disabled={!connected || cooldown}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen((value) => !value);
        }}
      ><span className={`od-avatar-bubble-icon${frameUrl && tailUrl ? ' od-avatar-pixel-bubble' : ''}`} aria-hidden="true">
          {frameUrl && tailUrl && <>
            <img className="od-avatar-bubble-frame" src={frameUrl} alt="" />
            <img className="od-avatar-bubble-tail" src={tailUrl} alt="" />
          </>}
          <span className="od-avatar-bubble-dots">···</span>
        </span></button>}
      {open && connected && (
        <section className="od-bubble-panel" aria-label="말풍선 보내기">
          <div className="od-bubble-heading">
            <strong>잠깐 인사하기</strong>
            <button type="button" aria-label="말풍선 닫기" onClick={() => setOpen(false)}>
              ×
            </button>
          </div>
          <p className="od-bubble-explanation">말풍선은 잠시 보이고 사라져요. 오래 남길 축하는 꽃에 적어 주세요.</p>
          <div className="od-bubble-reactions">
            {GARDEN_REACTIONS.map(([emoji, file]) => (
              <button
                type="button"
                key={emoji}
                onClick={() => choose(emoji)}
                aria-label={`이모지 ${emoji}`}
              >
                {reactionUrl?.(file) ? <img src={reactionUrl(file)} width={28} height={28} alt="" className="od-pixel" /> : emoji}
              </button>
            ))}
          </div>
          <div className="od-bubble-greetings">
            {GREETINGS.map((text) => (
              <button
                type="button"
                key={text}
                className="od-pill-button"
                onClick={() => choose(text)}
              >
                {text}
              </button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              choose(draft);
            }}
          >
            <input
              aria-label="말풍선 메시지"
              placeholder="짧은 한마디"
              maxLength={160}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button className="od-pill-button" disabled={!parsed.success || cooldown} type="submit">
              보내기
            </button>
          </form>
          <div className="od-bubble-footer">
            <small>저장되지 않아요</small>
            <small aria-label="글자 수">
              {[...draft.normalize('NFC')].length}/{BUBBLE_MAX_LENGTH}
            </small>
          </div>
        </section>
      )}
    </div>
  );
}
