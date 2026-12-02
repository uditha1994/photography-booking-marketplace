# 0003. Billing is built dormant

**Decision.** `Plan`, `Subscription` and `CommissionRule` exist from the first
migration. Every vendor is on a Free plan at zero. `BILLING_ENABLED` is off.
Commission is calculated and recorded on every booking.

**Why.** Turning billing on becomes a flag and a rate change on data that already
has the right shape.

**Cost.** About two days, and tables that look unused.
