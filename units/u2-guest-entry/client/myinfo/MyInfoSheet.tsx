/**
 * G14 "내 정보" and the first recovery code (W4; BR3.4~BR3.7, [Q1] A).
 * - The raw code is only in this browser's storage. The server tells the number
 *   of the guest's live code; the stored code is shown only when guest and number
 *   match (domain/stored-code.ts).
 * - "새 코드 받기" asks first when a live code exists (BR3.7).
 * - First entry into the garden: a code is issued automatically only when this
 *   device has none for the guest AND the server has no live code; a live code
 *   elsewhere is never replaced silently (functional design review, Major).
 * - Storage failures are silent: the next open shows "이 기기에는 코드가 없어요".
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GardenState } from '@contracts/garden-state';
import type { SheetProps } from '@contracts/guest-app-slots';
import type { GuestProfile } from '@contracts/guest-identity';
import { formatRecoveryCode } from '../../domain/recovery-code';
import {
  chooseStoredCodeView,
  needsReplaceConfirmation,
  type CurrentCodeNumber,
  type StoredCodeView,
} from '../../domain/stored-code';
import { COPY } from '../copy';
import { PrivacyNotice } from '../entry/PrivacyNotice';
import { saveWeddingInfo } from '../info/wedding-info-cache';
import { SheetFrame } from '../ui/SheetFrame';
import type { U2ClientDeps } from '../u2-context';
import { readStoredCode, saveStoredCode } from './stored-recovery-code';

export const COPIED_NOTICE_MS = 3_000;

interface IssuedCode {
  readonly code: string;
  readonly credentialId: string;
}

export interface MyInfoContentProps {
  readonly deps: U2ClientDeps;
  readonly guest: GuestProfile;
  readonly gardenState: GardenState | null;
  /** A code issued a moment ago (first entry): shown without asking the server again. */
  readonly justIssued?: IssuedCode;
}

function toCurrent(result: Awaited<ReturnType<U2ClientDeps['api']['current']>>): CurrentCodeNumber {
  return result.ok ? { ok: true, credentialId: result.credentialId } : { ok: false };
}

