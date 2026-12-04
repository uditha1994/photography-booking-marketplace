import { BRAND, type BookingMode } from '@pbm/shared';
import { buttonVariants, PrintStack, Tilt } from '@pbm/ui';
import Link from 'next/link';
import { ExamplePackage } from '@/components/example-package';
import { FindForm } from '@/components/find-form';
import { fetchCategories, fetchDistricts } from '@/lib/api';

const steps = [
  {
    title: 'Choose a package',
    text: 'Compare packages that state hours, people, images and delivery. Never a bare price.',
  },
  {
    title: 'Pick a date',
    text: 'See which days the photographer is free, and send a request. They answer within a day.',
  },
  {
    title: 'Pay the deposit',
    text: 'The booking is confirmed once the photographer has your deposit, with a written record.',
  },
];

const modeText: Record<BookingMode, string> = {
  INSTANT: 'Fixed packages',
  QUOTE: 'Quotes on request',
  BOTH: 'Packages or quotes',
};

export default async function HomePage() {
  const [{ items }, { items: districts }] = await Promise.all([
    fetchCategories(),
    fetchDistricts(),
  ]);
  return (
    <div className="space-y-24 pt-6 sm:pt-10">
      <section className="on-night night-glow grid items-center gap-12 overflow-hidden rounded-hero px-6 py-12 sm:px-12 sm:py-16 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <h1 className="text-6xl sm:text-7xl lg:text-8xl">{BRAND.tagline}</h1>
          <p className="max-w-prose text-lg text-paper/85">{BRAND.description}</p>
          <FindForm categories={items} districts={districts} tone="night" />
          <p>
            <Link href="/join" className="text-paper">
              Join as a photographer
            </Link>
          </p>
        </div>
        <PrintStack className="mx-auto w-full max-w-sm">
          <ExamplePackage />
        </PrintStack>
      </section>

      <section aria-labelledby="how" className="space-y-8">
        <h2 id="how" className="text-5xl">
          How booking works
        </h2>
        <ol className="grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="panel reveal p-6">
              <span
                aria-hidden="true"
                className="font-display text-7xl font-bold leading-none text-sapphire"
              >
                {index + 1}
              </span>
              <h3 className="mt-3 text-3xl">{step.title}</h3>
              <p className="mt-2 text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="categories" className="scroll-mt-24 space-y-8">
        <h2 id="categories" className="text-5xl">
          What you can book
        </h2>
        <ul className="grid gap-6 md:grid-cols-3" style={{ perspective: '1200px' }}>
          {items.map((category) => (
            <li key={category.slug} className="reveal">
              <Tilt className="panel h-full rounded-hero p-6 transition-shadow hover:shadow-lift">
                <p className="text-sm font-semibold text-ink-soft">
                  {modeText[category.bookingMode]}
                </p>
                <h3 className="mt-1 text-3xl">
                  <Link
                    href={`/${category.slug}`}
                    className="no-underline after:absolute after:inset-0"
                  >
                    {category.name}
                  </Link>
                </h3>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {category.services.map((service) => (
                    <li
                      key={service.slug}
                      className="rounded-full bg-sapphire-soft px-3 py-1 text-sm text-night"
                    >
                      {service.name}
                    </li>
                  ))}
                </ul>
              </Tilt>
            </li>
          ))}
        </ul>
      </section>

      <section className="on-night night-glow reveal grid gap-6 rounded-hero px-6 py-12 sm:px-12 md:grid-cols-[2fr_1fr] md:items-end">
        <div className="space-y-4">
          <h2 className="text-5xl">Photographers set the terms, in writing</h2>
          <p className="max-w-prose text-paper/85">
            Your price is never shown as a bare number, so nobody undercuts you on a listing. Every
            package says exactly what the client gets.
          </p>
        </div>
        <Link href="/join" className={buttonVariants({ variant: 'light' })}>
          Join as a photographer
        </Link>
      </section>
    </div>
  );
}
