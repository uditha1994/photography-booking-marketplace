import { UPLOAD_CONTENT_TYPES, type VerificationFileKind } from '@pbm/shared';
import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { BackToApplication } from '@/components/back-to-application';
import { Field } from '@/components/field';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { canSubmit, fetchApplication } from '@/lib/vendor-api';
import { addDocument } from '../actions';

export const metadata: Metadata = { title: 'Identity' };

const documents: { kind: VerificationFileKind; title: string; hint: string }[] = [
  {
    kind: 'ID_DOCUMENT',
    title: 'ID photo',
    hint: 'The front of your NIC, driving licence or passport, with every corner visible.',
  },
  { kind: 'SELFIE', title: 'Selfie', hint: 'Your face, in good light, without sunglasses.' },
];

export default async function VerificationPage() {
  await requireRole('VENDOR');
  const application = await fetchApplication();

  return (
    <>
      <BackToApplication />
      <PageHeading title="Identity" />
      <p className="text-lg text-ink-soft">
        Only our review team can open these. Clients never see them.
      </p>
      {canSubmit(application) ? (
        documents.map(({ kind, title, hint }) => {
          const added = !application.missing.includes(kind);
          return (
            <section key={kind} className="panel space-y-4 p-5 sm:p-8">
              <h2 className="text-2xl">{title}</h2>
              {added && <p>Added. Upload another to replace it.</p>}
              <ActionForm
                action={addDocument.bind(null, kind)}
                submitLabel={added ? 'Replace' : 'Upload'}
                pendingLabel="Uploading"
                resetOnSuccess
              >
                <Field id={kind} label="Image" hint={hint}>
                  <input
                    id={kind}
                    name="file"
                    type="file"
                    className="max-w-full"
                    accept={UPLOAD_CONTENT_TYPES.join(',')}
                    aria-describedby={`${kind}-hint`}
                    required
                  />
                </Field>
              </ActionForm>
            </section>
          );
        })
      ) : (
        <p>Your documents cannot be changed at the moment.</p>
      )}
    </>
  );
}
