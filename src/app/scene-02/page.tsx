import Link from "next/link";

/**
 * Temporary development-only boundary destination for Scene 01's NEXT transition.
 * Scene 02 (the can-opening experience) is intentionally not implemented yet.
 */
export default function Scene02PlaceholderPage() {
  return (
    <main className="flex h-[100dvh] min-h-[100svh] w-full flex-col items-center justify-center bg-[#f8ede1] px-6 text-center text-[#3a1e2c]">
      <p className="font-sans text-xs uppercase tracking-[0.22em] opacity-65">
        Scene 02 Boundary (Development Placeholder)
      </p>
      <h1 className="font-display mt-3 text-4xl italic font-medium">
        Next Scene Not Yet Built
      </h1>
      <Link
        href="/"
        className="mt-8 inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#6a4350]/30 bg-white/80 px-7 py-3 font-sans text-xs font-medium uppercase tracking-[0.2em] text-[#3a1e2c] shadow-sm transition hover:bg-white"
      >
        ← Back to Title
      </Link>
    </main>
  );
}
