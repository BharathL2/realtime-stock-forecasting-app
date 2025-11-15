const TOKEN_KEY = "auth_token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (error) {
    console.warn("getToken failed", error);
    return null;
  }
}

export function setToken(token) {
  try {
    if (!token) {
      localStorage.removeItem(TOKEN_KEY);
    } else {
      localStorage.setItem(TOKEN_KEY, token);
    }
  } catch (error) {
    console.warn("setToken failed", error);
  }
}

export function isAuthenticated() {
  return Boolean(getToken());
}
