import axios from "axios";

const TOKEN_STORAGE_KEY = "stocksense_jwt";

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

const baseURL = import.meta.env.VITE_API_BASE_URL || "";

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 90_000,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Convenience wrapper matching StockSense's { success, data, error } API contract.
 */
export async function apiFetch(url, options = {}) {
  const method = (options.method || "GET").toLowerCase();
  const isFormData = options.body instanceof FormData;
  const data = options.body
    ? isFormData
      ? options.body
      : typeof options.body === "string"
      ? JSON.parse(options.body)
      : options.body
    : undefined;

  try {
    const response = await api.request({
      url,
      method,
      data,
      headers: {
        ...(isFormData ? { "Content-Type": "multipart/form-data" } : {}),
        ...(options.headers || {}),
      },
    });
    const payload = response.data;
    if (payload && payload.success === false) {
      throw new Error(payload?.error?.message || "Request failed");
    }
    return payload?.data ?? payload;
  } catch (err) {
    const serverMsg =
      err.response?.data?.error?.message ||
      err.response?.data?.message ||
      err.message ||
      "Network request failed";
    const wrapped = new Error(serverMsg);
    wrapped.status = err.response?.status;
    wrapped.code = err.response?.data?.error?.code;
    wrapped.details = err.response?.data?.error?.details;
    throw wrapped;
  }
}
