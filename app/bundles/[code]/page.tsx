import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import BundleDetail from '@/components/BundleDetail';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { bundle, BUNDLES } from '@/lib/catalog';

export const dynamicParams = false;
export const generateStaticParams = () => BUNDLES.map((b) => ({ code: b.code }));

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  return { title: bundle((await params).code)?.name };
}

export default async function BundlePage({ params }: { params: Promise<{ code: string }> }) {
  const b = bundle((await params).code);
  if (!b) notFound();
  return (
    <>
      <Header />
      <main><BundleDetail bundle={b} /></main>
      <Footer />
    </>
  );
}
