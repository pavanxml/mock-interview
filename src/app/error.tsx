'use client';
import Link from 'next/link';
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-screen place-content-center gap-4 p-6">
      <h1 className="text-2xl font-bold">We couldn’t load this page</h1>
      <p>Please check your connection and try again.</p>
      <button className="primary" onClick={reset}>
        Try again
      </button>
      <Link href="/">Back to sign in</Link>
    </main>
  );
}
