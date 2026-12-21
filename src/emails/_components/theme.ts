import { pixelBasedPreset } from "react-email";
import type { TailwindConfig } from "react-email";

/**
 * The site's colour tokens (see `src/styles.css`) under the same names, as hex: email clients
 * don't resolve the site's CSS variables or `oklch()`. Keep them in step with the light theme.
 */
export const emailTailwind: TailwindConfig = {
  presets: [pixelBasedPreset],
  theme: {
    extend: {
      colors: {
        background: "#ffffff",
        foreground: "#0c0c09",
        primary: "#1d1d16",
        "primary-foreground": "#fbfbf9",
        "muted-foreground": "#7c7c67",
        border: "#e8e8e3",
      },
    },
  },
};