export function MyInfoContent({ deps, guest, gardenState, justIssued }: MyInfoContentProps) {
  const [current, setCurrent] = useState<CurrentCodeNumber | null>(
    justIssued ? { ok: true, credentialId: justIssued.credentialId } : null,
  );
  const [view, setView] = useState<StoredCodeView | null>(
    justIssued ? { kind: 'visible', code: justIssued.code } : null,
  );
  const [confirming, setConfirming] = useState(false);
  const [showMemories, setShowMemories] = useState(false);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [avatarSaved, setAvatarSaved] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueFailed, setIssueFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const codeRef = useRef<HTMLParagraphElement>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (justIssued) return;
    let cancelled = false;
    void deps.api.current().then((result) => {
      if (cancelled) return;
      const number = toCurrent(result);
      setCurrent(number);
      setView(
        chooseStoredCodeView(readStoredCode(deps.localStorage, guest.guestId), guest.guestId, number),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [guest.guestId]);

  useEffect(
    () => () => {
      if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    },
    [],
  );

  async function issue() {
    setConfirming(false);
    setIssuing(true);
    setIssueFailed(false);
    const result = await deps.api.issue();
    setIssuing(false);
    if (!result.ok) {
      setIssueFailed(true);
      return;
    }
    saveStoredCode(deps.localStorage, {
      guestId: guest.guestId,
      credentialId: result.credentialId,
      code: result.code,
      savedAt: new Date().toISOString(),
    });
    setCurrent({ ok: true, credentialId: result.credentialId });
    setView({ kind: 'visible', code: result.code });
  }

  function askForNewCode() {
    if (needsReplaceConfirmation(current ?? { ok: false })) setConfirming(true);
    else void issue();
  }

  async function copy(code: string) {
    setCopyFailed(false);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      setCopyFailed(true);
      if (codeRef.current && typeof window.getSelection === 'function') {
        try {
          const range = document.createRange();
          range.selectNodeContents(codeRef.current);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
        } catch { /* the visible code can still be selected manually */ }
      }
      return;
    }
    setCopied(true);
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), COPIED_NOTICE_MS);
  }

  const shownCode = view?.kind === 'visible' || view?.kind === 'unverified' ? view.code : null;

  const AvatarEditor = deps.AvatarEditor;
  const MemoryPanel = deps.MemoryPanel;
  if (showMemories && MemoryPanel) return <div className="od-my-memories">
    <button type="button" className="od-link-button od-memory-back" onClick={() => setShowMemories(false)}>← 내 정보</button>
    <MemoryPanel guest={guest} gardenState={gardenState} />
  </div>;
  if (editingAvatar && AvatarEditor) return <AvatarEditor guest={guest} onCancel={() => setEditingAvatar(false)}
    onSaved={(updated) => { deps.guests.set(updated); setEditingAvatar(false); setAvatarSaved(true); }} />;

  return (
    <div className="od-my-info" data-testid="my-info">
      <div className="od-my-info-profile">
        <p className="od-my-info-name">{guest.nickname}</p>
        {AvatarEditor && <button type="button" className="od-secondary-button" onClick={() => { setAvatarSaved(false); setEditingAvatar(true); }}>모습 다시 꾸미기</button>}
      </div>
      {MemoryPanel && !justIssued && <button type="button" className="od-memory-entry" onClick={() => setShowMemories(true)}>
        <span aria-hidden="true">✿</span><span>나의 추억<small>정원 스탬프와 기념 카드</small></span><span aria-hidden="true">›</span>
      </button>}
      {avatarSaved && <p role="status" className="od-field-hint">새로운 모습으로 바꿨어요!</p>}
      {justIssued && (
        <p className="od-field-hint" data-testid="my-info-first">
          {COPY.codeFirstShown}
        </p>
      )}
      <section aria-label={COPY.codeHeading}>
        <p className="od-field-label">{COPY.codeHeading}</p>
        {view === null && <p data-testid="my-info-loading">{COPY.codeLoading}</p>}
        {shownCode && (
          <div className="od-my-info-code-row">
            <p
              ref={codeRef}
              className="od-my-info-code"
              data-testid="my-info-code"
              style={{ fontSize: 20, letterSpacing: '0.2em' }}
            >
              {formatRecoveryCode(shownCode)}
            </p>
            <button
              type="button"
              className="od-secondary-button"
              data-testid="my-info-copy"
              onClick={() => void copy(shownCode)}
            >
              {COPY.codeCopy}
            </button>
            {copyFailed && <p role="status" className="od-field-hint" data-testid="my-info-copy-failed">자동 복사가 어려워요. 코드를 길게 눌러 직접 복사해 주세요.</p>}
            {copied && (
              <span role="status" data-testid="my-info-copied">
                {COPY.codeCopied}
              </span>
            )}
          </div>
        )}
        {shownCode && <p className="od-field-hint">{COPY.codeKeepSecret}</p>}
        {view?.kind === 'unverified' && (
          <p className="od-entry-error" role="status" data-testid="my-info-unverified">
            {COPY.codeUnverified}
          </p>
        )}
        {view?.kind === 'missing' && <p data-testid="my-info-missing">{COPY.codeMissing}</p>}
        {view?.kind === 'stale' && <p data-testid="my-info-stale">{COPY.codeStale}</p>}
        {view !== null && view.kind !== 'visible' && !confirming && (
          <button
            type="button"
            className="od-secondary-button"
            data-testid="my-info-new-code"
            disabled={issuing}
            onClick={askForNewCode}
          >
            {COPY.codeNew}
          </button>
        )}
        {confirming && (
          <div className="od-confirm" role="alertdialog" data-testid="my-info-confirm">
            <p>{COPY.codeReplaceConfirm}</p>
            <button
              type="button"
              className="od-primary-button"
              data-testid="my-info-confirm-yes"
              onClick={() => void issue()}
            >
              {COPY.codeReplaceYes}
            </button>
            <button
              type="button"
              className="od-link-button"
              data-testid="my-info-confirm-no"
              onClick={() => setConfirming(false)}
            >
              {COPY.codeReplaceNo}
            </button>
          </div>
        )}
        {issueFailed && (
          <p className="od-entry-error" role="alert" data-testid="my-info-issue-failed">
            {COPY.codeIssueFailed}
          </p>
        )}
      </section>
      {gardenState && <PrivacyNotice weddingInfo={gardenState.weddingInfo} collapsible />}
    </div>
  );
}

