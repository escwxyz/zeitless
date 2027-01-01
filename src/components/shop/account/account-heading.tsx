/** The title of a page of the Account. */
export function AccountHeading({
  aside,
  children,
}: {
  /** Beside the title, such as a count. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <header className="border-hairline flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b pb-5">
      <h1 className="font-editorial text-headline text-ink">{children}</h1>
      {aside}
    </header>
  );
}
