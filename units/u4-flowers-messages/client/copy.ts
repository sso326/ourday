/**
 * U4 screen copy, word for word from the functional design (functional-spec W2,
 * W4, W5, frontend-components.md) and mockups G4, G9, G10, A2. Korean only (NFR5).
 */
export const COPY = {
  dockPlant: '꽃 심기',
  chooseSpot: '내 주변에서 꽃 심을 자리를 골라 주세요',
  noNearbySpots: '주변에 빈자리가 없어요. 다른 곳으로 이동해 주세요',
  positionUnavailable: '아바타를 불러온 뒤 다시 시도해 주세요',
  cancel: '취소',
  plantQuestion: '이 자리에 심을까요?',
  messageLabel: '추억에 남길 축하 메시지 (선택, 60자까지)',
  messageLabelEdit: '메시지',
  plant: '심기',
  planting: '심는 중',
  planted: '꽃을 심었어요',
  save: '저장',
  saving: '저장하는 중',
  saved: '메시지를 고쳤어요',
  editMessage: '메시지 고치기',
  addMessage: '메시지 붙이기',
  close: '닫기',
  myFlower: '내 꽃',
  noMessage: '메시지 없음',
  flowerOf: (nickname: string) => `${nickname}의 꽃`,
  plantedList: '심은 꽃 목록',
  /** C4 sheet titles are fixed per sheet, so editing also shows "꽃 심기" in the frame. */
  sheetPlantTitle: '꽃 심기',
  sheetCardTitle: '꽃 카드',
  errors: {
    SPOT_TAKEN: '다른 분이 먼저 심었어요. 다른 자리를 골라 주세요',
    FLOWERS_FULL: '정원이 꽃으로 가득 찼어요',
    TOO_MANY_WRITES: '잠시 뒤 다시 해 주세요',
    MODE_CLOSED: '지금은 꽃을 심거나 메시지를 남길 수 없어요',
    MESSAGE_BLANK: '메시지를 적어 주세요',
    MESSAGE_INVALID: '쓸 수 없는 글자가 있어요',
    MESSAGE_TOO_LONG: '60자까지 적을 수 있어요',
    NO_FLOWER: '먼저 꽃을 심어 주세요',
    MESSAGE_HIDDEN: '이 메시지는 지금 고칠 수 없어요',
    /** The flower feature is off until the server starts again (BR1.6). */
    FLOWERS_UNAVAILABLE: '지금은 꽃을 불러올 수 없어요. 잠시 뒤 다시 해 주세요',
    /** INTERNAL, NETWORK and anything else (W2 7, W4 3 use the same words). */
    FAILED: '꽃을 심지 못했어요. 다시 시도해 주세요',
  },
  admin: {
    tab: '메시지',
    all: '전체',
    hiddenOnly: '숨긴 것만',
    hiddenChip: '숨김',
    hide: '숨기기',
    show: '다시 보이기',
    hiddenToast: '숨겼어요',
    undo: '되돌리기',
    empty: '아직 남겨진 메시지가 없어요',
    emptyHidden: '숨긴 메시지가 없어요',
    loading: '불러오는 중…',
    hideFailed: '숨기지 못했어요. 다시 시도해 주세요',
    /** Proposed: the design gives no words for a failed show; same shape as hideFailed. */
    showFailed: '다시 보이게 하지 못했어요. 다시 시도해 주세요',
    loadFailed: '메시지를 불러오지 못했어요. 다시 시도해 주세요',
    /** FLOWERS_UNAVAILABLE: the flower feature is off (BR1.6, frontend-components MessagesTab). */
    unavailable: '지금은 메시지를 불러올 수 없어요',
    retry: '다시 불러오기',
  },
} as const;

/** The words for an error code; FAILED for anything unknown. */
export function errorText(code: string): string {
  const known = COPY.errors as Readonly<Record<string, string>>;
  return known[code] ?? COPY.errors.FAILED;
}
