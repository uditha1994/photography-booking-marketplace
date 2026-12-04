import { CONTACT_PLACEHOLDER } from '@pbm/shared';
import { Fragment } from 'react';

/**
 * Message text with each hidden contact detail drawn as a sealed tag, so it reads as
 * something held back rather than as a typo.
 */
export function MaskedText({ text }: { text: string }) {
  const parts = text.split(CONTACT_PLACEHOLDER);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 && (
            <span className="mx-0.5 inline-flex items-center gap-1 rounded-full border border-dashed border-current px-2 align-baseline text-[0.85em] font-semibold whitespace-nowrap opacity-80">
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3 fill-current">
                <path d="M5 7V5a3 3 0 0 1 6 0v2h1v7H4V7h1Zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2Z" />
              </svg>
              shared once confirmed
            </span>
          )}
        </Fragment>
      ))}
    </>
  );
}
