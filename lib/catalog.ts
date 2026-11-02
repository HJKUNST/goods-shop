// 시연 단계의 상품 데이터. 가격과 구성은 04_pricing_bundle_naming.md와 supabase/seed.sql과 같음.
import { LIVE } from './schedule.ts';
// 실거래로 넘어갈 때 DB에서 읽도록 바꿈. 이미지와 글자색(tone)은 룩북 교체 시 여기만 고침.
export type Tone = 'dark' | 'light'; // 사진 위 글자색. dark = stone-900, light = 흰색
export type Shot = { src: string; alt: string; tone: Tone; view: string };
export type Veil = { color: string; dir: 'up' | 'down' | 'left' | 'right' };

export type Product = {
  slug: string;
  name: string;
  nameKo: string;
  price: number;
  sized: boolean;
  shots: Shot[];
  about: string[];
  veil: Veil;
};

const V = {
  dark: 'var(--color-stone-900)',
  mid: 'var(--color-stone-300)',
  lime: 'var(--color-lime)',
};

export const PRODUCTS: Product[] = [
  {
    slug: 'lectured-by-tee', name: 'LECTURED BY TEE', nameKo: '렉처드 바이 티', price: 35000, sized: true,
    shots: [
      { src: '/img/lectured-front.webp', alt: 'LECTURED BY TEE 앞면 목업', tone: 'dark', view: '앞면' },
      { src: '/img/lectured-back.webp', alt: 'LECTURED BY TEE 등판 인쇄 시안', tone: 'light', view: '등판 인쇄' },
    ],
    about: ['프린트스타 14수 헤비 티. 블랙. 앞면과 등판에 인쇄해요.', '이름은 등판 크레딧 Lectured By,에서 가져왔어요.'],
    veil: { color: V.dark, dir: 'up' },
  },
  {
    slug: 'geonmyeongwon-tee', name: '建明苑 TEE', nameKo: '건명원 티', price: 25000, sized: true,
    shots: [{ src: '/img/gmw-tee.webp', alt: '建明苑 TEE 가슴 로고 인쇄 시안', tone: 'light', view: '가슴 로고' }],
    about: ['길단 42000 기능성 티. 블랙. 앞면에 인쇄해요.'],
    veil: { color: V.lime, dir: 'right' },
  },
  {
    slug: 'unofficial-philosopher-cap', name: '(UNOFFICIAL) PHILOSOPHER CAP', nameKo: '철학자(비공인) 모자', price: 21000, sized: false,
    shots: [{ src: '/img/cap.webp', alt: '철학자(비공인) 모자 정면 목업', tone: 'dark', view: '정면' }],
    about: ['베이직 볼캡. 베이지.'],
    veil: { color: V.mid, dir: 'down' },
  },
  {
    slug: 'one-mind-windbreaker', name: 'ONE MIND WINDBREAKER', nameKo: '원 마인드 바람막이', price: 47000, sized: true,
    shots: [
      { src: '/img/windbreaker-back.webp', alt: '바람막이 등판 목업. 회화나무와 문장', tone: 'dark', view: '등판' },
      { src: '/img/windbreaker-front.webp', alt: '바람막이 앞면 목업', tone: 'dark', view: '앞면' },
    ],
    about: ['후드 바람막이. 블랙. 앞면과 등판에 인쇄해요.', '등판 그래픽은 회화나무(학자수, Scholar Tree)예요.', 'Every new world begins with one mind at study.'],
    veil: { color: V.dark, dir: 'left' },
  },
  {
    slug: 'new-world-jacket', name: 'NEW WORLD JACKET', nameKo: '뉴 월드 재킷', price: 57000, sized: true,
    shots: [
      { src: '/img/jacket-back.webp', alt: '재킷 등판 목업. 회화나무와 문장', tone: 'dark', view: '등판' },
      { src: '/img/jacket-front.webp', alt: '재킷 앞면 목업', tone: 'dark', view: '앞면' },
    ],
    about: ['랜더스 520 점퍼. 블랙. 앞면, 등판, 목 뒤에 인쇄해요.', '등판 그래픽은 회화나무(학자수, Scholar Tree)예요.', 'Every new world begins with one mind at study.'],
    veil: { color: V.lime, dir: 'up' },
  },
  {
    slug: 'human-studies-sticker-sheet', name: 'HUMAN STUDIES STICKER SHEET', nameKo: '휴먼 스터디즈 스티커 시트', price: 2500, sized: false,
    shots: [{ src: '/img/sheet.webp', alt: '스티커 시트 구성 시안', tone: 'dark', view: '구성 시안' }],
    about: ['자유형 스티커 129×183mm. 아트지.', '이름은 스티커 문구 HUMAN STUDIES CAN BE SEXY에서 가져왔어요.'],
    veil: { color: V.mid, dir: 'right' },
  },
  {
    slug: 'rebellion-bumper-sticker', name: 'REBELLION. BUMPER STICKER', nameKo: '리벨리온 범퍼 스티커', price: 3500, sized: false,
    shots: [{ src: '/img/rebellion.webp', alt: 'REBELLION. 범퍼 스티커 시안', tone: 'dark', view: '시안' }],
    about: ['조각 스티커 177×30mm. 리무버블.'],
    veil: { color: V.dark, dir: 'down' },
  },
  {
    slug: 'geonmyeongwon-sticker', name: '建明苑 STICKER', nameKo: '건명원 스티커', price: 2500, sized: false,
    shots: [{ src: '/img/gmw-sticker.webp', alt: '建明苑 스티커 시안', tone: 'dark', view: '시안' }],
    about: ['조각 스티커 90×36mm. 리무버블.'],
    veil: { color: V.lime, dir: 'left' },
  },
];

