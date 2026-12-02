import { ApplicationDecision } from '@pbm/shared';
import { Button, Textarea } from '@pbm/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { decideApplication } from './api';

export function DecisionForm({ vendorId }: { vendorId: string }) {
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (decision: ApplicationDecision) => decideApplication(vendorId, decision),
    onSuccess: (application) => {
      queryClient.setQueryData(['application', vendorId], application);
      return queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get('reason');
    const decision = ApplicationDecision.safeParse({ decision: 'REJECTED', reason });
    if (!decision.success) {
      setInvalid(decision.error.issues[0]?.message ?? 'Give a reason');
      return;
    }
    setInvalid(null);
    mutation.mutate(decision.data);
  }

  return (
    <section className="space-y-6 border-t border-line pt-6">
      <h2 className="text-2xl font-bold">Decision</h2>
      <p role="alert" className="text-alert empty:hidden">
        {invalid ?? mutation.error?.message}
      </p>
      <Button
        disabled={mutation.isPending}
        onClick={() => {
          setInvalid(null);
          mutation.mutate({ decision: 'APPROVED' });
        }}
      >
        Approve
      </Button>
      <form onSubmit={reject} className="max-w-xl space-y-3">
        <label htmlFor="reason" className="block font-semibold">
          Reason for rejecting
        </label>
        <p id="reason-hint" className="text-ink-soft">
          The applicant reads this and can send the application again.
        </p>
        <Textarea id="reason" name="reason" rows={3} aria-describedby="reason-hint" required />
        <Button type="submit" variant="quiet" disabled={mutation.isPending}>
          Reject
        </Button>
      </form>
    </section>
  );
}
