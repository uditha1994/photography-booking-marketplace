# 0006. Branching

**Decision.** `main` holds released code. `dev` is the integration branch. Work
happens on short branches from `dev` and returns by pull request. A release is a
pull request from `dev` to `main`.

**Why.** Nothing reaches released code without passing through staging.
