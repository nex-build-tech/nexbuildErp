// Import Dependencies
import { useEffect, useReducer, ReactNode } from "react";

// Local Imports
import axios from "@/utils/axios";
import { isTokenValid, setSession } from "@/utils/jwt";
import { AuthProvider as AuthContext, AuthContextType } from "./context";
import { User } from "@/@types/user";
import { applyTenantDocumentBranding } from "@/utils/themePalette";

// ----------------------------------------------------------------------

interface AuthAction {
  type:
    | "INITIALIZE"
    | "LOGIN_REQUEST"
    | "LOGIN_SUCCESS"
    | "LOGIN_ERROR"
    | "OTP_CHALLENGE"
    | "CANCEL_OTP"
    | "UPDATE_USER"
    | "LOGOUT";
  payload?: Partial<AuthContextType>;
}

// Initial state
const initialState: AuthContextType = {
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  errorMessage: null,
  otpChallenge: null,
  user: null,
  tenant: null,
  login: async () => {},
  verifyOtp: async () => {},
  resendOtp: async () => ({ success: true, message: "" }),
  exchangeSsoHandoff: async () => {},
  cancelOtp: () => {},
  logout: async () => {},
  refreshUser: async () => null,
};

// Reducer handlers
const reducerHandlers: Record<
  AuthAction["type"],
  (state: AuthContextType, action: AuthAction) => AuthContextType
> = {
  INITIALIZE: (state, action) => ({
    ...state,
    isAuthenticated: action.payload?.isAuthenticated ?? false,
    isInitialized: true,
    user: action.payload?.user ?? null,
    tenant: action.payload?.tenant ?? null,
    otpChallenge: null,
  }),

  LOGIN_REQUEST: (state) => ({
    ...state,
    isLoading: true,
    errorMessage: null,
  }),

  OTP_CHALLENGE: (state, action) => ({
    ...state,
    isLoading: false,
    errorMessage: null,
    otpChallenge: action.payload?.otpChallenge ?? null,
  }),

  CANCEL_OTP: (state) => ({
    ...state,
    isLoading: false,
    errorMessage: null,
    otpChallenge: null,
  }),

  LOGIN_SUCCESS: (state, action) => ({
    ...state,
    isAuthenticated: true,
    isLoading: false,
    errorMessage: null,
    otpChallenge: null,
    user: action.payload?.user ?? null,
    tenant: action.payload?.tenant ?? null,
  }),

  LOGIN_ERROR: (state, action) => ({
    ...state,
    errorMessage: action.payload?.errorMessage ?? "An error occurred",
    isLoading: false,
  }),

  UPDATE_USER: (state, action) => ({
    ...state,
    user: action.payload?.user ?? state.user,
    tenant: action.payload?.tenant ?? state.tenant,
  }),

  LOGOUT: (state) => ({
    ...state,
    isAuthenticated: false,
    otpChallenge: null,
    user: null,
    tenant: null,
  }),
};

