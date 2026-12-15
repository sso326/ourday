/**
 * U5's C5 admin tab registration (functional-spec W3, frontend-components PhotosTab).
 * apps/web/admin puts it in the tab list before the console mounts. Order 50 comes
 * after U4's messages tab (40), the same number as U5's C7 deletion step.
 */
import type { AdminTabRegistration } from '@contracts/admin-console-slots';
import { COPY } from '../copy';
import { PhotosTab } from './PhotosTab';
import './photos-tab.css';

export const PHOTOS_TAB: AdminTabRegistration = {
  id: 'photos',
  order: 50,
  label: COPY.admin.tab,
  component: PhotosTab,
};
