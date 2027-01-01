import { useId } from "react";

/** One thing to change about an Account: what it is on the left, and how on the right. */
export function SettingsSection({
  children,
  description,
  title,
}: {
  children: React.ReactNode;
  description: string;
  title: string;
}) {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="grid gap-5 py-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:gap-12"
    >
      <div className="flex flex-col gap-2">
        <h2 className="eyebrow text-ink" id={id}>
          {title}
        </h2>
        <p className="text-ink-secondary max-w-[52ch] text-sm text-pretty">
          {description}
        </p>
      </div>
      <div className="flex min-w-0 flex-col items-start gap-4">{children}</div>
    </section>
  );
}

/** Why something failed, if it did. */
export function SettingsError({ children }: { children: string | null }) {
  return children === null ? null : (
    <p className="text-accent text-sm font-medium" role="alert">
      {children}
    </p>
  );
}
