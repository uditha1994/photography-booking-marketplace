import { controlClass, Input, Textarea } from '@pbm/ui';
import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { BackToApplication } from '@/components/back-to-application';
import { Field } from '@/components/field';
import { PageHeading } from '@/components/page-heading';
import { fetchDistricts } from '@/lib/api';
import { requireRole } from '@/lib/session';
import { canEditProfile, fetchApplication } from '@/lib/vendor-api';
import { saveProfile } from '../actions';

export const metadata: Metadata = { title: 'Profile' };

const languages = [
  ['si', 'Sinhala'],
  ['ta', 'Tamil'],
  ['en', 'English'],
] as const;

export default async function ProfilePage() {
  await requireRole('VENDOR');
  const [application, { items: districts }] = await Promise.all([
    fetchApplication(),
    fetchDistricts(),
  ]);
  const { profile } = application;

  return (
    <>
      <BackToApplication />
      <PageHeading title="Profile" />
      {canEditProfile(application) ? (
        <section className="panel p-5 sm:p-8">
          <ActionForm
            action={saveProfile}
            submitLabel="Save profile"
            pendingLabel="Saving"
            successMessage="Profile saved."
          >
            <Field id="displayName" label="Name clients see">
              <Input
                id="displayName"
                name="displayName"
                autoComplete="organization"
                defaultValue={profile?.displayName}
                minLength={2}
                maxLength={80}
                required
              />
            </Field>
            <Field id="bio" label="About your work" hint="At least 40 characters.">
              <Textarea
                id="bio"
                name="bio"
                rows={5}
                defaultValue={profile?.bio}
                minLength={40}
                maxLength={2000}
                aria-describedby="bio-hint"
                required
              />
            </Field>
            <Field id="baseDistrict" label="District you are based in">
              <select
                id="baseDistrict"
                name="baseDistrict"
                defaultValue={profile?.baseDistrict ?? ''}
                className={controlClass}
                required
              >
                <option value="" disabled>
                  Choose a district
                </option>
                {districts.map(({ code, name }) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset>
              <legend className="font-semibold">Other districts you serve</legend>
              <div className="mt-1 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
                {districts.map(({ code, name }) => (
                  <label key={code} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      name="serviceDistricts"
                      value={code}
                      defaultChecked={profile?.serviceDistricts.includes(code)}
                    />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="font-semibold">Languages you work in</legend>
              <div className="mt-1 flex flex-wrap gap-x-6">
                {languages.map(([code, name]) => (
                  <label key={code} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      name="languages"
                      value={code}
                      defaultChecked={profile?.languages.includes(code)}
                    />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="travelRadiusKm" label="Travel radius in kilometres">
                <Input
                  id="travelRadiusKm"
                  name="travelRadiusKm"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={500}
                  defaultValue={profile?.travelRadiusKm ?? 0}
                  required
                />
              </Field>
              <Field id="teamSize" label="People in your team">
                <Input
                  id="teamSize"
                  name="teamSize"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={50}
                  defaultValue={profile?.teamSize ?? 1}
                  required
                />
              </Field>
            </div>
            <div>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="femaleLed" defaultChecked={profile?.femaleLed} />A
                woman leads the shoot
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  name="droneLicensed"
                  defaultChecked={profile?.attributes.droneLicensed === true}
                />
                I hold a drone licence
              </label>
            </div>
          </ActionForm>
        </section>
      ) : (
        <p>Your profile cannot be changed at the moment.</p>
      )}
    </>
  );
}
