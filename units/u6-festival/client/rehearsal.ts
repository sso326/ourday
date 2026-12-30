export function isPreview(host: string) {
  return ['ourday-preview.fly.dev', 'localhost', '127.0.0.1'].includes(host);
}
export function isRehearsal(location: Pick<Location, 'hostname' | 'search'>) {
  return (
    isPreview(location.hostname) && new URLSearchParams(location.search).get('rehearsal') === '1'
  );
}
