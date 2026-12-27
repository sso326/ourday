import { useState } from 'react';
import { AVATAR_UPDATE_PATH, guestProfileSchema, type AvatarConfig, type GuestProfile } from '@contracts/guest-identity';
import { readBootFromDocument } from '../boot';
import { AvatarChoices } from './AvatarCustomizeSheet';
import type { AvatarAvailability } from '../../domain/avatar-catalog';

export interface GuestAvatarEditorProps {
  readonly guest: GuestProfile;
  readonly onSaved: (guest: GuestProfile) => void;
  readonly onCancel: () => void;
  readonly availability?: AvatarAvailability;
  readonly save?: (avatar: AvatarConfig) => Promise<GuestProfile | null>;
}

export async function saveGuestAvatar(avatar: AvatarConfig): Promise<GuestProfile | null> {
  try {
    const response = await fetch(AVATAR_UPDATE_PATH, {
      method: 'PATCH', credentials: 'same-origin',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(avatar),
    });
    if (!response.ok) return null;
    const result = guestProfileSchema.safeParse((await response.json()).guest);
    return result.success ? result.data : null;
  } catch { return null; }
}

export function GuestAvatarEditor({ guest, onSaved, onCancel, availability: supplied, save = saveGuestAvatar }: GuestAvatarEditorProps) {
  const [availability] = useState(() => supplied ?? readBootFromDocument(document).avatars);
  const [parts, setParts] = useState(() => ({ ...guest.avatar.parts }));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const presetId = availability.presets.find((p) => p.id === guest.avatar.presetId)?.id ?? availability.presets[0]?.id;
  const saveLook = async () => {
    if (!presetId || busy) return;
    setBusy(true);
    setFailed(false);
    const result = await save({ presetId, parts }).catch(() => null);
    if (result) onSaved(result);
    else { setFailed(true); setBusy(false); }
  };
  return (
    <section className="od-avatar-edit" aria-label="모습 꾸미기">
      <div className="od-avatar-edit-heading">
        <h3>모습 꾸미기</h3>
        <button type="button" className="od-link-button" disabled={busy} onClick={() => setParts({ ...guest.avatar.parts })}>원래 모습</button>
      </div>
      <fieldset disabled={busy || !presetId} className="od-avatar-edit-fields">
        <AvatarChoices availability={availability} parts={parts} onChange={(slot, value) => setParts((p) => ({ ...p, [slot]: value }))} />
      </fieldset>
      {failed && <p role="alert" className="od-entry-error">모습을 저장하지 못했어요. 다시 시도해 주세요.</p>}
      <div className="od-avatar-edit-actions">
        <button type="button" className="od-secondary-button" disabled={busy} onClick={onCancel}>취소</button>
        <button type="button" className="od-primary-button" disabled={busy || !presetId} onClick={() => void saveLook()}>{busy ? '저장 중…' : '이 모습으로 저장'}</button>
      </div>
    </section>
  );
}
