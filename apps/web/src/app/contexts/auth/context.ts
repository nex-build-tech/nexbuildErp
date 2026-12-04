import { User } from "@/@types/user";
import { createSafeContext } from "@/utils/createSafeContext";

export interface TenantInfo {
  id?: number;
  name: string;
  slug: string;
  plan?: string;
  tagline?: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  loginBackgroundUrl?: string | null;
  faviconUrl?: string | null;
  loginHeading?: string | null;
  mfaEnabled?: boolean | null;
  modules?: Array<{ moduleCode: string; enabled: boolean }> | string[];
}

export interface OtpChallenge {
  userId: number;
  username: string;
  fullName?: string;
  phone?: string;
  message?: string;
  mfaChallengeToken?: string;
}

export interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  errorMessage: string | null;
  otpChallenge: OtpChallenge | null;
  user: User | null;
  tenant: TenantInfo | null;
  login: (credentials: { username: string; password: string; otpCode?: string }) => Promise<OtpChallenge | void>;
  verifyOtp: (payload: { userId: number; otp: string; mfaChallengeToken?: string }) => Promise<void>;
  resendOtp: (userId: number, mfaChallengeToken?: string) => Promise<{ success: boolean; message: string }>;
  exchangeSsoHandoff: (code: string) => Promise<void>;
  cancelOtp: () => void;
  logout: (reason?: string) => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

export const [AuthProvider, useAuthContext] =
  createSafeContext<AuthContextType>(
    "useAuthContext must be used within AuthProvider",
  );