// Reducer function
const reducer = (
  state: AuthContextType,
  action: AuthAction,
): AuthContextType => {
  const handler = reducerHandlers[action.type];
  return handler ? handler(state, action) : state;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Inactivity timeout limit: 30 minutes (in milliseconds)
  const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

  const logout = async (reason?: string) => {
    try {
      await axios.post("/auth/logout");
    } catch {
      // ignore
    } finally {
      setSession(null);
      window.localStorage.removeItem("nexbuild_last_activity");
      window.localStorage.removeItem("active_tenant_slug");
      dispatch({ type: "LOGOUT" });
      const query = reason ? `?reason=${encodeURIComponent(reason)}` : "";
      window.location.href = `/login${query}`;
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        let authToken = window.localStorage.getItem("authToken");
        let refreshToken = window.localStorage.getItem("refreshToken");
        const lastActivityStr = window.localStorage.getItem("nexbuild_last_activity");
        const lastActivity = lastActivityStr ? Number(lastActivityStr) : 0;
        const now = Date.now();

        // 1. If user was inactive for >= 30 min, force logout
        if (lastActivity > 0 && now - lastActivity >= INACTIVITY_TIMEOUT_MS) {
          setSession(null);
          window.localStorage.removeItem("nexbuild_last_activity");
          dispatch({
            type: "INITIALIZE",
            payload: {
              isAuthenticated: false,
              user: null,
              tenant: null,
            },
          });
          if (!window.location.pathname.includes("/login")) {
            window.location.href = "/login?reason=inactivity";
          }
          return;
        }

        // 2. If token expired but refreshToken exists and user is active, attempt silent refresh
        if (authToken && !isTokenValid(authToken) && refreshToken) {
          try {
            const refreshRes = await axios.post("/auth/refresh", { refreshToken });
            const resData = refreshRes.data?.data || refreshRes.data;
            if (resData?.accessToken) {
              authToken = resData.accessToken;
              refreshToken = resData.refreshToken || refreshToken;
              setSession(authToken, refreshToken);
              window.localStorage.setItem("nexbuild_last_activity", String(Date.now()));
            }
          } catch (e) {
            console.error("Silent refresh on init failed:", e);
            authToken = null;
          }
        }

        // 3. If token is valid, restore session
        if (authToken && isTokenValid(authToken)) {
          setSession(authToken, refreshToken);
          window.localStorage.setItem("nexbuild_last_activity", String(Date.now()));

          const response = await axios.get("/auth/me");
          const resData = response.data?.data || response.data;
          const user = resData?.user as User;
          const tenant = resData?.tenant;

          if (user) {
            user.name = user.fullName || user.username;
          }

          if (tenant) {
            applyTenantDocumentBranding(tenant);
            if (tenant.slug) {
              window.localStorage.setItem("active_tenant_slug", tenant.slug);
            }
          }

          dispatch({
            type: "INITIALIZE",
            payload: {
              isAuthenticated: true,
              user,
              tenant,
            },
          });
        } else {
          setSession(null);
          window.localStorage.removeItem("nexbuild_last_activity");
          dispatch({
            type: "INITIALIZE",
            payload: {
              isAuthenticated: false,
              user: null,
              tenant: null,
            },
          });
        }
      } catch (err) {
        console.error(err);
        setSession(null);
        window.localStorage.removeItem("nexbuild_last_activity");
        dispatch({
          type: "INITIALIZE",
          payload: {
            isAuthenticated: false,
            user: null,
            tenant: null,
          },
        });
      }
    };

    init();
  }, []);

  // ----------------------------------------------------------------------
  // Activity tracking & 30-minute inactivity auto-logout
  // ----------------------------------------------------------------------
  useEffect(() => {
    if (!state.isAuthenticated) return;

    let lastRecorded = Date.now();

    const recordActivity = () => {
      const now = Date.now();
      // Throttle localStorage updates to at most once every 5 seconds
      if (now - lastRecorded >= 5000) {
        lastRecorded = now;
        window.localStorage.setItem("nexbuild_last_activity", String(now));
      }
    };

    const checkInactivity = () => {
      const lastActivity = Number(
        window.localStorage.getItem("nexbuild_last_activity") || 0
      );
      if (lastActivity > 0 && Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS) {
        logout("inactivity");
      }
    };

    // User interaction events to track activity
    const activityEvents = [
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
      "mousemove",
    ];

    activityEvents.forEach((event) => {
      window.addEventListener(event, recordActivity, { passive: true });
    });

    // Check inactivity every 15 seconds
    const inactivityInterval = setInterval(checkInactivity, 15000);

    // Silent keep-alive / proactive refresh every 10 minutes while user is active
    const keepAliveInterval = setInterval(async () => {
      const lastActivity = Number(
        window.localStorage.getItem("nexbuild_last_activity") || 0
      );
      const isUserActive =
        lastActivity > 0 && Date.now() - lastActivity < INACTIVITY_TIMEOUT_MS;

      const refreshToken = window.localStorage.getItem("refreshToken");

      if (isUserActive && refreshToken) {
        try {
          const res = await axios.post("/auth/refresh", { refreshToken });
          const resData = res.data?.data || res.data;
          if (resData?.accessToken) {
            setSession(resData.accessToken, resData.refreshToken || refreshToken);
          }
        } catch {
          // Silent refresh error will be handled by axios interceptor if next call fails
        }
      }
    }, 10 * 60 * 1000);

    // Check on tab focus or visibility change
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const lastActivity = Number(
          window.localStorage.getItem("nexbuild_last_activity") || 0
        );
        if (
          lastActivity > 0 &&
          Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS
        ) {
          logout("inactivity");
        } else {
          recordActivity();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleVisibilityChange);

    return () => {
      activityEvents.forEach((event) => {
        window.removeEventListener(event, recordActivity);
      });
      clearInterval(inactivityInterval);
      clearInterval(keepAliveInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleVisibilityChange);
    };
  }, [state.isAuthenticated]);

  const applyAuthSession = (data: any) => {
    const authToken = data?.accessToken || data?.authToken;
    const refreshToken = data?.refreshToken;
    const user = data?.user as User;
    const tenant = data?.tenant;

    if (!authToken || !user) {
      throw new Error("Invalid response from server");
    }

    user.name = user.fullName || user.username;
    setSession(authToken, refreshToken);
    window.localStorage.setItem("nexbuild_last_activity", String(Date.now()));
    if (tenant?.slug) {
      window.localStorage.setItem("active_tenant_slug", tenant.slug);
    }

    if (tenant) {
      applyTenantDocumentBranding(tenant);
    }

    dispatch({
      type: "LOGIN_SUCCESS",
      payload: { user, tenant },
    });
  };

  const login = async (credentials: {
    username: string;
    password: string;
    otpCode?: string;
  }) => {
    dispatch({ type: "LOGIN_REQUEST" });

    try {
      const response = await axios.post("/auth/login", {
        ...credentials,
        clientType: "web",
      });
      const data = response.data?.data || response.data;

      // Check if MFA OTP is required
      if (data?.requireOtp || data?.require2fa) {
        const challenge = {
          userId: data.userId,
          username: data.username,
          fullName: data.fullName,
          phone: data.phone,
          message: data.message,
          mfaChallengeToken: data.mfaChallengeToken,
        };
        dispatch({
          type: "OTP_CHALLENGE",
          payload: { otpChallenge: challenge },
        });
        return challenge;
      }

      applyAuthSession(data);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        (err instanceof Error ? err.message : "Login failed");
      dispatch({
        type: "LOGIN_ERROR",
        payload: {
          errorMessage: Array.isArray(errMsg) ? errMsg.join(", ") : errMsg,
        },
      });
    }
  };

  const verifyOtp = async ({
    userId,
    otp,
    mfaChallengeToken,
  }: {
    userId: number;
    otp: string;
    mfaChallengeToken?: string;
  }) => {
    dispatch({ type: "LOGIN_REQUEST" });

    try {
      const response = await axios.post("/auth/otp/verify", {
        userId,
        otp,
        ...(mfaChallengeToken ? { mfaChallengeToken } : {}),
      });
      const data = response.data?.data || response.data;
      applyAuthSession(data);
    } catch (err: any) {
      const rawMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        (err instanceof Error ? err.message : "OTP verification failed");
      let errMsg = Array.isArray(rawMsg) ? rawMsg.join(", ") : rawMsg;
      if (typeof errMsg === "string" && (errMsg.includes("401") || errMsg.toLowerCase().includes("status code"))) {
        errMsg = "Invalid verification code. Please check your SMS and try again.";
      }
      dispatch({
        type: "LOGIN_ERROR",
        payload: {
          errorMessage: errMsg,
        },
      });
      throw err;
    }
  };

  const resendOtp = async (userId: number, mfaChallengeToken?: string) => {
    const res = await axios.post("/auth/otp/resend", {
      userId,
      ...(mfaChallengeToken ? { mfaChallengeToken } : {}),
    });
    return res.data;
  };

  const exchangeSsoHandoff = async (code: string) => {
    dispatch({ type: "LOGIN_REQUEST" });
    try {
      const response = await axios.post("/auth/sso/exchange", {
        handoffToken: code,
        code,
      });
      const data = response.data?.data || response.data;
      applyAuthSession(data);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        (err instanceof Error ? err.message : "Workspace SSO handoff failed");
      dispatch({
        type: "LOGIN_ERROR",
        payload: {
          errorMessage: Array.isArray(errMsg) ? errMsg.join(", ") : errMsg,
        },
      });
      throw err;
    }
  };

  const cancelOtp = () => {
    dispatch({ type: "CANCEL_OTP" });
  };

  const refreshUser = async (): Promise<User | null> => {
    const response = await axios.get("/auth/me");
    const resData = response.data?.data || response.data;
    const user = resData?.user as User;
    const tenant = resData?.tenant;

    if (user) {
      user.name = user.fullName || user.username;
      if (tenant) {
        applyTenantDocumentBranding(tenant);
      }
      dispatch({
        type: "UPDATE_USER",
        payload: { user, tenant },
      });
      return user;
    }

    return null;
  };

  if (!children) {
    return null;
  }

  return (
    <AuthContext
      value={{
        ...state,
        login,
        verifyOtp,
        resendOtp,
        exchangeSsoHandoff,
        cancelOtp,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext>
  );
}
