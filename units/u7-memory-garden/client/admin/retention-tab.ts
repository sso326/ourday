/**
 * U7's C5 admin tab registration (frontend-components RetentionTab). apps/web/admin puts it
 * in the tab list before the console mounts. Order 70 comes after U3's guests (30), U4's
 * messages (40), U5's photos (50) and U6's mode (60).
 */
import type { AdminTabRegistration } from '@contracts/admin-console-slots';
import { COPY } from './copy';
import { RetentionTab } from './RetentionTab';
import './retention-tab.css';

export const RETENTION_TAB: AdminTabRegistration = {
  id: 'retention',
  order: 70,
  label: COPY.tab,
  component: RetentionTab,
};
