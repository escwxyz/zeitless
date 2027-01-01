import type { ReactNode } from "react";

/** A labelled value in a list of a Piece's details. */
export function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="border-hairline flex flex-col gap-1 border-t pt-3">
      <dt className="eyebrow text-ink-muted">{label}</dt>
      <dd className="text-ink text-sm">{children}</dd>
    </div>
  );
}