export type BundleOption = { label: string; price: number; total: number; slots: string[]; dbCode: string };
export type Bundle = {
  code: string;
  name: string;
  nameKo: string;
  note: string;
  image: string;
  options: BundleOption[]; // 재킷 변경이 있으면 2개
  veil: Veil;
};

export const BUNDLES: Bundle[] = [
  {
    code: 'audit', name: 'AUDIT', nameKo: '청강', note: '스티커 3종을 한 번에 담아요.', image: '/img/b-audit.webp',
    options: [{ label: '', price: 8000, total: 8500, dbCode: 'AUDIT', slots: ['human-studies-sticker-sheet', 'rebellion-bumper-sticker', 'geonmyeongwon-sticker'] }],
    veil: { color: V.mid, dir: 'up' },
  },
  {
    code: 'elective', name: 'ELECTIVE', nameKo: '교양', note: '티와 모자를 담으면 시트는 무료예요.', image: '/img/b-elective.webp',
    options: [{ label: '', price: 56000, total: 58500, dbCode: 'ELECTIVE', slots: ['lectured-by-tee', 'unofficial-philosopher-cap', 'human-studies-sticker-sheet'] }],
    veil: { color: V.dark, dir: 'right' },
  },
  {
    code: 'major', name: 'MAJOR', nameKo: '전공', note: '티와 아우터에 1,000원을 더하면 스티커가 함께 와요.', image: '/img/b-major.webp',
    options: [
      { label: 'ONE MIND WINDBREAKER', price: 73000, total: 74500, dbCode: 'MAJOR', slots: ['geonmyeongwon-tee', 'one-mind-windbreaker', 'geonmyeongwon-sticker'] },
      { label: 'NEW WORLD JACKET', price: 83000, total: 84500, dbCode: 'MAJOR_JACKET', slots: ['geonmyeongwon-tee', 'new-world-jacket', 'geonmyeongwon-sticker'] },
    ],
    veil: { color: V.lime, dir: 'down' },
  },
  {
    code: 'minor', name: 'MINOR', nameKo: '부전공', note: '아우터와 모자를 담으면 스티커는 무료예요.', image: '/img/b-minor.webp',
    options: [
      { label: 'ONE MIND WINDBREAKER', price: 68000, total: 70500, dbCode: 'MINOR', slots: ['one-mind-windbreaker', 'unofficial-philosopher-cap', 'geonmyeongwon-sticker'] },
      { label: 'NEW WORLD JACKET', price: 78000, total: 80500, dbCode: 'MINOR_JACKET', slots: ['new-world-jacket', 'unofficial-philosopher-cap', 'geonmyeongwon-sticker'] },
    ],
    veil: { color: V.mid, dir: 'left' },
  },
  {
    code: 'full-credit', name: 'FULL CREDIT', nameKo: '전 학점', note: '재킷, 티 2종, 모자를 담으면 시트는 무료예요.', image: '/img/b-full-credit.webp',
    options: [{ label: '', price: 138000, total: 140500, dbCode: 'FULL_CREDIT', slots: ['new-world-jacket', 'lectured-by-tee', 'geonmyeongwon-tee', 'unofficial-philosopher-cap', 'human-studies-sticker-sheet'] }],
    veil: { color: V.dark, dir: 'up' },
  },
];

export const product = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const bundle = (code: string) => BUNDLES.find((b) => b.code === code);
export const bundlesWith = (slug: string) => BUNDLES.filter((b) => b.options[0].slots.includes(slug));
export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
export const discount = (o: BundleOption) => `${(((o.total - o.price) / o.total) * 100).toFixed(1)}%`;
// [PM-4 미확정] 시연용 예시 값
export const SIZES = ['S', 'M', 'L', 'XL'];
export const STICKER_SLUGS = ['human-studies-sticker-sheet', 'rebellion-bumper-sticker', 'geonmyeongwon-sticker'];
export const SHIPPING_FEE = 3000;
export const NOTICE = `${LIVE ? '' : '시연용 사이트예요. 아직 주문을 받지 않아요. '}이미지는 시안이라 실물과 다를 수 있어요.`;
