import Brand from '@/components/Brand';
import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="return-page">
      <div className="panel stack">
        <Brand />
        <b>404</b>
        <h1 className="text-3xl font-bold">Page not found</h1>
        <p>Check the address or return to Rock Interviews.</p>
        <Link className="primary" href="/">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
