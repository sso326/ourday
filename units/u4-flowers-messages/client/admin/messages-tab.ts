/**
 * U4's C5 admin tab registration (functional-spec W5, frontend-components "MessagesTab").
 * apps/web/admin puts it in the tab list before the console mounts. Order 40 comes
 * after U3's guest tab (30), the same number as U4's C7 deletion step.
 */
import type { AdminTabRegistration } from '@contracts/admin-console-slots';
import { COPY } from '../copy';
import { MessagesTab } from './MessagesTab';
import './messages-tab.css';

export const MESSAGES_TAB: AdminTabRegistration = {
  id: 'messages',
  order: 40,
  label: COPY.admin.tab,
  component: MessagesTab,
};
