import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { getServerCategories, getServerProducts } from '@/lib/server/data';
import { ProductCard } from '@/components/ProductCard';
import { BannerBackdrop } from '@/components/home/BannerBackdrop';
import { CategoryTile } from '@/components/home/CategoryTile';
import { SolarDayHero } from '@/components/home/SolarDayHero';
import { buildPageMetadata, JsonLd, websiteJsonLd } from '@/lib/server/seo';
import { HOME_SEO_TITLE, HOME_SEO_DESCRIPTION, SEARCH_KEYWORDS, WHATSAPP_LINK } from '@/lib/constants';

export const revalidate = 300;

export const metadata = buildPageMetadata({
  title: HOME_SEO_TITLE,
  absoluteTitle: true,
  description: HOME_SEO_DESCRIPTION,
  path: '/',
  keywords: SEARCH_KEYWORDS,
});

const BUYING_GUIDE = [
  {
    title: 'Solar panels and roof space',
    text: 'Panel wattage alone does not determine daily energy production. Shade, roof orientation, available space and seasonal sunlight affect the array size your home or business needs.',
    href: '/catalog',
    link: 'Browse solar panels and equipment',
  },
  {
    title: 'Inverters and battery backup',
    text: 'Size the inverter for appliances running together and their starting loads. Choose battery capacity for the energy needed during backup, then check battery voltage and inverter compatibility.',
    href: '/calculator',
    link: 'Estimate your solar and battery size',
  },
  {
    title: 'Installation and quotations',
    text: 'A complete quotation should cover equipment, mounting, cables, electrical protection and installation. Share your appliance list and location so a site assessment can confirm the design and total cost.',
    href: '/services',
    link: 'Explore solar installation services',
  },
];

const STRENGTHS = [
  {
    title: 'Complete solar solutions',
    text: 'Tier-1 monocrystalline panels, hybrid pure sine wave inverters, MPPT controllers, and long-life lithium battery storage systems designed for Ethiopian conditions.',
  },
  {
    title: 'Verified technical specs',
    text: 'Detailed voltage rating, frequency response, wattage output, and dimensional specifications rigorously verified for every single catalog item.',
  },
  {
    title: 'Factory Direct Tier-1',
    text: 'Directly partnered with global Tier-1 leaders for genuine, high-efficiency equipment with full manufacturer warranties.',
  },
  {
    title: 'Local 5-Year Warranty',
    text: 'No international shipping delays. Local hardware replacement and technical servicing center in Addis Ababa.',
  },
  {
    title: 'Turnkey Installation',
    text: 'Site load auditing, certified electrical sizing, structural mounting, and preventative telemetry maintenance.',
  },
];

const WRAP = 'max-w-[1700px] mx-auto px-4 sm:px-8';
const SECTION_TITLE = 'font-display text-3xl sm:text-4xl leading-tight text-kith-bone';

