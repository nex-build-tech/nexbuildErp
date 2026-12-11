import { RouteObject } from "react-router";

/**
 * Public routes configuration
 * These routes are accessible without authentication
 * Includes error pages, authentication pages, and other public content
 */
const publicRoutes: RouteObject = {
  id: "public",
  children: [
    {
      index: true,
      lazy: async () => ({
        Component: (await import("@/app/pages/Landing/EntryRoute")).default,
      }),
    },
    {
      path: "sso",
      lazy: async () => ({
        Component: (await import("@/app/pages/Auth/SsoExchange")).default,
      }),
    },
    {
      path: "privacy-policy",
      lazy: async () => ({
        Component: (await import("@/app/pages/PrivacyPolicy")).default,
      }),
    },
    {
      path: "trushift-app",
      lazy: async () => ({
        Component: (await import("@/app/pages/TrushiftLanding")).default,
      }),
    },
    {
      path: "trushift-app/ios",
      lazy: async () => ({
        Component: (await import("@/app/pages/TrushiftLanding/IosLanding")).default,
      }),
    },
    {
      path: "trushift-app/ios/privacy-policy",
      lazy: async () => ({
        Component: (await import("@/app/pages/TrushiftLanding/PrivacyPolicy")).default,
      }),
    },
    {
      path: "trushift-app/privacy-policy",
      lazy: async () => ({
        Component: (await import("@/app/pages/TrushiftLanding/PrivacyPolicy")).default,
      }),
    },
  ],
};

export { publicRoutes };
