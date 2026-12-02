# 0007. Uploads pass through the API

**Decision.** Browsers send files to the API, up to 10 MB, and the API checks and
stores them. ID documents are streamed back through the API, not linked.

**Why.** The type is checked from the bytes before anything is stored, and an ID
document has no address of its own that could be shared.

**Cost.** Files use API memory and bandwidth. The web host must accept 11 MB request
bodies, which rules out some serverless hosts. Direct uploads can replace this for
portfolio photos if volume calls for it.
