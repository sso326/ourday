/**
 * A1 admin login (BR1.1, BR1.2, BR1.8, BR5.2). LOCKED, LOGIN_BUSY and network
 * failures keep what was typed; only INVALID_LOGIN clears the password.
 * Login id and password only: no sign-up, no password reset, no "keep me signed in" (the session is always
 * 60 days). Errors are tied to their field for screen readers and carry a
 * mark, not colour alone.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AdminSessionEndReason } from '@contracts/admin-console-slots';
import type { AdminConsoleApi, AdminIdentity } from '../admin-api';
import { COPY } from '../copy';
import { fieldValue, focusElement } from '../form-helpers';

export interface AdminLoginScreenProps {
  readonly api: Pick<AdminConsoleApi, 'login'>;
  /** Why the console came back here, if it did. */
  readonly notice: AdminSessionEndReason | null;
  onSignedIn(admin: AdminIdentity): void;
}

const ERROR_MARK = '✕';

export function AdminLoginScreen({ api, notice, onSignedIn }: AdminLoginScreenProps) {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ loginId: boolean; password: boolean }>({
    loginId: false,
    password: false,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focusPassword, setFocusPassword] = useState(0);
  const loginIdRef = useRef<unknown>(null);
  const passwordRef = useRef<unknown>(null);

  useEffect(() => {
    if (focusPassword > 0) focusElement(passwordRef.current);
  }, [focusPassword]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const missing = { loginId: loginId.trim() === '', password: password === '' };
    setFieldErrors(missing);
    setFormError(null);
    if (missing.loginId || missing.password) {
      focusElement(missing.loginId ? loginIdRef.current : passwordRef.current);
      return;
    }
    setSubmitting(true);
    const result = await api.login(loginId, password);
    setSubmitting(false);
    if (result.ok) {
      onSignedIn(result.value);
      return;
    }
    if (result.error.code === 'INVALID_LOGIN') {
      setFormError(COPY.login.invalid);
      setPassword('');
      setFocusPassword((n) => n + 1);
    } else if (result.error.code === 'LOCKED') {
      setFormError(COPY.login.locked);
    } else if (result.error.code === 'LOGIN_BUSY') {
      // BR1.1: the server is busy comparing; keep both fields so they can just retry.
      setFormError(COPY.login.busy);
    } else {
      setFormError(COPY.login.network);
    }
  }

  return (
    <main className="admin-page admin-login" data-testid="admin-login">
      <section className="admin-card admin-login-card">
        <h1 className="admin-title">{COPY.appTitle}</h1>
        <h2 className="admin-subtitle">{COPY.login.title}</h2>
        {notice === 'SESSION_EXPIRED' && (
          <p className="admin-notice" role="status" data-testid="login-notice">
            {COPY.login.sessionExpired}
          </p>
        )}
        <form className="admin-form" noValidate onSubmit={(event) => void submit(event)}>
          <label className="admin-label" htmlFor="admin-login-id">
            {COPY.login.loginId}
          </label>
          <input
            id="admin-login-id"
            ref={(element) => {
              loginIdRef.current = element;
            }}
            className="admin-input"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={loginId}
            onChange={(event) => setLoginId(fieldValue(event.currentTarget))}
            aria-invalid={fieldErrors.loginId}
            aria-describedby={fieldErrors.loginId ? 'admin-login-id-error' : undefined}
            data-testid="login-id-input"
          />
          {fieldErrors.loginId && (
            <p id="admin-login-id-error" className="admin-field-error" data-testid="login-id-error">
              <span aria-hidden="true">{ERROR_MARK} </span>
              {COPY.login.emptyLoginId}
            </p>
          )}

          <label className="admin-label" htmlFor="admin-password">
            {COPY.login.password}
          </label>
          <input
            id="admin-password"
            ref={(element) => {
              passwordRef.current = element;
            }}
            className="admin-input"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(fieldValue(event.currentTarget))}
            aria-invalid={fieldErrors.password || formError === COPY.login.invalid}
            aria-describedby={
              fieldErrors.password
                ? 'admin-password-error'
                : formError
                  ? 'admin-login-error'
                  : undefined
            }
            data-testid="password-input"
          />
          {fieldErrors.password && (
            <p id="admin-password-error" className="admin-field-error" data-testid="password-error">
              <span aria-hidden="true">{ERROR_MARK} </span>
              {COPY.login.emptyPassword}
            </p>
          )}

          {formError && (
            <p
              id="admin-login-error"
              className="admin-form-error"
              role="alert"
              data-testid="login-error"
            >
              <span aria-hidden="true">{ERROR_MARK} </span>
              {formError}
            </p>
          )}

          <button
            className="admin-button admin-button-primary"
            type="submit"
            disabled={submitting}
            data-testid="login-submit"
          >
            {submitting ? COPY.login.submitting : COPY.login.submit}
          </button>
        </form>
      </section>
    </main>
  );
}
