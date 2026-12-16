import type { Metadata } from 'next';
import SignIn, { type AuthParams } from './sign-up-login-screen/page';
import Landing from '@/components/Landing';
import { homepage, website } from '@/lib/publicSite';

type Props = { searchParams: Promise<AuthParams> };
function isAuth({ role, setup, register, book }: AuthParams) {
  return Boolean(role || setup || register || book);
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  if (isAuth(await searchParams)) return {};
  const title = 'Rock Interviews | Live Mock Interviews & Personal Feedback';
  const description =
    'Practice one-on-one with an interviewer in React, Python, system design, HR and more. Try a sample question, book a live session and get written feedback.';
  return {
    title,
    description,
    alternates: { canonical: homepage },
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: {
      type: 'website',
      siteName: website.name,
      url: homepage,
      title,
      description,
      images: [
        {
          url: homepage + 'interviewer.webp',
          width: 1120,
          height: 696,
          alt: 'A mock interview on Rock Interviews',
        },
      ],
    },
  };
}

export default async function Home({ searchParams }: Props) {
  if (isAuth(await searchParams)) return <SignIn searchParams={searchParams} />;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }}
      />
      <Landing />
    </>
  );
}
