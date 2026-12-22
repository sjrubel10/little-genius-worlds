/** Browsers have no keychain. This is only for the development preview; it holds the cloud sign-in session. */
export const getItem = async (key: string) => window.localStorage.getItem(key);
export const setItem = async (key: string, value: string) => window.localStorage.setItem(key, value);
export const removeItem = async (key: string) => window.localStorage.removeItem(key);
