/**
 * U5 screen copy (Korean only, NFR5). Taken as written from the refined mockups G11
 * (guest photo sheet) and A4 (admin photo review) and from frontend-components.md.
 * Lines marked Proposed there are Proposed here too.
 */
export const COPY = {
  dockLabel: '사진 올리기',
  /** The dock button in Memory Garden, where the sheet only shows photos (U7 BR2.2). */
  dockLabelMemory: '사진 보기',
  sheetTitle: '사진',
  emptyCollection: '아직 정원에 걸린 사진이 없어요',
  loadFailed: '사진을 불러오지 못했어요',
  retry: '다시 시도',
  myPending: (n: number) => `확인을 기다리는 사진 ${n}장`,
  photoAlt: (nickname: string) => (nickname ? `${nickname}님이 올린 사진` : '하객이 올린 사진'),
  byNickname: (nickname: string) => nickname,
  viewerClose: '닫기',

  uploadTitle: '사진 올리기',
  uploadLimits: 'JPG, PNG, HEIC 한 장에 10MB까지',
  consent: '이 사진을 정원에 올리는 데 동의해요',
  consentHint: '두 사람이 확인한 뒤 정원에 보여요',
  consentNeeded: '동의해 주시면 올릴 수 있어요',
  pick: '사진 고르기',
  uploadsClosed: '지금은 사진 올리기가 잠시 닫혀 있어요',

  preparing: '사진을 준비하고 있어요',
  progress: (percent: number) => `${percent}%`,
  done: '올렸어요. 두 사람이 확인한 뒤 정원에 보여요',
  failed: '올리지 못했어요',
  tooLarge: '10MB가 넘는 사진이에요. 다른 사진을 골라 주세요',
  invalidFormat: 'JPG, PNG, HEIC 사진만 올릴 수 있어요',
  /** Proposed (frontend-components PhotoPicker). */
  unreadable: '이 브라우저에서는 이 사진을 올릴 수 없어요. 다른 사진을 골라 주세요',
  rateLimited: '잠시 뒤 다시 올려 주세요',

  admin: {
    tab: '사진',
    uploadsOpen: '사진 받기: 받는 중',
    pause: '멈추기',
    uploadsPaused: '멈춤',
    resume: '다시 받기',
    filter: { pending: '대기', approved: '승인', rejected: '거절' },
    filterCount: (label: string, n: number) => `${label} ${n}`,
    emptyPending: '확인할 사진이 없어요',
    emptyOther: '사진이 없어요',
    approve: '승인',
    reject: '거절',
    takeDown: '내리기',
    reapprove: '다시 승인',
    close: '닫기',
    failed: '처리하지 못했어요. 다시 눌러 주세요',
    loadFailed: '사진을 불러오지 못했어요',
    storageOff: '지금은 사진을 불러올 수 없어요',
    reload: '다시 불러오기',
    uploadedAt: (time: string) => `${time} 올림`,
  },
} as const;
