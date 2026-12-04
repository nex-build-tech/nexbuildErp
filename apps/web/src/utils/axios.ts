import axios, { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { JWT_HOST_API } from "@/configs/auth";
import { setSession } from "./jwt";
import { isPlatformHostname } from "./tenantHost";

const axiosInstance = axios.create({
  baseURL: JWT_HOST_API,
  withCredentials: true,
});

function shouldAttachHeaderFallback(url?: string): string | null {
  if (typeof window === "undefined") return null;
  const hostname = window.location.hostname.toLowerCase();
  // On real tenant subdomains or verified custom domains, Host header is authoritative.
  if (!isPlatformHostname(hostname)) {
    return null;
  }
  const cleanUrl = url || "";
  if (
    cleanUrl.includes("/public/tenant-config") ||
    cleanUrl.startsWith("/super-admin")
  ) {
    return null;
  }
  return localStorage.getItem("active_tenant_slug");
}

axiosInstance.interceptors.request.use((config) => {
  // Strip duplicate /api/v1 prefix if provided in url since baseURL already includes it
  if (config.url?.startsWith("/api/v1/")) {
    config.url = config.url.replace(/^\/api\/v1/, "");
  } else if (config.url?.startsWith("api/v1/")) {
    config.url = config.url.replace(/^api\/v1/, "");
  }

  // Attach X-Tenant only on platform/localhost apex fallback when active_tenant_slug is explicitly set
  const tenantSlugHeader = shouldAttachHeaderFallback(config.url);
  if (config.headers) {
    if (tenantSlugHeader) {
      config.headers["X-Tenant"] = tenantSlugHeader;
    } else {
      delete config.headers["X-Tenant"];
    }
  }

  return config;
});

// Refresh token concurrency management
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    const status = error.response?.status;
    const isAuthUrl =
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/refresh") ||
      originalRequest?.url?.includes("/auth/2fa") ||
      originalRequest?.url?.includes("/auth/otp") ||
      originalRequest?.url?.includes("/auth/sso/exchange") ||
      originalRequest?.url?.includes("/auth/password/") ||
      originalRequest?.url?.includes("/public/tenant-config");

    // Seamless silent refresh on 401 Unauthorized
    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthUrl) {
      const refreshToken = localStorage.getItem("refreshToken");
      const lastActivity = Number(localStorage.getItem("nexbuild_last_activity") || 0);
      const isInactive = lastActivity > 0 && Date.now() - lastActivity >= 30 * 60 * 1000;

      if (!refreshToken || isInactive) {
        setSession(null);
        localStorage.removeItem("nexbuild_last_activity");
        if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
          const reason = isInactive ? "inactivity" : "session_expired";
          window.location.href = `/login?reason=${reason}`;
        }
        const errData = error.response?.data as any;
        const rawMsg = errData?.message ?? errData?.error?.message ?? errData?.error;
        const msg =
          (Array.isArray(rawMsg) ? rawMsg.join(", ") : rawMsg) ||
          error.message;
        const customErr = new Error(msg);
        (customErr as any).response = error.response;
        return Promise.reject(customErr);
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshTenantHeader = shouldAttachHeaderFallback("/auth/refresh");
        const refreshResponse = await axios.post(
          `${JWT_HOST_API}/auth/refresh`,
          { refreshToken },
          {
            withCredentials: true,
            ...(refreshTenantHeader
              ? { headers: { "X-Tenant": refreshTenantHeader } }
              : {}),
          }
        );

        const resData = refreshResponse.data?.data || refreshResponse.data;
        const newAccessToken = resData?.accessToken;
        const newRefreshToken = resData?.refreshToken || refreshToken;

        if (newAccessToken) {
          setSession(newAccessToken, newRefreshToken);
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          }
          processQueue(null, newAccessToken);
          return axiosInstance(originalRequest);
        } else {
          throw new Error("Invalid token refresh response");
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setSession(null);
        localStorage.removeItem("nexbuild_last_activity");
        if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
          window.location.href = "/login?reason=session_expired";
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    const errorData = error.response?.data as any;
    const rawMsg =
      errorData?.message ??
      errorData?.error?.message ??
      errorData?.error;
    const message =
      (Array.isArray(rawMsg) ? rawMsg.join(", ") : rawMsg) ||
      error.message ||
      "Something went wrong";
    const customError = new Error(message);
    (customError as any).response = error.response;
    return Promise.reject(customError);
  }
);

export default axiosInstance;
