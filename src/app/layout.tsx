import type { Metadata } from 'next';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '../styles/tailwind.css';
import '../styles/rock.css';
import '../styles/access.css';
import '../styles/workspace.css';
import { Toaster } from 'sonner';
export const metadata: Metadata = {
  // Sign-in, account and workspace pages inherit this. Only the public homepage opts in.
  robots: { index: false, follow: false },
  title: 'Rock Interviews | Live mock interviews',
  description:
    'Practice one-on-one with an interviewer, get personal feedback and prepare for your next opportunity.',
  icons: { icon: '/rock.svg' },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{const t=localStorage.getItem('interviewhub_theme');document.documentElement.classList.toggle('dark',t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches)}catch{}try{document.documentElement.classList.toggle('rock-compact',sessionStorage.getItem('rock_sidebar')==='compact')}catch{}",
          }}
        />
        {children}
        <Toaster richColors closeButton />
      </body>
    </html>
  );
}
