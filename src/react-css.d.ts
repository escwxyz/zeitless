import "react";

declare module "react" {
  // CSS custom properties in `style`, such as a stagger index: `style={{ "--i": 2 }}`
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
}
