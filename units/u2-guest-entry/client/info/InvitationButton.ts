/**
 * C4 top buttons U2 registers (BR2.2, BR3.6): "청첩장 보기" opens the wedding info
 * sheet, "내 정보" opens the recovery code sheet. Text only: no approved
 * single-file icon is needed for a text button (FR13.1).
 */
import type { TopButtonRegistration } from '@contracts/guest-app-slots';
import { COPY } from '../copy';

export const WEDDING_INFO_SHEET_ID = 'wedding-info';
export const MY_INFO_SHEET_ID = 'my-info';

export const INVITATION_TOP_BUTTON: TopButtonRegistration = {
  id: 'wedding-info',
  order: 10,
  label: COPY.invitationButton,
  opensSheet: WEDDING_INFO_SHEET_ID,
};

export const MY_INFO_TOP_BUTTON: TopButtonRegistration = {
  id: 'my-info',
  order: 20,
  label: COPY.myInfoButton,
  opensSheet: MY_INFO_SHEET_ID,
};
