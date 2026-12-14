import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-content-center p-6 gap-5">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p>Check the address or return to Rock Interviews.</p>
      <Link className="primary" href="/">
        Back to sign in
      </Link>
    </main>
  );
}
