import type { Language } from '@pbm/shared';

const languageNames: Record<Language, string> = { si: 'Sinhala', ta: 'Tamil', en: 'English' };

/** Small facts a client filters on, as tags. */
export function VendorFacts({
  languages,
  teamSize,
  femaleLed,
  droneLicensed,
}: {
  languages: Language[];
  teamSize: number;
  femaleLed: boolean;
  droneLicensed: boolean;
}) {
  const facts = [
    languages.map((code) => languageNames[code]).join(', '),
    teamSize > 1 ? `Team of ${teamSize}` : 'Works alone',
    ...(femaleLed ? ['Female-led'] : []),
    ...(droneLicensed ? ['Drone licence'] : []),
  ].filter(Boolean);
  return (
    <ul className="flex flex-wrap gap-1.5">
      {facts.map((fact) => (
        <li key={fact} className="rounded-full bg-sapphire-soft px-2.5 py-0.5 text-sm text-night">
          {fact}
        </li>
      ))}
    </ul>
  );
}
