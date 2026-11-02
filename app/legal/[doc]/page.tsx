import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { LEGAL } from '@/lib/legal';

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LEGAL).map((doc) => ({ doc }));

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  return { title: LEGAL[(await params).doc]?.title };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const doc = LEGAL[(await params).doc];
  if (!doc) notFound();
  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
        <h1 className="text-[28px] leading-tight font-semibold">{doc.title}</h1>
        <p className="mt-2 bg-stone-100 p-3 text-sm">법률 검토 전 초안이에요. 공동구매를 시작하기 전에 확정해요.</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-base font-semibold">{s.h}</h2>
            {s.table && (
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {s.table.map(([a, b]) => (
                    <tr key={a} className="align-top">
                      <th scope="row" className="w-2/5 py-1 pr-4 text-left font-medium">{a}</th>
                      <td className="py-1">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {s.p?.map((t) => <p key={t} className="mt-2 text-base leading-relaxed">{t}</p>)}
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
