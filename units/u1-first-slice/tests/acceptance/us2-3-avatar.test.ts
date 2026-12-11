// US2.3 Choose an avatar (approved catalog assets only).
import { afterEach, describe, expect, it } from 'vitest';
import { AVATAR_OPTIONS, AVATAR_BASE_ASSET_IDS } from '../../domain/avatar-options';
import { loadTestCatalog } from '../support/test-catalog';
import {
  readBoot,
  registerGuest,
  sendHttp,
  startTestServer,
  type TestServer,
} from '../support/test-server';

interface Boot {
  avatars: {
    locked: boolean;
    presets: Array<{ id: string; parts: Record<string, string> }>;
  };
}

function errorCode(json: unknown): string | undefined {
  return (json as { error?: { code?: string } } | null)?.error?.code;
}

describe('US2.3 아바타 고르기', () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it('AC2.3.1 Then 고를 수 있는 아바타가 모두 카탈로그에 status approved로 있다', async () => {
    server = await startTestServer();
    const page = await sendHttp(`${server.baseUrl}/garden`);
    const boot = readBoot(page.text) as Boot;
    const approved = new Set(
      loadTestCatalog()
        .assets.filter((a) => a.status === 'approved')
        .map((a) => a.id),
    );

    expect(boot.avatars.locked).toBe(false);
    expect(boot.avatars.presets).toHaveLength(4);
    for (const preset of boot.avatars.presets) {
      const assetIds = new Set<string>(AVATAR_BASE_ASSET_IDS);
      for (const partId of Object.values(preset.parts)) {
        for (const id of AVATAR_OPTIONS.find((o) => o.id === partId)?.assetIds ?? [])
          assetIds.add(id);
      }
      for (const id of assetIds) expect(approved.has(id), `${preset.id} uses ${id}`).toBe(true);
    }
  });

  it('AC2.3.1 When 승인 목록 밖의 프리셋을 보내면 Then INVALID_AVATAR로 거절한다', async () => {
    server = await startTestServer();
    const unknownPreset = await registerGuest(server, {
      nickname: '민지',
      presetId: 'preset-gold',
    });
    const missingSlot = await registerGuest(server, {
      nickname: '하늘',
      parts: { skinTone: 'skin-1', hairStyle: 'hair-short' },
    });

    expect(unknownPreset.status).toBe(400);
    expect(errorCode(unknownPreset.json)).toBe('INVALID_AVATAR');
    expect(errorCode(missingSlot.json)).toBe('INVALID_AVATAR');
  });

  it('AC2.3.1 When 승인 안 된 부품을 보내면 Then 그 슬롯만 프리셋 값으로 바꾸고 알려 준다 (BR3.2)', async () => {
    server = await startTestServer();
    const result = await registerGuest(server, {
      nickname: '바다',
      presetId: 'preset-2',
      parts: {
        skinTone: 'skin-3',
        hairStyle: 'hair-wave-bob',
        hairColor: 'hair-neon-pink',
        outfit: 'outfit-dress',
        outfitColor: 'outfit-rose',
        accessory: 'acc-corsage',
        wings: 'gold',
      },
    });

    expect(result.status).toBe(201);
    const body = result.json as {
      guest: { avatar: { parts: Record<string, string> } };
      adjustedSlots: string[];
    };
    expect(body.adjustedSlots).toEqual(['hairColor']);
    expect(body.guest.avatar.parts.hairColor).toBe('hair-black');
    expect(body.guest.avatar.parts.skinTone).toBe('skin-3');
    expect(body.guest.avatar.parts).not.toHaveProperty('wings');
  });

  it('AC2.3.3 Given 하객 아바타가 승인되기 전 Then 입장 화면이 잠기고 서버도 등록을 받지 않는다', async () => {
    server = await startTestServer({ catalog: 'locked' });
    const page = await sendHttp(`${server.baseUrl}/garden`);
    const boot = readBoot(page.text) as Boot;
    const result = await registerGuest(server, { nickname: '민지' });

    expect(boot.avatars.locked).toBe(true);
    expect(boot.avatars.presets).toEqual([]);
    expect(errorCode(result.json)).toBe('AVATARS_UNAVAILABLE');
    expect(result.cookie).toBeNull();
  });
});
