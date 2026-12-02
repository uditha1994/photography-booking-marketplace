# 0001. The backend is a separate API

**Decision.** The frontend and backend are separate applications in one
repository. The backend is one NestJS application organised into modules, not
microservices.

**Why.** Four surfaces and a later mobile application share one backend. A single
Next.js application would start faster, but the admin console would import the
public application and mobile would need a second API.

**Cost.** About three extra days in week 1.
