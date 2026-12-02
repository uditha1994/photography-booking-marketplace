'use client';

import { useState } from 'react';
import { Input } from './input';

/** The email and password pair, shared so both sign-in forms work with autofill. */
export function SignInFields() {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <div className="space-y-1">
        <label htmlFor="email" className="block font-semibold">
          Email
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          required
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="current-password" className="block font-semibold">
          Password
        </label>
        <Input
          id="current-password"
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          enterKeyHint="done"
          required
        />
        <label className="flex min-h-11 w-fit items-center gap-2">
          <input
            type="checkbox"
            checked={visible}
            onChange={(event) => setVisible(event.target.checked)}
          />
          Show password
        </label>
      </div>
    </>
  );
}
