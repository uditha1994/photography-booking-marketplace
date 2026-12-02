import { fetchCategories } from '@/lib/api';

const inclusions = [
  'Hours covered',
  'Number of photographers',
  'Edited images',
  'Raw files',
  'Album',
  'Video',
  'Drone',
  'Travel radius',
  'Delivery time',
];

export default async function HomePage() {
  const { items } = await fetchCategories();
  return (
    <>
      <section className="grid gap-10 py-12 md:grid-cols-[3fr_2fr] md:items-end md:py-20">
        <div className="space-y-5">
          <h1 className="text-5xl font-bold sm:text-7xl">
            Know what you are booking before you book it
          </h1>
          <p className="max-w-prose text-lg">
            Verified photographers in Sri Lanka, with the price, the date and the deliverables
            agreed in writing.
          </p>
        </div>
        <div className="bg-marigold p-6 sm:p-8">
          <h2 className="text-2xl font-bold">Every package states</h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2">
            {inclusions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="categories" className="space-y-6">
        <h2 id="categories" className="text-3xl font-bold">
          What you can book
        </h2>
        <ul className="border-t border-line">
          {items.map((category) => (
            <li
              key={category.slug}
              className="grid gap-2 border-b border-line py-6 md:grid-cols-[2fr_3fr]"
            >
              <h3 className="text-3xl font-semibold">{category.name}</h3>
              <p className="max-w-prose text-ink-soft">
                {category.services.map((service) => service.name).join(', ')}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
