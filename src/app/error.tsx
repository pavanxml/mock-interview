'use client';
import Brand from '@/components/Brand';
import Link from 'next/link';
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main className="return-page">
      <div className="panel stack">
        <Brand />
        <h1 className="text-2xl font-bold">We couldn’t load this page</h1>
        <p>Please check your connection and try again.</p>
        <button className="primary" onClick={reset}>
          Try again
        </button>
        <Link className="text-link" href="/">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