export default async function HomePage() {
  const [categories, products] = await Promise.all([
    getServerCategories(),
    getServerProducts(),
  ]);
  const parentCategories = categories.filter((c) => !c.parent_id && c.slug !== 'all');
  // A double-size first tile fills a three-column grid only for some counts.
  const largeFirstTile = parentCategories.length >= 3 && parentCategories.length % 3 === 0;

  // Fall back to the newest products so the "Featured Products" menu link
  // always has a section to land on.
  const starred = products.filter((p) => p.is_featured);
  const featuredProducts = (starred.length > 0 ? starred : products).slice(0, 4);

  const catalogLink = (pattern: RegExp) => {
    const match = parentCategories.find((c) => pattern.test(`${c.slug} ${c.name}`));
    return match ? `/catalog?category=${match.slug}` : '/catalog';
  };

  return (
    <div className="-mt-20 sm:-mt-24">
      <JsonLd data={websiteJsonLd()} />

      <SolarDayHero
        links={{
          panels: catalogLink(/panel/i),
          inverter: catalogLink(/invert/i),
          battery: catalogLink(/batter/i),
          lantern: catalogLink(/lantern/i),
        }}
      />

      <section aria-labelledby="catalogs-heading" className={`${WRAP} py-16 sm:py-24`}>
        <h2 id="catalogs-heading" className={SECTION_TITLE}>
          Explore our catalogs
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-7 lg:grid-cols-3">
          {parentCategories.map((category, index) => (
            <CategoryTile key={category.id} category={category} large={largeFirstTile && index === 0} />
          ))}
        </div>
      </section>

      {/* Target of the "Featured Products" menu link */}
      <section
        id="featured"
        aria-labelledby="featured-heading"
        className="scroll-mt-16 sm:scroll-mt-20 bg-kith-subBg"
      >
        <div className={`${WRAP} py-16 sm:py-24`}>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 id="featured-heading" className={SECTION_TITLE}>
              Featured products
            </h2>
            <Link href="/catalog" className="inline-flex min-h-[44px] items-center font-semibold text-kith-bone underline underline-offset-4">
              See the full catalog
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
            {featuredProducts.length < 4 && (
              <div
                className={`flex flex-col justify-between gap-8 rounded-lg bg-sara-red p-7 text-white sm:p-9 ${
                  featuredProducts.length === 2 ? 'sm:col-span-2' : featuredProducts.length < 2 ? 'lg:col-span-3' : ''
                }`}
              >
                <div>
                  <h3 className="font-display text-2xl leading-tight sm:text-3xl">Not sure what you need?</h3>
                  <p className="mt-3 max-w-md text-base leading-relaxed text-white/90">
                    Send us your appliance list and location on WhatsApp, and we will help you choose the equipment.
                  </p>
                </div>
                <a
                  href={WHATSAPP_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[52px] items-center gap-2 self-start rounded-md bg-white px-6 text-base font-semibold text-[#4a0a0b] transition-colors hover:bg-[#f7e9e4]"
                >
                  <MessageCircle className="h-5 w-5" />
                  Ask on WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="solar-buying-heading" className={`${WRAP} py-16 sm:py-24`}>
        <h2 id="solar-buying-heading" className={SECTION_TITLE}>
          Choosing a solar system in Ethiopia
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-kith-muted sm:text-lg">
          Start with the appliances you need to power, how many hours they run, and how long you need backup during an outage.
          Sara Solar supplies panels, inverters and battery storage from Addis Ababa, with engineering services to help match the equipment to your site.
        </p>
        <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-12">
          {BUYING_GUIDE.map((item) => (
            <article key={item.title} className="flex flex-col border-t-2 border-sara-red pt-5 dark:border-red-400">
              <h3 className="font-display text-xl text-kith-bone">{item.title}</h3>
              <p className="mt-3 flex-1 text-base leading-relaxed text-kith-muted">{item.text}</p>
              <Link href={item.href} className="mt-4 inline-flex min-h-[44px] items-center font-semibold text-kith-bone underline underline-offset-4">
                {item.link}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Calculator, over the banner photos set in the admin panel */}
      <section aria-labelledby="calculator-heading" className="relative isolate overflow-hidden bg-[#1a0606] text-white">
        <BannerBackdrop />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a0606] via-[#1a0606]/85 to-[#1a0606]/40 md:bg-gradient-to-r" aria-hidden="true" />
        <div className={`${WRAP} relative py-24 sm:py-36`}>
          <h2 id="calculator-heading" className="font-display max-w-2xl text-3xl leading-tight sm:text-5xl">
            Find the right system for your home
          </h2>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            Pick your appliances, such as a refrigerator, pump, TV and lights, or enter your peak load in kilowatts.
            The calculator estimates your panels, inverter and battery, and you can send the result to us on WhatsApp.
          </p>
          <Link
            href="/calculator"
            className="mt-8 inline-flex min-h-[52px] items-center gap-2 rounded-md bg-white px-6 text-base font-semibold text-[#4a0a0b] transition-colors hover:bg-[#f7e9e4]"
          >
            Calculate my solar system
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="about-heading" className={`${WRAP} grid gap-12 py-16 sm:py-24 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20`}>
        <div>
          <h2 id="about-heading" className={SECTION_TITLE}>
            About Sara Power Solution
          </h2>
          <p className="mt-4 text-base leading-relaxed text-kith-muted sm:text-lg">
            Sara Solar is the solar equipment and installation website of Sara Power Solution PLC in Addis Ababa, Ethiopia. We supply high-efficiency monocrystalline solar panels, pure sine wave hybrid inverters, and high-voltage LiFePO4 battery storage systems.
          </p>
          <Link
            href="/about"
            className="mt-7 inline-flex min-h-[52px] items-center gap-2 rounded-md bg-sara-red px-6 text-base font-semibold text-white transition-colors hover:bg-sara-redLight"
          >
            Learn more about us
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <dl className="divide-y divide-kith-border border-y border-kith-border">
          {STRENGTHS.map((item) => (
            <div key={item.title} className="grid gap-1 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-8">
              <dt className="font-display text-lg leading-snug text-kith-bone">{item.title}</dt>
              <dd className="text-base leading-relaxed text-kith-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
