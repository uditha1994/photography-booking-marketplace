# Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> REQUESTED: client requests
    REQUESTED --> ACCEPTED: vendor accepts
    REQUESTED --> DECLINED: vendor declines
    REQUESTED --> EXPIRED: 24 hours pass
    REQUESTED --> CANCELLED: client cancels
    ACCEPTED --> CONFIRMED: vendor confirms deposit
    ACCEPTED --> CANCELLED: either side cancels
    CONFIRMED --> COMPLETED: vendor marks complete, on or after the event date
    CONFIRMED --> CANCELLED: either side cancels, or admin
    COMPLETED --> [*]
    DECLINED --> [*]
    EXPIRED --> [*]
    CANCELLED --> [*]
```

| From | To | Who | Side effects |
| --- | --- | --- | --- |
| none | REQUESTED | Client | Snapshot the package, set the 24 hour deadline, calculate commission |
| REQUESTED | ACCEPTED | Vendor | Deposit becomes payable |
| REQUESTED | DECLINED | Vendor | None |
| REQUESTED | EXPIRED | System | Counts against the response rate |
| REQUESTED | CANCELLED | Client | None |
| ACCEPTED | CONFIRMED | Vendor | Block the date, reveal contact details |
| ACCEPTED | CANCELLED | Client, vendor, admin | None |
| CONFIRMED | COMPLETED | Vendor, admin | Review becomes possible |
| CONFIRMED | CANCELLED | Client, vendor, admin | Release the date |

Every change writes a `BookingEvent` with the actor and time, in the same
transaction as the status. A change names the status it expects to leave, so two
simultaneous changes cannot both succeed. Anything not in the table is rejected.

## Deposit

The client pays the vendor by bank transfer and uploads the slip. The vendor
confirms receipt, or marks the slip as not received so the client can send
another. One slip waits at a time. Uploading a slip does not change the booking status. Only the
vendor's confirmation does. The platform stores the amount, date and slip, and
holds no money.

A dispute is separate from the status: a booking may have an open dispute in any
state from ACCEPTED onward.
