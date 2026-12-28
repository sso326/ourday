/**
 * Korean screen copy (NFR5, BR1.2). Error codes map to copy here (functional-spec W1 table);
 * the server's developer messages are never shown.
 */
export const COPY = {
  welcomeTitleLines: ['두 사람의 정원에', '오신 걸 환영해요'],
  gardenName: '웨딩정원',
  preparing: '정원 준비 중이에요',
  preparingDetail: '하객 모습을 아직 준비하고 있어요. 조금 뒤에 다시 와 주세요.',
  presetGroup: '모습 고르기',
  selectedMark: '이 모습',
  customize: '모습 꾸미기',
  customizeTitle: '모습 꾸미기',
  resetLook: '처음 모습으로',
  useLook: '이 모습으로 선택',
  nameLabel: '이름',
  nameHint: '이름을 2~8자로 입력해 주세요',
  enter: '정원 들어가기',
  entering: '들어가는 중',
  passing: '아치를 지나고 있어요',
  retry: '다시 시도',
  tapToMove: '눌러서 움직여요',
  lookAdjusted: '모습 일부를 기본으로 바꿨어요',
  openedElsewhere: '다른 창에서 정원을 열었어요',
  reopenHere: '여기서 다시 열기',
  disconnected: '연결이 끊겼어요',
  reconnecting: '다시 연결하는 중',
  closeSheet: '닫기',
  viewFailed: '정원을 그리지 못했어요. 페이지를 다시 열어 주세요.',
  slotLabels: {
    skinTone: '피부색',
    hairStyle: '머리 모양',
    hairColor: '머리색',
    outfit: '옷',
    outfitColor: '옷 색',
    accessory: '소품',
  },
  tabs: { skin: '피부', hair: '머리 모양', outfit: '옷', accessory: '소품' },
} as const;

export type EntryErrorView =
  | { readonly kind: 'name'; readonly text: string }
  | { readonly kind: 'taken'; readonly text: string; readonly suggestion: string | null }
  | { readonly kind: 'avatar'; readonly text: string }
  | { readonly kind: 'general'; readonly text: string; readonly retry: boolean }
  | { readonly kind: 'locked'; readonly text: string };

export function errorView(code: string, suggestion: string | null): EntryErrorView {
  switch (code) {
    case 'BLANK':
      return { kind: 'name', text: '공백이 아닌 이름을 적어 주세요.' };
    case 'TOO_SHORT':
      return { kind: 'name', text: '이름은 두 글자 이상 적어 주세요.' };
    case 'TOO_LONG':
      return { kind: 'name', text: '이름은 8자 이하로 적어 주세요.' };
    case 'NICKNAME_TAKEN':
      return suggestion
        ? { kind: 'taken', text: '이미 쓰는 이름이에요. 이 이름은 어때요?', suggestion }
        : {
            kind: 'taken',
            text: '이미 쓰는 이름이에요. 다른 이름을 적어 주세요',
            suggestion: null,
          };
    case 'INVALID_AVATAR':
      return { kind: 'avatar', text: '모습을 다시 골라 주세요' };
    case 'RATE_LIMITED':
      return { kind: 'general', text: '잠시 뒤 다시 해 주세요', retry: false };
    case 'FORBIDDEN_ORIGIN':
      return { kind: 'general', text: '정원 링크로 다시 들어와 주세요', retry: false };
    case 'AVATARS_UNAVAILABLE':
      return { kind: 'locked', text: COPY.preparing };
    default:
      // INTERNAL, INVALID_REQUEST, no response: the same registration key is sent again.
      return { kind: 'general', text: '잠시 문제가 생겼어요. 다시 시도해 주세요', retry: true };
  }
}

/** "2월 27일" from "2027-02-27"; empty when the date is missing or malformed. */
export function weddingDateLabel(date: string | undefined): string {
  const match = date ? /^\d{4}-(\d{2})-(\d{2})$/.exec(date) : null;
  return match ? `${Number(match[1])}월 ${Number(match[2])}일` : '';
}
