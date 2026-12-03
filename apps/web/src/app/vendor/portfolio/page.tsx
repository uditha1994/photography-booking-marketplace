import { MIN_PORTFOLIO_ITEMS, UPLOAD_CONTENT_TYPES } from '@pbm/shared';
import { controlClass, Input } from '@pbm/ui';
import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { BackToApplication } from '@/components/back-to-application';
import { Field } from '@/components/field';
import { PageHeading } from '@/components/page-heading';
import { fetchCategories } from '@/lib/api';
import { requireRole } from '@/lib/session';
import { canEditProfile, fetchApplication } from '@/lib/vendor-api';
import { addPhoto, removePhoto } from '../actions';

export const metadata: Metadata = { title: 'Portfolio' };

export default async function PortfolioPage() {
  await requireRole('VENDOR');
  const [application, { items: categories }] = await Promise.all([
    fetchApplication(),
    fetchCategories(),
  ]);
  const editable = canEditProfile(application);

  return (
    <>
      <BackToApplication />
      <PageHeading title="Portfolio" />
      <p className="text-lg text-ink-soft">
        Add at least {MIN_PORTFOLIO_ITEMS} of your own photos.
      </p>
      {application.portfolio.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {application.portfolio.map((photo) => (
            <li key={photo.id} className="space-y-2">
              <img
                src={photo.url}
                alt={photo.altText}
                loading="lazy"
                className="aspect-square w-full rounded-panel bg-sapphire-soft object-cover shadow-panel"
              />
              <p className="text-ink-soft">{photo.category.name}</p>
              {editable && (
                <ActionForm
                  action={removePhoto.bind(null, photo.id)}
                  submitLabel="Remove"
                  pendingLabel="Removing"
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {!editable && <p>Your portfolio cannot be changed at the moment.</p>}
      {editable && !application.profile && <p>Save your profile first, then add photos.</p>}
      {editable && application.profile && (
        <section className="panel p-5 sm:p-8">
          <ActionForm
            action={addPhoto}
            submitLabel="Add photo"
            pendingLabel="Adding photo"
            successMessage="Photo added."
            resetOnSuccess
          >
            <Field id="file" label="Photo" hint="JPEG, PNG or WebP, up to 10 MB.">
              <input
                id="file"
                name="file"
                type="file"
                className="max-w-full"
                accept={UPLOAD_CONTENT_TYPES.join(',')}
                aria-describedby="file-hint"
                required
              />
            </Field>
            <Field id="category" label="Category">
              <select
                id="category"
                name="category"
                defaultValue=""
                className={controlClass}
                required
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {categories.map(({ slug, name }) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="altText"
              label="What the photo shows"
              hint="Read aloud to people who cannot see it."
            >
              <Input
                id="altText"
                name="altText"
                minLength={5}
                maxLength={200}
                aria-describedby="altText-hint"
                required
              />
            </Field>
          </ActionForm>
        </section>
      )}
    </>
  );
}
