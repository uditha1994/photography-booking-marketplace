# 0002. Vendors, not photographers

**Decision.** The central entity is `Vendor` with a vendor type. Service-specific
package fields live in a validated attributes object.

**Why.** Later services are added by seeding rows and writing one attribute set,
without altering tables that hold live bookings.

**Cost.** The database cannot type-check attributes. `packages/shared` does, on
every write.
