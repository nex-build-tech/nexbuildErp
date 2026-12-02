import { useEffect } from "react";

/**
 * Enterprise Autofill & Password Shield
 * Completely disables browser password manager prompts (Chrome, Edge, Safari,
 * LastPass, 1Password, Bitwarden) across the entire application outside of the
 * official login screen.
 */
export function useDisablePasswordAutofill() {
  useEffect(() => {
    const shieldFormsAndInputs = () => {
      // 1. Tag all forms so password managers know they are NOT credential forms
      const forms = document.querySelectorAll("form");
      forms.forEach((form) => {
        if (form.id === "nexbuild-login-form") return;
        if (!form.getAttribute("autocomplete")) {
          form.setAttribute("autocomplete", "off");
        }
        form.setAttribute("data-lpignore", "true");
        form.setAttribute("data-form-type", "other");
        form.setAttribute("data-1p-ignore", "true");
      });

      // 2. Tag all inputs inside protected app to suppress credential auto-prompts
      const inputs = document.querySelectorAll("input:not([data-lpignore])");
      inputs.forEach((input) => {
        const form = input.closest("form");
        if (form && form.id === "nexbuild-login-form") return;

        input.setAttribute("data-lpignore", "true");
        input.setAttribute("data-1p-ignore", "true");
        if (input instanceof HTMLInputElement && input.type === "password") {
          input.setAttribute("autocomplete", "new-password");
        }
      });
    };

    shieldFormsAndInputs();

    // Observe dynamically mounted modals, tabs, and forms
    const observer = new MutationObserver((mutations) => {
      let shouldScan = false;
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          shouldScan = true;
          break;
        }
      }
      if (shouldScan) {
        shieldFormsAndInputs();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
    };
  }, []);
}
