/** "이름으로 찾기": filters the list already loaded (BR5.3). */
import { COPY } from '../copy';

export interface GuestSearchFieldProps {
  readonly value: string;
  onChange(value: string): void;
}

export function GuestSearchField({ value, onChange }: GuestSearchFieldProps) {
  return (
    <div className="admin-search">
      <label className="admin-label" htmlFor="admin-guest-search">
        {COPY.guests.search}
      </label>
      <input
        id="admin-guest-search"
        className="admin-input"
        type="search"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        autoComplete="off"
        data-testid="guest-search"
      />
    </div>
  );
}
