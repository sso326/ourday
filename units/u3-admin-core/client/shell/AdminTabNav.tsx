/**
 * Tab navigation (BR5.1): bottom bar on phones, left menu on wider screens
 * (CSS). The bar shows even with a single tab, so later tabs land in the same place.
 */
import type { AdminTabRegistration } from '@contracts/admin-console-slots';
import { COPY } from '../copy';

export interface AdminTabNavProps {
  readonly tabs: readonly AdminTabRegistration[];
  readonly activeId: string | null;
  onSelect(id: string): void;
}

export function AdminTabNav({ tabs, activeId, onSelect }: AdminTabNavProps) {
  return (
    <nav className="admin-tabs" aria-label={COPY.shell.tabs} data-testid="admin-tabs">
      <ul className="admin-tab-list">
        {tabs.map((tab) => (
          <li key={tab.id}>
            <button
              type="button"
              className="admin-tab"
              aria-current={tab.id === activeId ? 'page' : undefined}
              onClick={() => onSelect(tab.id)}
              data-testid={`admin-tab-${tab.id}`}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
