/**
 * Admin console copy (Korean only, NFR5, BR5.5), as frontend-components.md
 * gives it. Error codes and developer messages are never shown on screen.
 */
import type { Mode } from '@contracts/common';

/** What each deletion step removes, as the admin reads it (frontend-components.md). */
const SKIPPED_STEP_KINDS: Readonly<Record<string, string>> = {
  'records.flowers-messages': '꽃·메시지',
  'photos.photos': '사진',
};
/** For a step id the screen has no word for; a step id is never shown (BR5.5). */
const OTHER_RECORDS = '일부 기록';

/** 은 after a final consonant, 는 otherwise (Hangul syllables; 는 for anything else). */
function topicParticle(word: string): '은' | '는' {
  const code = word.charCodeAt(word.length - 1);
  const isSyllable = code >= 0xac00 && code <= 0xd7a3;
  return isSyllable && (code - 0xac00) % 28 !== 0 ? '은' : '는';
}

/** "꽃·메시지, 사진" for the given step ids, in their order, each kind once. */
function skippedKinds(stepIds: readonly string[]): string {
  const kinds = stepIds.map((id) => SKIPPED_STEP_KINDS[id] ?? OTHER_RECORDS);
  return [...new Set(kinds)].join(', ');
}

export const COPY = {
  appTitle: 'OUR DAY 관리',
  loading: '불러오는 중…',

  login: {
    title: '관리자 로그인',
    loginId: '아이디',
    password: '비밀번호',
    submit: '로그인',
    submitting: '로그인하는 중…',
    emptyLoginId: '아이디를 넣어 주세요',
    emptyPassword: '비밀번호를 넣어 주세요',
    invalid: '아이디나 비밀번호가 맞지 않아요',
    locked: '로그인을 잠시 막았어요. 15분 뒤에 다시 해 주세요',
    busy: '로그인 요청이 많아요. 잠시 뒤에 다시 해 주세요',
    network: '연결이 원활하지 않아요. 잠시 뒤 다시 해 주세요',
    sessionExpired: '로그인이 끝났어요. 다시 로그인해 주세요',
  },

  shell: {
    summaryFailed: '상태를 불러오지 못했어요',
    present: (n: number) => `지금 정원에 ${n}명`,
    logout: '로그아웃',
    tabs: '관리 메뉴',
  },

  modes: {
    normal: '평소 정원',
    festival: 'Festival 진행 중',
    memory: 'Memory Garden',
  } satisfies Record<Mode, string>,

  guests: {
    tabLabel: '하객',
    empty: '아직 정원에 들어온 하객이 없어요',
    error: '하객 목록을 불러오지 못했어요',
    partial: '일부 수를 불러오지 못했어요',
    reload: '다시 불러오기',
    search: '이름으로 찾기',
    noMatch: (query: string) => `'${query}' 이름의 하객이 없어요`,
    unknownCount: '?',
    open: (nickname: string) => `${nickname} 님의 기록 보기`,
    deleted: '지웠어요',
    /** "지웠어요. 꽃·메시지, 사진은 아직 저장하는 곳이 없어 건너뛰었어요" (BR4.2). */
    deletedWithSkips: (stepIds: readonly string[]) => {
      const kinds = skippedKinds(stepIds);
      return `지웠어요. ${kinds}${topicParticle(kinds)} 아직 저장하는 곳이 없어 건너뛰었어요`;
    },
    alreadyDeleted: '이미 지운 하객이에요',
  },

  card: {
    title: (nickname: string) => `${nickname} 님의 기록`,
    requestedOn: '삭제 요청 받은 날',
    requestedOnHint: '요청 없이 지울 때는 비워 두세요',
    delete: '이 하객 기록 지우기',
    deleteNote: '지우면 이름, 모습, 꽃, 메시지, 사진이 모든 화면과 저장소에서 사라져요',
    close: '닫기',
  },

  dialog: {
    title: (nickname: string) => `${nickname} 님의 기록을 지울까요?`,
    what: '이름, 모습, 꽃, 메시지, 사진이 지워져요.',
    irreversible: '되돌릴 수 없어요.',
    overSevenDays: '요청 받은 지 7일이 지났어요',
    confirm: '지우기',
    cancel: '취소',
    deleting: '지우는 중…',
    stepFailed: '일부만 지웠어요. 다시 시도해 주세요',
    retry: '다시 시도',
    futureDate: '오늘보다 뒤의 날짜는 넣을 수 없어요',
    network: '연결이 원활하지 않아요. 잠시 뒤 다시 해 주세요',
  },

  history: {
    title: '지운 기록',
    empty: '아직 지운 기록이 없어요',
    error: '지운 기록을 불러오지 못했어요',
    requestedOn: '요청 받은 날',
    completedOn: '지운 날',
    notFinished: '끝나지 않음',
    none: '—',
    overSevenDays: '7일 넘김',
    skipped: '건너뛴 단계 있음',
    retry: '다시 시도',
  },
} as const;
