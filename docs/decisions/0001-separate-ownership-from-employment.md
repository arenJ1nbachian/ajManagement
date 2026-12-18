# ADR 0001 — Separate restaurant ownership from employment

## Status

Accepted for [issue #16](https://github.com/arenJ1nbachian/ajManagement/issues/16).

## Context

Each restaurant must have exactly one owner. A person can own several
restaurants and work shifts at only some of them.

[Issue #11](https://github.com/arenJ1nbachian/ajManagement/issues/11) moved
roles onto `UserLocation` so a person could have different responsibilities
at different restaurants. Its primary key, `(userId, locationId)`, prevents
duplicate memberships. It still allows two different users to hold the
`owner` role at the same restaurant, or a restaurant to have no owner.

An active owner record also leaves a question unanswered. Should that person
appear on the active staff roster and be eligible for shifts?

## Decision

Store ownership in a required `Location.ownerId` foreign key referencing
`User.id`. Each location has one value, and the foreign key requires that
user to exist. Allow the same user ID on multiple locations.

Use `UserLocation` for staff membership. Keep `manager` and `employee` as
staff roles. Only active members appear on the active roster and qualify
for new shifts. When someone stops working at a restaurant, deactivate
their membership and preserve their shift history.

For example, Aren owns two restaurants and works shifts only at A.

| Restaurant | Owner | Aren's staff membership | Can manage shifts | Can receive new shifts |
| --- | --- | --- | --- | --- |
| A | Aren | Active employee | Yes | Yes |
| B | Aren | None | Yes | No |

If Aren stops working at A, the membership becomes inactive. Aren can still
manage shifts at both restaurants.

For shift management, the server checks whether the authenticated user owns
the requested restaurant or has an active manager membership there. An
inactive staff membership never removes ownership privileges.

## Alternatives considered

| Approach | What it enforces | Limitation |
| --- | --- | --- |
| Keep ownership as a membership role | One membership per user per restaurant | Allows zero or multiple owners and leaves employment ambiguous. |
| Add a unique constraint on `(locationId, role)` | At most one member per role at each restaurant | Also limits each restaurant to one manager and one employee. |
| Add a partial unique index on `locationId` for owner rows | At most one owner per restaurant, with any number of managers and employees | Still permits zero owners and requires a separate way to represent employment. |

## Consequences

- Restaurant creation must supply a valid owner. Deleting an owner account
  requires resolving ownership of every affected restaurant first.
- Login and session renewal must combine owned restaurants with those
  accessible through staff membership, showing each restaurant once.
- Staff and scheduling queries can use membership status independently of
  ownership. Administrative checks must also account for owners without a
  membership.
- The migration must flag missing or conflicting owners for review. For
  each existing owner, confirm employment separately. Past shifts alone
  cannot establish whether someone still works there.
- Retire the legacy `owner` role only after the application uses the new
  ownership reference and existing staff records have been reconciled.
