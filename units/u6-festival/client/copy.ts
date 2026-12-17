/**
 * U6 screen copy (frontend-components.md, rules.md BR4). Korean only (NFR5). Kept in one
 * place so screens and tests use the same words.
 */
export const COPY = {
  guest: {
    chip: '(*) Festival 진행 중',
    welcome: '지금 두 사람의 매화가 피었어요',
    welcomeClose: '알림 닫기',
    frameName: '축하 액자',
    pause: '멈춤',
    resume: '다시 보기',
    photoAlt: (nickname: string) => `${nickname}님이 올린 사진`,
    author: (nickname: string) => `- ${nickname}`,
    position: (index: number, total: number) => `${index} / ${total}`,
  },
  venue: {
    before: '곧 두 사람의 매화가 핍니다',
    thanks: '와 주셔서 고맙습니다',
    locked: '관리자 로그인이 풀렸어요',
    relogin: '다시 로그인',
  },
  admin: {
    tab: '모드',
    openVenue: '큰 화면 열기',
    modeNormal: '(o) 평소 정원',
    modeNormalEnded: '(o) 평소 정원 · Festival 끝남',
    modeFestival: '(*) Festival 진행 중',
    modeMemory: '(o) Memory Garden',
    memoryNote: '결혼식 날의 정원을 보기만 할 수 있어요',
    guestsPresent: (n: number) => `지금 정원에 하객 ${n}명`,
    venueConnected: '큰 화면 연결됨',
    venueDropped: (minutes: number) => `(!) 큰 화면 끊김 · ${minutes}분 전`,
    venueNeverOpened: '큰 화면 안 열림',
    previewTitle: 'Festival을 켜면 바뀌는 것',
    previewGuest: '하객 휴대폰: 매화 만개, 축하 액자',
    previewVenue: '큰 화면: 정원과 축하 액자',
    notReady: (ids: readonly string[]) =>
      `Festival 그림(${ids.join(', ')})이 승인되기 전이라 운영에서는 시작할 수 없어요`,
    holdStart: '길게 눌러 Festival 시작',
    holdEnd: '길게 눌러 Festival 끝내기',
    holdMemory: '길게 눌러 Memory Garden으로 바꾸기',
    holdLonger: '2초 동안 누르고 있어 주세요',
    countdown: {
      startFestival: (s: number) => `${s}초 뒤에 시작해요`,
      endFestival: (s: number) => `${s}초 뒤에 끝내요`,
      toMemory: (s: number) => `${s}초 뒤에 바꿔요`,
    },
    cancel: '취소',
    requesting: '바꾸는 중',
    undo: (remaining: string) => `되돌리기 ${remaining}`,
    memoryWarning: '바꾸면 하객이 꽃을 심거나 메시지를 쓸 수 없어요. 되돌릴 수 없어요',
    memoryBlocked: 'Festival을 끝낸 뒤에 바꿀 수 있어요',
    loading: '불러오는 중',
    reload: '다시 불러오기',
    errors: {
      MODE_TRANSITION_NOT_ALLOWED: '다른 관리자가 먼저 바꿨거나 지금은 바꿀 수 없어요',
      memoryRefused: '지금은 바꿀 수 없어요',
      FESTIVAL_NOT_READY: 'Festival 그림이 승인되기 전이라 운영에서는 시작할 수 없어요',
      UNDO_WINDOW_CLOSED: '되돌릴 수 있는 1분이 지났어요',
      NETWORK: '연결이 불안정해요. 다시 눌러 주세요',
    },
  },
} as const;
