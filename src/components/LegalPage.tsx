import { ArrowLeft, ExternalLink, ShieldCheck, Scale } from 'lucide-react';

type LegalKind = 'privacy' | 'terms';

const legalContent = {
  privacy: {
    eyebrow: 'YOUR DATA. YOUR CONTROL.',
    title: 'Privacy Policy',
    intro: 'This policy explains how KageDeck handles information when you use the web app.',
    sections: [
      {
        title: '1. Who operates KageDeck',
        body: 'KageDeck is an independent web application operated by Kage No Tsumi. For privacy questions, requests, or concerns, contact tsumikageno@gmail.com.',
      },
      {
        title: '2. Information KageDeck handles',
        body: 'KageDeck is designed to run primarily in your browser. Depending on the features you use, information may include:',
        bullets: [
          'Preferences and app data such as visualizer settings, favorites, saved repository details, and media URLs. These are stored in your browser storage so the app can remember them.',
          'A GitHub personal access token if you choose to connect a private repository. The token is kept in session storage for the current browser tab and is cleared when that tab session ends. Do not use a token with broader permissions than necessary.',
          'A Google account identity and Google Drive access token when you choose Google sign-in. The Drive access token is held in memory only and is not saved by KageDeck to local or session storage. You may need to reconnect after a page reload.',
          'Media files you select, drop, or open. Local video files saved through the app may be stored in your browser IndexedDB. Local audio files are handled in the current browser session.',
          'Technical request information may be processed by the hosting provider and the third-party services needed to deliver the app.',
        ],
      },
      {
        title: '3. Google Drive access',
        body: 'When you connect Google Drive, KageDeck uses Google sign-in and the Google Picker so you choose the individual files the app can access. The integration requests the drive.file scope; it is not designed to browse or scan your entire Drive. Selected media is retrieved by your browser for playback. Google handles authentication and Drive data under its own terms and privacy policy. You can remove KageDeck access from your Google Account at any time.',
        links: [{ label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' }, { label: 'Manage Google Account connections', href: 'https://myaccount.google.com/connections' }],
      },
      {
        title: '4. GitHub and other media sources',
        body: 'If you connect GitHub, KageDeck uses the repository information and, when supplied, your token to retrieve media from GitHub. If you add direct URLs, internet radio, Dropbox, Cloudflare R2, or Amazon S3 links, your browser connects to those services or hosts to retrieve the media. Those providers process requests under their own policies. Only connect sources you trust.',
      },
      {
        title: '5. Storage, retention, and deletion',
        body: 'Browser-stored preferences, saved links, and favorites remain on your device until you clear the app data or browser storage. A GitHub token remains in session storage for the current tab session. The Google Drive access token is memory-only and is cleared when the page session ends or you disconnect. You can remove locally saved media through the app where supported, or clear this site’s storage in your browser settings. Clearing browser data may remove preferences and saved media.',
      },
      {
        title: '6. Sharing and sale of information',
        body: 'KageDeck does not sell your personal information. KageDeck does not operate a service that publishes your selected media or repository contents to other users. Information is shared with Google, GitHub, media hosts, and the hosting provider only as needed for features you choose and for the app to operate. Their own privacy terms apply.',
      },
      {
        title: '7. Security',
        body: 'We use browser-based controls intended to limit credential persistence and request only the access needed for supported integrations. No website or storage method can be guaranteed completely secure. Keep access tokens private, use least-privilege credentials, and revoke any credential you believe has been exposed.',
      },
      {
        title: '8. Children and changes',
        body: 'KageDeck is a general-purpose media tool and is not directed to children under 13. This policy may be updated as the app changes. The “Last updated” date below indicates the latest revision.',
      },
      {
        title: '9. Contact',
        body: 'For questions or privacy requests, email tsumikageno@gmail.com.',
      },
    ],
  },
  terms: {
    eyebrow: 'USE IT RESPONSIBLY.',
    title: 'Terms of Service',
    intro: 'By accessing or using KageDeck, you agree to these terms. If you do not agree, do not use the app.',
    sections: [
      {
        title: '1. About KageDeck',
        body: 'KageDeck is a browser-based music player and looping visualizer operated by Kage No Tsumi. It lets you play media from sources you choose, including local files, GitHub repositories, Google Drive, direct links, supported cloud storage, and internet radio.',
      },
      {
        title: '2. Your content and permissions',
        body: 'You are responsible for the audio, video, images, repositories, and URLs you choose to access. You must own the content or have the permissions, licenses, and legal rights needed to use it. Do not use KageDeck to infringe copyright, bypass access controls, or access content without authorization.',
      },
      {
        title: '3. Third-party services',
        body: 'KageDeck may connect to services such as Google, Google Drive, GitHub, Dropbox, Cloudflare R2, Amazon S3, and internet radio providers. Your use of those services is also governed by their own terms. KageDeck does not control their availability, policies, content, or security. You are responsible for reviewing and complying with applicable third-party terms.',
      },
      {
        title: '4. Credentials and account security',
        body: 'You are responsible for the credentials and accounts you connect. Use the minimum permissions needed, keep tokens private, and revoke credentials if you suspect unauthorized use. KageDeck may limit or remove an integration if it becomes unsafe or unavailable.',
      },
      {
        title: '5. Acceptable use',
        body: 'You agree not to misuse the app, attempt to disrupt or compromise its operation, probe or bypass security controls, use it to distribute unlawful content, or violate the rights of others. Do not use KageDeck in a way that violates applicable laws or third-party service rules.',
      },
      {
        title: '6. Availability and changes',
        body: 'KageDeck is provided on an evolving, as-available basis. Features, integrations, and supported formats may change, be interrupted, or be discontinued without notice. We do not guarantee uninterrupted playback, compatibility with every media source, or permanent availability.',
      },
      {
        title: '7. Disclaimer',
        body: 'To the extent permitted by law, KageDeck is provided “as is” and “as available”, without warranties of any kind, express or implied. We do not guarantee that the app will be error-free, secure in every environment, or suitable for every purpose.',
      },
      {
        title: '8. Limitation of liability',
        body: 'To the extent permitted by applicable law, Kage No Tsumi will not be liable for indirect, incidental, special, consequential, or punitive damages, or for loss of data, content, access, or profits arising from use of or inability to use KageDeck. Nothing in these terms excludes liability that cannot legally be excluded.',
      },
      {
        title: '9. Suspension or termination',
        body: 'You may stop using KageDeck at any time and disconnect third-party accounts through the relevant service settings. We may suspend or restrict access where reasonably necessary to protect the app, users, or third-party services, or to comply with law.',
      },
      {
        title: '10. Changes and contact',
        body: 'These terms may be updated as KageDeck evolves. Continued use after an update means you accept the revised terms. Questions can be sent to tsumikageno@gmail.com.',
      },
    ],
  },
} satisfies Record<LegalKind, {
  eyebrow: string;
  title: string;
  intro: string;
  sections: Array<{
    title: string;
    body: string;
    bullets?: string[];
    links?: Array<{ label: string; href: string }>;
  }>;
}>;

export function LegalPage({ kind }: { kind: LegalKind }) {
  const content = legalContent[kind];
  const Icon = kind === 'privacy' ? ShieldCheck : Scale;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <a href="/" className="flex items-center gap-3 text-sm font-semibold tracking-[0.22em] text-[var(--text)] hover:text-[var(--pink)]">
            <span className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-display text-xl">影</span>
            KAGEDECK
          </a>
          <a href="/" className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--muted)] transition hover:text-[var(--pink)]">
            <ArrowLeft size={14} /> BACK TO APP
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-10 max-w-3xl">
          <div className="mb-5 flex items-center gap-2 text-[10px] font-bold tracking-[0.28em] text-[var(--pink)]">
            <Icon size={15} /> {content.eyebrow}
          </div>
          <h1 className="font-display text-5xl font-light tracking-tight sm:text-6xl">{content.title}</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">{content.intro}</p>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">Last updated: December 12, 2026</p>
        </div>

        <div className="grid gap-8 border-t border-[var(--border)] pt-8 md:grid-cols-[190px_1fr] md:gap-14">
          <aside className="md:sticky md:top-8 md:self-start">
            <p className="text-[10px] font-bold tracking-[0.22em] text-[var(--faint)]">KAGEDECK / LEGAL</p>
            <nav className="mt-4 flex flex-wrap gap-3 text-xs md:flex-col">
              <a href="/privacy" className={kind === 'privacy' ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-white'}>Privacy Policy</a>
              <a href="/terms" className={kind === 'terms' ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-white'}>Terms of Service</a>
            </nav>
          </aside>

          <div className="space-y-9">
            {content.sections.map((section) => (
              <section key={section.title} className="scroll-mt-8">
                <h2 className="text-sm font-semibold tracking-wide text-[var(--text)]">{section.title}</h2>
                <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{section.body}</p>
                {section.bullets && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-[var(--muted)]">
                    {section.bullets.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
                {section.links && (
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    {section.links.map((link) => (
                      <a key={link.href} href={link.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pink)] hover:text-white">
                        {link.label} <ExternalLink size={12} />
                      </a>
                    ))}
                  </div>
                )}
              </section>
            ))}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs leading-6 text-[var(--muted)]">
                Need help? Contact <a className="font-semibold text-[var(--pink)] hover:text-white" href="mailto:tsumikageno@gmail.com">tsumikageno@gmail.com</a>.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--border)] px-5 py-6 text-center text-[10px] tracking-[0.18em] text-[var(--faint)]">
        KAGEDECK · NO CAP. JUST CARRY.
      </footer>
    </div>
  );
}
