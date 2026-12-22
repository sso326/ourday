/** Text of the 기록 보관 tab (frontend-components.md RetentionTab, DeleteAllConfirm). */

/** Korean names of the C7 steps (DELETION_STEP_ORDER); an unknown id shows as it is. */
export const STEP_LABEL: Readonly<Record<string, string>> = {
  'identity.revoke-access': '접근 막기',
  'records.flowers-messages': '꽃·메시지',
  'photos.photos': '사진',
  'identity.delete': '하객 정보',
};

export const stepLabel = (id: string): string => STEP_LABEL[id] ?? id;

/** "2028년 3월 6일" for 2028-03-06. */
export function dateText(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return date;
  return `${Number(match[1])}년 ${Number(match[2])}월 ${Number(match[3])}일`;
}

/** The Korea-time date of an ISO instant, as YYYY-MM-DD. */
export function koreanDayOf(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export const COPY = {
  tab: '기록 보관',
  title: '기록 보관',
  intro: '약속한 날이 지나면 하객의 이름, 꽃, 메시지, 사진을 모두 지워요.',
  before: (requestedOn: string) => `${requestedOn}부터 지울 수 있어요`,
  open: (dueOn: string, daysLeft: number) =>
    daysLeft > 0
      ? `${dueOn}까지 지워야 해요 (${daysLeft}일 남음)`
      : `${dueOn}까지 지워야 해요 (오늘까지)`,
  overdue: '기한이 지났어요. 지금 모두 지워 주세요.',
  running: '지우는 중이에요. 이 화면을 닫아도 계속 지워요.',
  failed: (step: string) => `${step} 단계에서 멈췄어요`,
  stopped: '지우다가 멈췄어요',
  done: (date: string) => `${date}에 모두 지웠어요`,
  skipped: (steps: string) => `지우지 못한 기록이 있어요: ${steps}`,
  loading: '상태를 읽고 있어요',
  readError: '상태를 읽지 못했어요',
  retryRead: '다시 시도',
  deleteAll: '모두 지우기',
  rerun: '다시 실행',
  confirmTitle: '모두 지우기',
  confirmCounts: (g: number, f: number, p: number) =>
    `하객 ${g}명, 꽃 ${f}송이, 사진 ${p}장을 모두 지워요. 되돌릴 수 없어요`,
  confirmNoCounts: '수를 확인하지 못했어요. 그래도 모두 지우면 되돌릴 수 없어요',
  hold: '2초 동안 누르면 지워요',
  holdLonger: '2초 동안 누르고 있어 주세요',
  cancel: '취소',
  startError: '지우기를 시작하지 못했어요. 잠시 뒤 다시 해 주세요.',
  notReached: '아직 지울 수 있는 날이 아니에요.',
} as const;
