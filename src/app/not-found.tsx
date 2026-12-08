import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md rounded-lg border border-line bg-slate p-8 text-center">
      <p className="font-mono text-xs text-faint">404</p>
      <h1 className="mt-2 text-lg font-semibold">Page not found</h1>
      <Link href="/vote" className="mt-6 inline-block rounded bg-ink px-4 py-2 text-sm font-medium text-obsidian hover:opacity-90">
        Back to voting
      </Link>
    </div>
  );
}
