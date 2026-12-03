import { useQuery } from '@tanstack/react-query';
import { fetchFeatureFlags } from './api';

export function FeatureFlagsPage() {
  const flags = useQuery({ queryKey: ['feature-flags'], queryFn: fetchFeatureFlags });

  return (
    <section className="space-y-4">
      <h1 className="text-5xl">Feature flags</h1>
      {flags.isPending && <p>Loading</p>}
      {flags.isError && <p role="alert">{flags.error.message}</p>}
      {flags.data && (
        <ul className="panel divide-y divide-line px-5">
          {flags.data.items.map((flag) => (
            <li key={flag.key} className="flex justify-between gap-4 py-4">
              <div>
                <p className="font-semibold">{flag.key}</p>
                <p className="text-ink-soft">{flag.description}</p>
              </div>
              <span className="font-semibold">{flag.enabled ? 'On' : 'Off'}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
