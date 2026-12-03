import Link from 'next/link';

export function BackToApplication() {
  return (
    <p>
      <Link href="/vendor" className="underline underline-offset-4">
        Back to your application
      </Link>
    </p>
  );
}
