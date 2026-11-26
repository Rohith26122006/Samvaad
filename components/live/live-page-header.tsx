export function LivePageHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">{title}</h1>
      {description && <p className="mt-1 text-sm text-zinc-400 sm:text-base">{description}</p>}
    </header>
  );
}
