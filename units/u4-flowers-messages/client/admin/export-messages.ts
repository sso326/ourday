import type { AdminMessage } from './MessagesTab';

// A UTF-8 BOM helps Excel open Korean. Neutralize spreadsheet formula prefixes before quoting.
export function messageCsv(messages: readonly AdminMessage[]): string {
  const field = (value: string) => {
    const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return (
    '\uFEFF' +
    [
      ['닉네임', '축하 메시지', '수정 시각 (UTC)'],
      ...messages
        .filter((message) => !message.hidden)
        .map((message) => [message.nickname, message.text, message.updatedAt]),
    ]
      .map((row) => row.map(field).join(','))
      .join('\r\n')
  );
}

export function saveMessageCsv(messages: readonly AdminMessage[]): void {
  const url = URL.createObjectURL(
    new Blob([messageCsv(messages)], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ourday-celebration-messages.csv';
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
