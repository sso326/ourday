/**
 * Admin console start (composition only). Other Units register their C5 tabs on
 * `registry` here before mounting (U4 messages, U5 photos, U6 mode, U7 기록 보관).
 * A duplicate tab id throws, and the console does not start (BR5.1).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminApp } from '../../../units/u3-admin-core/client/AdminApp';
import { createAdminConsoleApi } from '../../../units/u3-admin-core/client/admin-api';
import { GUESTS_TAB } from '../../../units/u3-admin-core/client/guests/GuestRecordsTab';
import { createAdminTabRegistry } from '../../../units/u3-admin-core/client/tab-registry';
import '../../../units/u3-admin-core/client/admin.css';
import { MESSAGES_TAB } from '../../../units/u4-flowers-messages/client/admin/messages-tab';
import { PHOTOS_TAB } from '../../../units/u5-photos/client/admin/photos-tab';
import { MODE_TAB } from '../../../units/u6-festival/client/admin/mode-tab';
import { RETENTION_TAB } from '../../../units/u7-memory-garden/client/admin/retention-tab';

const registry = createAdminTabRegistry([
  GUESTS_TAB,
  MESSAGES_TAB,
  PHOTOS_TAB,
  MODE_TAB,
  RETENTION_TAB,
]);

const root = document.getElementById('admin-root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <AdminApp api={createAdminConsoleApi()} tabs={registry.tabs()} />
    </StrictMode>,
  );
}
