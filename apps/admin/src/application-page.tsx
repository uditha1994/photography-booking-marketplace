import type { ApplicationDetail } from '@pbm/shared';
import { type StatusTone, StatusPill } from '@pbm/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { documentUrl, fetchApplication } from './api';
import { DecisionForm } from './decision-form';
import { formatDateTime } from './format';

const languageNames = { si: 'Sinhala', ta: 'Tamil', en: 'English' };

const statusTones: Record<ApplicationDetail['status'], StatusTone> = {
  DRAFT: 'neutral',
  PENDING_REVIEW: 'waiting',
  REJECTED: 'stopped',
  APPROVED: 'done',
  SUSPENDED: 'stopped',
};

const statusNames: Record<ApplicationDetail['status'], string> = {
  DRAFT: 'Not sent yet',
  PENDING_REVIEW: 'Waiting for a decision',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

function describe(application: ApplicationDetail): [string, string][] {
  const { owner, profile } = application;
  return [
    ['Applicant', owner.name],
    ['Email', owner.email],
    ['Phone', owner.phone ?? 'Not given'],
    ['Based in', profile.baseDistrict],
    ['Serves', profile.serviceDistricts.join(', ')],
    ['Travel radius', `${profile.travelRadiusKm} km`],
    ['Languages', profile.languages.map((code) => languageNames[code]).join(', ')],
    ['Team size', String(profile.teamSize)],
    ['A woman leads the shoot', profile.femaleLed ? 'Yes' : 'No'],
    ['Drone licence', profile.attributes.droneLicensed === true ? 'Yes' : 'No'],
  ];
}

export function ApplicationPage() {
  const { vendorId = '' } = useParams();
  const query = useQuery({
    queryKey: ['application', vendorId],
    queryFn: () => fetchApplication(vendorId),
  });

  if (query.isPending) return <p>Loading</p>;
  if (query.isError) return <p role="alert">{query.error.message}</p>;

  const application = query.data;
  const [latest, ...earlier] = application.verifications;

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <Link to="/" className="underline underline-offset-4">
          Back to applications
        </Link>
        <h1 className="text-5xl">{application.profile.displayName}</h1>
        <StatusPill tone={statusTones[application.status]}>
          {statusNames[application.status]}
        </StatusPill>
      </header>

      <section className="panel space-y-3 p-5 sm:p-7">
        <h2 className="text-2xl">Profile</h2>
        <p className="max-w-prose whitespace-pre-line">{application.profile.bio}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          {describe(application).map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-ink-soft">{term}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {latest && (
        <section className="panel space-y-3 p-5 sm:p-7">
          <h2 className="text-2xl">Identity</h2>
          <p className="text-ink-soft">
            Sent {formatDateTime(latest.submittedAt)}. Every view is recorded.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            {[
              { id: latest.idFileId, title: 'ID photo' },
              { id: latest.selfieFileId, title: 'Selfie' },
            ].map(({ id, title }) => (
              <figure key={id} className="space-y-2">
                <img
                  src={documentUrl(id)}
                  alt={title}
                  className="max-h-96 w-full rounded-control bg-sapphire-soft object-contain"
                />
                <figcaption>{title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="panel space-y-3 p-5 sm:p-7">
        <h2 className="text-2xl">Portfolio</h2>
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {application.portfolio.map((photo) => (
            <li key={photo.id}>
              <img
                src={photo.url}
                alt={photo.altText}
                loading="lazy"
                className="aspect-square w-full rounded-control bg-sapphire-soft object-cover"
              />
              <p className="text-ink-soft">{photo.category.name}</p>
            </li>
          ))}
        </ul>
      </section>

      {earlier.length > 0 && (
        <section className="panel space-y-3 p-5 sm:p-7">
          <h2 className="text-2xl">Earlier decisions</h2>
          <ul className="space-y-2">
            {earlier.map((item) => (
              <li key={item.submittedAt}>
                {formatDateTime(item.submittedAt)}: {item.reason ?? item.decision.toLowerCase()}
              </li>
            ))}
          </ul>
        </section>
      )}

      {application.status === 'PENDING_REVIEW' && <DecisionForm vendorId={application.vendorId} />}
    </article>
  );
}
