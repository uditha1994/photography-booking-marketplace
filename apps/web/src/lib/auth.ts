import 'server-only';
import { LoginInput, LoginResponse } from '@pbm/shared';
import type { AuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { requestLogin } from './api';

export const authOptions: AuthOptions = {
  session: { strategy: 'jwt', maxAge: 12 * 60 * 60 },
  pages: { signIn: '/sign-in' },
  providers: [
    CredentialsProvider({
      credentials: { email: { type: 'email' }, password: { type: 'password' } },
      async authorize(credentials) {
        const input = LoginInput.safeParse(credentials);
        if (!input.success) return null;

        const response = await requestLogin(input.data);
        if (response.status === 401 || response.status === 400) return null;
        if (!response.ok) throw new Error('SERVICE_UNAVAILABLE');

        const { accessToken, user } = LoginResponse.parse(await response.json());
        return { id: user.id, accessToken };
      },
    }),
  ],
  callbacks: {
    // The token stays in the encrypted cookie. No session callback copies it out,
    // so the session the browser can fetch never carries it.
    jwt({ token, user }) {
      if (user) token.accessToken = user.accessToken;
      return token;
    },
  },
};
