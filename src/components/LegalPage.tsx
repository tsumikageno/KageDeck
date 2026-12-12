import { ArrowLeft, ExternalLink, Scale, ShieldCheck } from 'lucide-react';

type LegalKind = 'privacy' | 'terms';
type Section = { title: string; body: string; bullets?: string[]; links?: { label: string; href: string }[] };
type PageContent = { eyebrow: string; title: string; intro: string; sections: Section[] };

const pages: Record<LegalKind, PageContent> = {
  privacy: {
    eyebrow: 'YOUR DATA. YOUR CONTROL.',
    title: 'Privacy Policy',
    intro: 'This policy explains how KageDeck handles information when you use the web app.',
    sections: [
      { title: '1. Who operates KageDeck', body: 'KageDeck is an independent web application operated by Kage No Tsumi. For privacy questions or requests, contact tsumikageno@gmail.com.' },
      { title: '2. Information handled by the app', body: 'KageDeck runs primarily in your browser. Depending on the features you use, browser storage may contain app preferences, visualizer settings, favorites, saved repository details, and media URLs. Local video files you choose to save may be stored in browser IndexedDB. Local audio files are handled in the current browser session. The hosting provider and integrated services may also process technical information needed to deliver and protect the app.' },
      { title: '3. GitHub connection', body: 'If you connect GitHub, KageDeck uses repository information to retrieve media. If you provide a personal access token for a private repository, it is kept in session storage for the current browser tab. Use a least-privilege token and never share it.' },
      { title: '4. Google Drive connection', body: 'Google sign-in and Google Picker let you explicitly choose individual Drive files. KageDeck requests the drive.file scope and is designed to access files you select, not scan your entire Drive. The Google Drive access token is held in memory only, not local or session storage, so you may need to reconnect after a reload. Your browser retrieves selected media for playback. Google processes authentication and Drive data under its own policies.', links: [{ label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' }, { label: 'Manage Google Account connections', href: 'https://myaccount.google.com/connections' }] },
      { title: '5. Other media sources', body: 'When you add direct URLs, internet radio, Live TV (HLS), Archive.org media, Dropbox, Cloudflare R2, or Amazon S3 links, your browser connects to those services or hosts to retrieve media and metadata. Those providers process requests under their own privacy policies. Only connect sources you trust.' },
      { title: '6. Sharing and sale', body: 'KageDeck does not sell personal information. KageDeck does not publish your selected media or repository contents for other users. Information is shared with Google, GitHub, media hosts, and the hosting provider as needed for features you choose and for the app to operate. Their own terms and privacy policies apply.' },
      { title: '7. Retention and deletion', body: 'Browser-stored preferences, links, favorites, and saved media remain on your device until you remove them or clear this site’s browser storage. You can disconnect third-party accounts through the relevant account settings. Clearing browser data may remove saved app data.' },
      { title: '8. Security', body: 'KageDeck uses controls intended to limit credential persistence and request only the access needed for supported integrations. No website or storage method can be guaranteed completely secure. Keep tokens private and revoke any credential you believe has been exposed.' },
      { title: '9. Children and policy changes', body: 'KageDeck is a general-purpose media tool and is not directed to children under 13. This policy may be updated as the app changes. The date below indicates the latest revision.' },
      { title: '10. Contact', body: 'For questions or privacy requests, email tsumikageno@gmail.com.' },
    ],
  },
  terms: {
    eyebrow: 'USE IT RESPONSIBLY.',
    title: 'Terms of Service',
    intro: 'By accessing or using KageDeck, you agree to these terms. If you do not agree, do not use the app.',
    sections: [
      { title: '1. About KageDeck', body: 'KageDeck is a browser-based music player and looping visualizer operated by Kage No Tsumi. It lets you play media from sources you choose, including local files, GitHub repositories, Google Drive, direct links, supported cloud storage, Live TV streams, Archive.org catalogs, and internet radio.' },
      { title: '2. Your content and permissions', body: 'You are responsible for the audio, video, images, repositories, and URLs you choose to access. You must own the content or have the permissions, licenses, and legal rights needed to use it. Do not use KageDeck to infringe copyright, bypass access controls, or access content without authorization.' },
      { title: '3. Third-party services', body: 'KageDeck may connect to Google, Google Drive, GitHub, Dropbox, Cloudflare R2, Amazon S3, Archive.org, Live TV broadcasters, and internet radio providers. Your use of those services is also governed by their terms. KageDeck does not control their availability, policies, content, or security. You are responsible for complying with applicable third-party terms.' },
      { title: '4. Credentials and account security', body: 'You are responsible for the credentials and accounts you connect. Use the minimum permissions needed, keep tokens private, and revoke credentials if you suspect unauthorized use.' },
      { title: '5. Acceptable use', body: 'You agree not to misuse the app, disrupt or compromise its operation, bypass security controls, distribute unlawful content, or violate the rights of others. Use KageDeck in compliance with applicable laws and third-party service rules.' },
      { title: '6. Availability and changes', body: 'KageDeck is provided on an evolving, as-available basis. Features, integrations, and supported formats may change, be interrupted, or be discontinued without notice. We do not guarantee uninterrupted playback, compatibility with every media source, or permanent availability.' },
      { title: '7. Disclaimer', body: 'To the extent permitted by law, KageDeck is provided “as is” and “as available”, without warranties of any kind, express or implied. We do not guarantee that the app will be error-free, secure in every environment, or suitable for every purpose.' },
      { title: '8. Limitation of liability', body: 'To the extent permitted by applicable law, Kage No Tsumi will not be liable for indirect, incidental, special, consequential, or punitive damages, or for loss of data, content, access, or profits arising from use of or inability to use KageDeck. Nothing in these terms excludes liability that cannot legally be excluded.' },
      { title: '9. Suspension and termination', body: 'You may stop using KageDeck at any time and disconnect third-party accounts through the relevant service settings. We may suspend or restrict access where reasonably necessary to protect the app, users, or third-party services, or to comply with law.' },
      { title: '10. Changes and contact', body: 'These terms may be updated as KageDeck evolves. Continued use after an update means you accept the revised terms. Questions can be sent to tsumikageno@gmail.com.' },
    ],
  },
};

export function LegalPage({ kind }: { kind: LegalKind }) {
  const page = pages[kind];
  const Icon = kind === 'privacy' ? ShieldCheck : Scale;
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <a href="/" className="flex items-center gap-3 text-sm font-semibold tracking-[0.22em] hover:text-[var(--pink)]">
            <span className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-display text-xl">影</span>KAGEDECK
          </a>
          <a href="/" className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--muted)] hover:text-[var(--pink)]"><ArrowLeft size={14} /> BACK TO APP</a>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-10 max-w-3xl">
          <div className="mb-5 flex items-center gap-2 text-[10px] font-bold tracking-[0.28em] text-[var(--pink)]"><Icon size={15} /> {page.eyebrow}</div>
          <h1 className="font-display text-5xl font-light tracking-tight sm:text-6xl">{page.title}</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">{page.intro}</p>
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
            {page.sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-sm font-semibold tracking-wide">{section.title}</h2>
                <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{section.body}</p>
                {section.bullets && <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-[var(--muted)]">{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
                {section.links && <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">{section.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pink)] hover:text-white">{link.label}<ExternalLink size={12} /></a>)}</div>}
              </section>
            ))}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-xs leading-6 text-[var(--muted)]">Need help? Contact <a className="font-semibold text-[var(--pink)] hover:text-white" href="mailto:tsumikageno@gmail.com">tsumikageno@gmail.com</a>.</div>
          </div>
        </div>
      </main>
      <footer className="border-t border-[var(--border)] px-5 py-6 text-center text-[10px] tracking-[0.18em] text-[var(--faint)]">KAGEDECK · NO CAP. JUST CARRY.</footer>
    </div>
  );
}
