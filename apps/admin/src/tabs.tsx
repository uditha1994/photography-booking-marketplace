import { Link } from 'react-router';

/** Filters as links, so the choice is in the address and survives a reload. */
export function Tabs({
  label,
  items,
}: {
  label: string;
  items: { to: string; text: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-1">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className="block rounded-full border border-line px-3 py-1 no-underline aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-canvas"
            >
              {item.text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
