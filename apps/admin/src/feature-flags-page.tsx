import { FeatureFlagKey } from '@pbm/shared';
import { Button } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchFeatureFlags, setFeatureFlag } from './api';

export function FeatureFlagsPage() {
  const queryClient = useQueryClient();
  const flags = useQuery({ queryKey: ['feature-flags'], queryFn: fetchFeatureFlags });
  const toggle = useMutation({
    mutationFn: ({ key, enabled }: { key: FeatureFlagKey; enabled: boolean }) =>
      setFeatureFlag(key, enabled),
    onSuccess: (list) => queryClient.setQueryData(['feature-flags'], list),
  });

  return (
    <section className="space-y-4">
      <h1 className="text-5xl">Feature flags</h1>
      <p className="max-w-prose text-ink-soft">
        A change takes effect on the next request and is recorded in the audit log.
      </p>
      {flags.isPending && <p>Loading</p>}
      {flags.isError && <p role="alert">{flags.error.message}</p>}
      <p role="alert" className="text-alert empty:hidden">
        {toggle.error?.message}
      </p>
      {flags.data && (
        <ul className="panel divide-y divide-line px-5">
          {flags.data.items.map((flag) => {
            const key = FeatureFlagKey.safeParse(flag.key);
            return (
              <li key={flag.key} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold">{flag.key}</p>
                  <p className="text-ink-soft">{flag.description}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{flag.enabled ? 'On' : 'Off'}</span>
                  {key.success && (
                    <Button
                      variant={flag.enabled ? 'quiet' : 'primary'}
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ key: key.data, enabled: !flag.enabled })}
                    >
                      {flag.enabled ? 'Turn off' : 'Turn on'}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
