import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { ModulesContainer, Reflector } from '@nestjs/core';
import type { UserRole } from '@pbm/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { IS_PUBLIC, ROLES } from '../src/common/decorators.js';
import { bearer } from './booking-fixture.js';
import { startTestApp } from './helpers.js';

const { app, http, login } = await startTestApp();
afterAll(() => app.close());

interface Route {
  method: string;
  path: string;
  isPublic: boolean;
  roles: UserRole[] | undefined;
}

const join = (...parts: string[]) =>
  `/${parts
    .flatMap((part) => part.split('/'))
    .filter(Boolean)
    .join('/')}`;

/** Every route the application serves, read from the controllers Nest loaded. */
function discoverRoutes(): Route[] {
  const reflector = app.get(Reflector);
  const routes: Route[] = [];
  for (const module of app.get(ModulesContainer).values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype as (new (...args: never[]) => unknown) | null;
      if (!controller) continue;
      const base = ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, controller) ?? '');
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function' || name === 'constructor') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
        if (method === undefined) continue;
        const paths = ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, handler) ?? '');
        const targets = [handler as () => unknown, controller];
        const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets) === true;
        const roles = reflector.getAllAndOverride<UserRole[] | undefined>(ROLES, targets);
        for (const prefix of base) {
          for (const path of paths) {
            const full = join(prefix, path);
            const excluded = full === '/' || full === '/health';
            routes.push({
              method: RequestMethod[method],
              path: excluded ? full : join('v1', full),
              isPublic,
              roles,
            });
          }
        }
      }
    }
  }
  return routes;
}

/** A path with every parameter filled, so the request reaches the guards. */
const concrete = (path: string) =>
  path
    .replace(':reference', 'SB-AAAAAA')
    .replace(/:(\w*[iI]d)\b/g, '00000000-0000-4000-8000-000000000000')
    .replace(/:\w+/g, 'x');

const call = (route: Route) => {
  const agent = http();
  const path = concrete(route.path);
  switch (route.method) {
    case 'GET':
      return agent.get(path);
    case 'POST':
      return agent.post(path);
    case 'PUT':
      return agent.put(path);
    case 'PATCH':
      return agent.patch(path);
    case 'DELETE':
      return agent.delete(path);
    default:
      throw new Error(`No test for ${route.method} ${route.path}`);
  }
};

const routes = discoverRoutes();
const name = (route: Route) => `${route.method} ${route.path}`;

/**
 * The only routes open without signing in. Adding a public route means adding it
 * here, in the same pull request, where a reviewer sees it.
 */
const PUBLIC = [
  'GET /',
  'GET /health',
  'GET /v1/flags',
  'GET /v1/districts',
  'GET /v1/vendor-types/:code/categories',
  'GET /v1/marketplace/categories/:slug/vendors',
  'GET /v1/marketplace/sitemap',
  'GET /v1/marketplace/vendors/:slug',
  'GET /v1/marketplace/vendors/:slug/packages/:id',
  'GET /v1/marketplace/vendors/:slug/dates/:date',
  'POST /v1/auth/login',
  'POST /v1/auth/register/vendor',
  'POST /v1/auth/register/client',
  'POST /v1/auth/admin/login',
  'POST /v1/auth/admin/logout',
].sort();

/** Signed-in routes open to every role. Everything else names its roles. */
const ANY_ROLE = ['GET /v1/auth/me'];

describe('every route', () => {
  it('was found', () => {
    expect(routes.length).toBeGreaterThan(60);
    expect(new Set(routes.map(name)).size).toBe(routes.length);
  });

  it('is public only when listed here', () => {
    expect(
      routes
        .filter((route) => route.isPublic)
        .map(name)
        .sort(),
    ).toEqual(PUBLIC);
  });

  it('names the roles it is for, unless it is public or for anyone signed in', () => {
    const unnamed = routes
      .filter((route) => !route.isPublic && !route.roles?.length)
      .map(name)
      .filter((route) => !ANY_ROLE.includes(route));
    expect(unnamed).toEqual([]);
  });

  it('answers 401 to a caller who is not signed in', async () => {
    const open: string[] = [];
    for (const route of routes.filter((item) => !item.isPublic)) {
      const response = await call(route);
      if (response.status !== 401) open.push(`${name(route)} answered ${response.status}`);
    }
    expect(open).toEqual([]);
  });

  it('answers 401 to a token that is not ours', async () => {
    const forged =
      'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ4Iiwicm9sZSI6IkFETUlOIn0.c2lnbmF0dXJl';
    const route = routes.find((item) => item.path === '/v1/admin/metrics')!;
    await call(route).set('Authorization', forged).expect(401);
  });
});

describe('admin routes', () => {
  const admin = routes.filter((route) => route.path.startsWith('/v1/admin'));

  it('are for admins only', () => {
    expect(admin.length).toBeGreaterThan(15);
    expect(admin.filter((route) => route.roles?.join() !== 'ADMIN').map(name)).toEqual([]);
  });

  it('answer 403 to clients and vendors', async () => {
    const client = bearer((await login('client@example.test').expect(200)).body.accessToken);
    const vendor = bearer((await login('vendor@example.test').expect(200)).body.accessToken);
    const let_through: string[] = [];
    for (const route of admin) {
      for (const as of [client, vendor]) {
        const response = await call(route).set(as);
        if (response.status !== 403) let_through.push(`${name(route)} answered ${response.status}`);
      }
    }
    expect(let_through).toEqual([]);
  });
});

describe('role routes', () => {
  it('answer 403 to a signed-in role they are not for', async () => {
    const tokens = {
      CLIENT: bearer((await login('client@example.test').expect(200)).body.accessToken),
      VENDOR: bearer((await login('vendor@example.test').expect(200)).body.accessToken),
    };
    const wrong: string[] = [];
    for (const route of routes.filter(
      (item) => item.roles?.length && !item.path.startsWith('/v1/admin'),
    )) {
      for (const [role, as] of Object.entries(tokens)) {
        if (route.roles!.includes(role as UserRole)) continue;
        const response = await call(route).set(as);
        if (response.status !== 403)
          wrong.push(`${name(route)} as ${role} answered ${response.status}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('files', () => {
  it('cannot be listed by anyone, in either bucket', async () => {
    for (const bucket of ['pbm-test-public', 'pbm-test-private']) {
      const response = await fetch(`http://localhost:7070/${bucket}?list-type=2`);
      expect(response.status, bucket).toBe(403);
    }
  });
});
