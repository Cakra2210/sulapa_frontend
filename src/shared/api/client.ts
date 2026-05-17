import axios from "axios";
import { clearStoredAuthSession, getStoredAuthSession } from "@/shared/auth/sessionStorage";

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export const api = axios.create({ baseURL, withCredentials: true });

api.interceptors.request.use((config) => {
  const session = getStoredAuthSession();
  if (session?.user?.role) {
    config.headers = config.headers ?? {};
    config.headers["X-Active-Role"] = session.user.role;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) clearStoredAuthSession();
    return Promise.reject(error);
  }
);
