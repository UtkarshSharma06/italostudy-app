const KEY = 'italostudy_returning';
/** Left behind by the versions before this key was set for everyone. */
const OLDER = ['italostudy_auth_profile_v1', 'sb-jyjhpqtqbwtxxgijxetq-auth-token'];

/** Remembers that a student has been logged in with this browser. It stays after logging out. */
export const rememberStudent = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } };

export const isReturning = () => { try { return [KEY, ...OLDER].some((k) => localStorage.getItem(k)); } catch { return false; } };

/** New visitors get "Create account", students who were logged in here before get "Sign in". `?mode=` decides over both. */
export const startsWithSignIn = () => {
  const mode = new URLSearchParams(window.location.search).get('mode');
  return mode === 'signup' ? false : mode === 'login' ? true : isReturning();
};
