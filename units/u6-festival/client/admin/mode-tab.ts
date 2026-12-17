/**
 * U6's C5 admin tab registration (frontend-components ModeTab). apps/web/admin puts it in
 * the tab list before the console mounts. Order 60 comes after U3's guests (30), U4's
 * messages (40) and U5's photos (50).
 */
import type { AdminTabRegistration } from '@contracts/admin-console-slots';
import { COPY } from '../copy';
import { ModeTab } from './ModeTab';
import './mode-tab.css';

export const MODE_TAB: AdminTabRegistration = {
  id: 'mode',
  order: 60,
  label: COPY.admin.tab,
  component: ModeTab,
};
