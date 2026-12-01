// Define the colors object with literal types and common aliases.
const colors: Record<string, string> = {
  primary: "this:primary",
  secondary: "this:secondary",
  info: "this:info",
  success: "this:success",
  warning: "this:warning",
  error: "this:error",
  danger: "this:error",
  neutral: "this:secondary",
  gray: "this:secondary",
  slate: "this:secondary",
  amber: "this:warning",
  emerald: "this:success",
  indigo: "this:primary",
  purple: "this:secondary",
};

// Derive a union type of the keys.
export type ColorKey =
  | "primary"
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "error"
  | "danger"
  | "neutral"
  | "gray"
  | "slate"
  | "amber"
  | "emerald"
  | "indigo"
  | "purple";

/**
 * Returns the class name for the specified color.
 *
 * @param color - The color key to look up.
 * @returns The corresponding class name for the color.
 */
export function setThisClass(color: ColorKey | string): string {
  const normalized = String(color || "").toLowerCase().trim();
  const className = colors[normalized];
  if (!className) {
    // Graceful fallback to avoid crashing React component trees
    return colors.primary;
  }
  return className;
}
