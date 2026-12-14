import api, { TOKEN_KEY } from "./api.js";

export async function register(name, email, password) {
  const { data } = await api.post("/auth/register", { name, email, password });
  return data;
}

export async function login(email, password) {
  const { data } = await api.post("/auth/login", { email, password });
  if (data?.access_token) {
    localStorage.setItem(TOKEN_KEY, data.access_token);
  }
  return data.access_token;
}

export async function getMe() {
  const { data } = await api.get("/auth/me");
  return data;
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

export default {
  register,
  login,
  getMe,
  logout,
};
