# Contributing

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Released code. Changes arrive by pull request from `dev` |
| `dev` | Integration. Changes arrive by pull request from a work branch |
| `feature/…`, `fix/…`, `chore/…`, `docs/…` | One per issue, cut from `dev` |

```bash
git switch dev && git pull
git switch -c feature/12-vendor-onboarding
git push -u origin feature/12-vendor-onboarding
gh pr create --base dev
```

Squash work branches into `dev`. Merge `dev` into `main` with a merge commit and
tag the release `vX.Y.Z`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`.

- Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`
- Scopes: `api`, `web`, `admin`, `shared`, `ui`, `db`

## Pull requests

- One issue, one pull request, with a test for its acceptance criteria.
- A schema change goes in its own pull request, apart from the feature using it.
- Define the shared Zod schema first, then the API and the interface.
- A person reads every line that touches sign-in, authorisation, file access,
  booking status or money.