/** C4 sheet "내 정보": the current guest comes from the shared store. */
export function createMyInfoSheet(deps: U2ClientDeps) {
  return function MyInfoSheet({ gardenState }: SheetProps) {
    const guest = useSyncExternalStore(deps.guests.subscribe, deps.guests.get, deps.guests.get);
    if (!guest) return <p data-testid="my-info-missing">{COPY.codeMissing}</p>;
    return <MyInfoContent deps={deps} guest={guest} gardenState={gardenState} />;
  };
}

type FirstVisitState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'shown'; readonly issued: IssuedCode }
  | { readonly kind: 'failed' };

/**
 * W4 steps 2~5, run once per guest per page (outside React, so a re-mount does
 * not issue twice).
 */
export function createFirstVisitFlow(deps: U2ClientDeps) {
  let state: FirstVisitState = { kind: 'idle' };
  const started = new Set<string>();
  const listeners = new Set<() => void>();
  const set = (next: FirstVisitState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => set({ kind: 'idle' }),
    async start(guestId: string): Promise<void> {
      if (started.has(guestId)) return;
      started.add(guestId);
      if (readStoredCode(deps.localStorage, guestId)) return;
      const current = await deps.api.current();
      if (!current.ok) {
        set({ kind: 'failed' });
        return;
      }
      // A live code made elsewhere is not replaced without asking (BR3.7).
      if (current.credentialId !== null) return;
      const issued = await deps.api.issue();
      if (!issued.ok) {
        set({ kind: 'failed' });
        return;
      }
      saveStoredCode(deps.localStorage, {
        guestId,
        credentialId: issued.credentialId,
        code: issued.code,
        savedAt: new Date().toISOString(),
      });
      set({ kind: 'shown', issued: { code: issued.code, credentialId: issued.credentialId } });
    },
  };
}

export interface GardenOverlayProps {
  readonly self: GuestProfile;
  readonly firstVisit: boolean;
  readonly gardenState: GardenState | null;
}

/** Over the garden: remembers the guest for "내 정보" and shows the first code once. */
export function createGardenOverlay(deps: U2ClientDeps) {
  const flow = createFirstVisitFlow(deps);
  return function GardenOverlay({ self, firstVisit, gardenState }: GardenOverlayProps) {
    useEffect(() => {
      deps.guests.set(self);
      if (firstVisit) void flow.start(self.guestId);
    }, [self, firstVisit]);
    useEffect(() => {
      if (gardenState) saveWeddingInfo(gardenState.weddingInfo, deps.localStorage);
    }, [gardenState]);
    const state = useSyncExternalStore(flow.subscribe, flow.get, flow.get);
    const [showFirstCode, setShowFirstCode] = useState(false);

    if (state.kind === 'shown' && !showFirstCode) {
      return (
        <aside className="od-first-code-tip" data-testid="first-code-tip">
          <p role="status">다른 기기에서도 이어 할 수 있도록 복구 코드를 준비했어요.</p>
          <button type="button" className="od-link-button" onClick={() => setShowFirstCode(true)}>코드 확인</button>
          <button type="button" className="od-link-button" aria-label="복구 코드 안내 닫기" onClick={flow.close}>나중에</button>
        </aside>
      );
    }
    if (state.kind === 'shown') {
      return (
        <SheetFrame title={COPY.myInfoTitle} onClose={() => { setShowFirstCode(false); flow.close(); }} testId="first-code-sheet">
          <MyInfoContent
            deps={deps}
            guest={self}
            gardenState={gardenState}
            justIssued={state.issued}
          />
        </SheetFrame>
      );
    }
    if (state.kind === 'failed') {
      return (
        <div className="od-garden-notice" role="status" data-testid="first-code-failed">
          <p>{COPY.codeIssueFailed}</p>
          <button
            type="button"
            className="od-link-button"
            data-testid="first-code-failed-close"
            onClick={flow.close}
          >
            {COPY.closeSheet}
          </button>
        </div>
      );
    }
    return null;
  };
}
