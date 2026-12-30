import { getTranslations } from 'next-intl/server';
import { PageNav } from '@/components/ui/page-nav';
import { ContactForm } from './contact-form';
import { buildAlternates } from '@/lib/seo/site';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'contact' });
  return { 
    title: `${t('title')} — somespai`,
    description: t('subtitle'),
    alternates: buildAlternates(locale, '/contacte'),
  };
}

interface ContactePageProps {
  searchParams: Promise<{ title?: string; address?: string; url?: string; reason?: string }>;
}

export default async function ContactePage({ searchParams }: ContactePageProps) {
  const t = await getTranslations('contact');
  const { title, address, url, reason } = await searchParams;
  return (
    <>
      <PageNav />
      <main className="page-content">
        <div className="contact-page">
          <header className="contact-header">
            <h1>{t('title')}</h1>
            <p className="contact-header__sub">{t('subtitle')}</p>
          </header>
          <ContactForm spaceTitle={title} spaceAddress={address} spaceUrl={url} reason={reason} />
        </div>
      </main>
    </>
  );
}
