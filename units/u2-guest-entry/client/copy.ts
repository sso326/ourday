/**
 * U2 screen copy, Korean only (NFR5). Taken from the functional design and the
 * screen design (mockups G2, G3, G5, G6, G7, G8, G14). Server developer messages
 * are never shown.
 */
export const COPY = {
  // G5 / top button
  invitationButton: '청첩장 보기',
  weddingInfoTitle: '예식 정보',
  openInvitation: '청첩장 열기',
  // Privacy notice (G1, G5, G14)
  privacyTitle: '이 정원에 남는 것과 지우는 날',
  privacyShow: '보기',
  privacyHide: '접기',
  privacyKept: '이 정원에 남는 것: 이름, 모습, 꽃, 메시지, 사진',
  privacyUntil: (date: string) => `${date}에 모두 지워요`,
  privacyContact: (contact: string) => `지워 달라고 하려면: ${contact}`,
  // G2
  returningTitle: (nickname: string) => `다시 오셨네요, ${nickname}님`,
  gardenName: '두 사람의 정원',
  enterGarden: '정원으로 들어가기',
  // G3
  recoveryOpen: '코드로 이어 하기',
  recoveryTitle: '코드로 이어 하기',
  recoveryIntro: '처음 들어온 기기에서 받은 8자리 코드를 넣으면 같은 이름과 꽃으로 이어져요',
  recoveryLabel: '코드',
  recoveryHint: '숫자 0과 1, 영문 O와 I는 없어요',
  recoverySubmit: '이어 하기',
  recoverySubmitting: '확인하는 중',
  recoveryFormat: '8자리 코드를 넣어 주세요',
  recoveryInvalid: '맞지 않는 코드예요. 다시 확인해 주세요',
  recoveryLocked: '코드를 여러 번 틀려 10분 동안 쉬어요',
  recoveryRemaining: (seconds: number) =>
    `남은 시간 ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  recoveryNewName: '새 이름으로 들어가기',
  recoveryProblem: '잠시 문제가 생겼어요. 다시 시도해 주세요',
  recoveryWrongSite: '정원 링크로 다시 들어와 주세요',
  // G14
  myInfoButton: '내 정보',
  myInfoTitle: '내 정보',
  codeHeading: '다른 기기에서 이어 하는 코드',
  codeKeepSecret: '이 코드는 나만 알고 있어 주세요',
  codeFirstShown: '다른 기기에서 이어 하려면 이 코드가 필요해요. 내 정보에서 언제든 다시 볼 수 있어요.',
  codeCopy: '복사',
  codeCopied: '복사했어요',
  codeMissing: '이 기기에는 코드가 없어요',
  codeStale: '이 코드는 더 이상 쓰이지 않아요',
  codeUnverified: '지금도 쓰이는 코드인지 확인하지 못했어요',
  codeNew: '새 코드 받기',
  codeReplaceConfirm: '새 코드를 받으면 전에 받은 코드는 쓸 수 없어요',
  codeReplaceYes: '새 코드 받기',
  codeReplaceNo: '그만두기',
  codeIssueFailed: '코드를 받지 못했어요. 내 정보에서 다시 받을 수 있어요',
  codeLoading: '코드를 불러오는 중',
  // G8
  loadFailedTitle: '정원을 불러오지 못했어요',
  loadFailedDetail: '인터넷 연결을 확인하고 다시 시도해 주세요',
  retry: '다시 시도',
  // G6 and reconnect
  disconnectedTitle: '연결이 끊겼어요',
  disconnectedDetail: '10초마다 다시 연결하고 있어요',
  disconnectedFlowers: '꽃 심기는 연결되면 할 수 있어요',
  reconnectNow: '지금 다시 연결하기',
  showWeddingInfo: '예식 정보 보기',
  reconnected: '다시 연결됐어요',
  // G7
  gardenFullTitle: '지금은 정원이 가득 찼어요',
  gardenFullDetail: '잠시 뒤 다시 들어와 주세요',
  gardenFullCountdown: (seconds: number) => `${seconds}초 뒤에 저절로 다시 들어가 볼게요`,
  closeSheet: '닫기',
} as const;

const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

function parseDate(date: string | undefined): { y: number; m: number; d: number } | null {
  const match = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return { y, m, d };
}

/** "2027년 2월 27일 토요일"; empty for a missing or malformed date. */
export function fullDateLabel(date: string | undefined): string {
  const parts = parseDate(date);
  if (!parts) return '';
  const weekday = WEEKDAYS[new Date(Date.UTC(parts.y, parts.m - 1, parts.d)).getUTCDay()] ?? '';
  return `${parts.y}년 ${parts.m}월 ${parts.d}일 ${weekday}`;
}

/** "2028년 2월 27일"; empty for a missing or malformed date. */
export function dateLabel(date: string | undefined): string {
  const parts = parseDate(date);
  return parts ? `${parts.y}년 ${parts.m}월 ${parts.d}일` : '';
}

/** "2월 27일"; empty for a missing or malformed date. */
export function shortDateLabel(date: string | undefined): string {
  const parts = parseDate(date);
  return parts ? `${parts.m}월 ${parts.d}일` : '';
}

/** BR2.3: the invitation link opens only an https address. */
export function isHttpsUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.length > 0;
  } catch {
    return false;
  }
}
