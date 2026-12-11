/**
 * Admin account command, run on the server machine only (U3 BR1.7,
 * infrastructure-design cicd-pipeline.md "운영 작업"). Built to dist/admin-account.js.
 *
 *   node dist/admin-account.js create <loginId> <displayName>
 *   node dist/admin-account.js password <loginId>
 *   node dist/admin-account.js unlock <loginId> [reason ...]
 *
 * - The password is never an argument (it would stay in the shell history). It is
 *   typed twice on the terminal without being shown. Without a terminal the
 *   command refuses.
 * - Reads DATABASE_URL only. Prints result codes and ids, never the password,
 *   the connection string or anything else secret.
 */
import { createPgDatabase } from '../../../units/u1-first-slice/server/db/database';
import { systemClock } from '../../../units/u1-first-slice/server/clock';
import {
  changeAdminPassword,
  createAdminAccount,
  unlockAdminLogin,
} from '../../../units/u3-admin-core/server/access/account-commands';
import type { ServerLogger } from '../../../units/u3-admin-core/server/logger';

const USAGE = [
  '사용법:',
  '  node dist/admin-account.js create <아이디> <표시 이름>',
  '  node dist/admin-account.js password <아이디>',
  '  node dist/admin-account.js unlock <아이디> [이유]',
  '비밀번호는 인자로 받지 않습니다. 실행하면 화면에 보이지 않게 두 번 입력합니다.',
].join('\n');

/** Messages for the operator (Korean, like every human-facing text). */
const MESSAGES: Readonly<Record<string, string>> = {
  INVALID_LOGIN_ID: '아이디는 3~32자여야 해요.',
  INVALID_DISPLAY_NAME: '표시 이름은 1~20자여야 해요.',
  PASSWORD_TOO_SHORT: '비밀번호는 12자 이상이어야 해요.',
  PASSWORD_TOO_LONG: '비밀번호가 너무 길어요.',
  TOO_MANY_ACCOUNTS: '관리자 계정은 두 개까지만 만들 수 있어요.',
  DUPLICATE_LOGIN_ID: '같은 아이디가 이미 있어요.',
  NOT_FOUND: '그 아이디의 관리자 계정이 없어요.',
  INVALID_INPUT: '이유는 100자 이하로 적어 주세요.',
  INTERNAL: '데이터베이스에 닿지 못했어요. 잠시 뒤 다시 해 주세요.',
};

export type AdminAccountCommand =
  | { readonly kind: 'create'; readonly loginId: string; readonly displayName: string }
  | { readonly kind: 'password'; readonly loginId: string }
  | { readonly kind: 'unlock'; readonly loginId: string; readonly reason: string };

/** Null when the arguments do not fit one of the three forms. */
export function parseCommand(args: readonly string[]): AdminAccountCommand | null {
  const [kind, loginId, ...rest] = args;
  if (!loginId) return null;
  if (kind === 'create' && rest.length === 1 && rest[0]) {
    return { kind, loginId, displayName: rest[0] };
  }
  if (kind === 'password' && rest.length === 0) return { kind, loginId };
  if (kind === 'unlock') return { kind, loginId, reason: rest.join(' ') };
  return null;
}

/** An error whose message was written here and is safe to print. */
class OperatorError extends Error {
  override readonly name = 'OperatorError';
}

/** Reads one line from the terminal without echoing it. */
function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      reject(new OperatorError('비밀번호를 입력할 터미널이 없어요. 대화형 셸에서 실행해 주세요.'));
      return;
    }
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    let value = '';
    const finish = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write('\n');
    };
    function onData(chunk: string) {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          finish();
          resolve(value);
          return;
        }
        if (ch === '\u0003' || ch === '\u0004') {
          finish();
          reject(new OperatorError('입력을 그만두었어요.'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          value = [...value].slice(0, -1).join('');
          continue;
        }
        value += ch;
      }
    }
    stdin.on('data', onData);
  });
}

async function readNewPassword(): Promise<string> {
  const first = await readHidden('새 비밀번호: ');
  const second = await readHidden('한 번 더: ');
  if (first !== second) throw new OperatorError('두 비밀번호가 달라요. 아무것도 바꾸지 않았어요.');
  return first;
}

/** Event lines go to stdout as JSON, like the server's own log (ids only). */
const logger: ServerLogger = {
  info: (obj) => console.log(JSON.stringify({ level: 'info', ...obj })),
  warn: (obj) => console.log(JSON.stringify({ level: 'warn', ...obj })),
  error: (obj) => console.error(JSON.stringify({ level: 'error', ...obj })),
};

async function main(): Promise<number> {
  const command = parseCommand(process.argv.slice(2));
  if (!command) {
    console.error(USAGE);
    return 2;
  }
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('DATABASE_URL이 필요해요.');
    return 2;
  }

  const password = command.kind === 'unlock' ? '' : await readNewPassword();
  const db = createPgDatabase({ connectionString: databaseUrl });
  const deps = { db, clock: systemClock, logger };
  try {
    const result =
      command.kind === 'create'
        ? await createAdminAccount(deps, { ...command, password })
        : command.kind === 'password'
          ? await changeAdminPassword(deps, { loginId: command.loginId, password })
          : await unlockAdminLogin(deps, { loginId: command.loginId, reason: command.reason });
    if (!result.ok) {
      console.error(`${MESSAGES[result.error.code] ?? '바꾸지 못했어요.'} (${result.error.code})`);
      return 1;
    }
    const done: Record<AdminAccountCommand['kind'], string> = {
      create: '관리자 계정을 만들었어요.',
      password: '비밀번호를 바꾸고 그 계정의 로그인을 모두 끊었어요.',
      unlock: '로그인 잠금을 풀었어요.',
    };
    console.log(`${done[command.kind]} adminId=${result.value.adminId}`);
    return 0;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    // Only messages written here are printed; a library error may echo the connection string.
    console.error(
      error instanceof OperatorError
        ? error.message
        : `명령이 실패했어요. (${error instanceof Error ? error.name : typeof error})`,
    );
    process.exitCode = 1;
  },
);
