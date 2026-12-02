'use client';

import { Button } from '@pbm/ui';
import { signOut } from 'next-auth/react';

export function SignOutButton() {
  return (
    <Button variant="quiet" onClick={() => signOut({ callbackUrl: '/' })}>
      Sign out
    </Button>
  );
}
