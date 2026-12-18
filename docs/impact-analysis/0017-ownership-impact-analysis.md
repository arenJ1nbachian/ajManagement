# Ownership and employment impact analysis

[Issue #17](https://github.com/arenJ1nbachian/ajManagement/issues/17) ·
[ADR 0001](../decisions/0001-separate-ownership-from-employment.md) ·
Reviewed at `84698e5`

An owner can administer a restaurant without working there. Use
`Location.ownerId` to establish ownership and `UserLocation` to describe
employment. A staff membership can be absent, pending, active or inactive.
Only active staff qualify for new shifts.

This is an implementation checklist. The boxes track future work, not test
results. Confirm action-specific permissions in #18 before implementing #20.

## What to change first

Start with the data checks in #19. Keep the existing ownership representation
available while updating authorization (#20), session data (#22) and staff
workflows (#23). Use the regression cases below for #21 before retiring the
old representation in #24.

## Database query inventory

The 13 direct `prisma.userLocation` calls fall into three groups. Paths below
are relative to `src/app/api/`. Line numbers refer to the reviewed commit.
Classifications apply to individual operations, not entire routes.

### Modify seven calls

| Route and line | Implementation task | Regression check |
| --- | --- | --- |
| `auth/login/route.ts:44` | Retrieve restaurants owned by the user or linked through active employment. | An owner with no staff record sees the restaurant. An owner on staff sees it once. |
| `auth/refreshToken/renew/route.ts:55` | Share the login query and response mapping. | With unchanged data, renewal returns the same restaurant IDs and memberships as login. |
| `employees/route.ts:55` | Evaluate the sender's ownership independently of staff role. Read the restaurant name from the authorized location for the email at line 130. | An owner with no membership or an employee role can invite staff. Verify the restaurant name in the email preview. |
| `employees/route.ts:332` | Deactivate departing staff and retain their employment record. | Former staff keep historical shifts. An owner retains administrative access. Other restaurants are unchanged. |
| `locations/complete/route.ts:23` | Check ownership directly and update the corresponding location. | An owner without employment can complete setup. A manager cannot. |
| `positions/route.ts:27` | Permit position creation for the owner or an active manager at that location. | An owner without employment and an active manager can create positions. An ordinary employee cannot. |
| `positions/route.ts:123` | Permit retrieval for the owner or an active staff member. | An active employee can read positions. A pending or inactive non-owner cannot. |

### Preserve five staff operations

| Route and line | Why the operation still fits | Regression check |
| --- | --- | --- |
| `employees/route.ts:109` | The lookup concerns the invitee's existing membership. | A second invitation cannot create a duplicate membership for the same user and restaurant. |
| `employees/route.ts:148` | Invitations create pending employee or manager records. | Inviting staff leaves ownership unchanged. |
| `employees/route.ts:251` | Delivery failure cleanup concerns the newly created pending membership. | A simulated delivery failure leaves unrelated memberships and ownership intact. |
| `employees/route.ts:294` | The directory needs all membership statuses for its filters. | A working owner appears once. An owner without a staff record is absent. Former staff appear under inactive. |
| `invite/route.ts:123` | Acceptance activates the invited membership. | Accepting an invitation changes only the intended restaurant membership. |

### Investigate one schedule query

`shifts/route.ts:27` supplies both the weekly grid and the employee picker.
Filtering every row to active staff would hide shifts worked by former staff.

- [ ] Decide whether to return separate lists or mark each schedule row with
  eligibility. Keep historical shifts visible and restrict new assignments
  to active staff in both the interface and the write handler.
- [ ] Test an owner who manages two restaurants and works at only one. The
  owner can manage both schedules but can receive shifts only at that one.
- [ ] Decide how to handle already scheduled future shifts on deactivation.
  Preserve them until the product policy is settled.

## Session contract and screen checklist

These dependencies extend beyond direct membership queries. In particular,
a query can compile and return valid rows while omitting an owner.

### Restaurant creation and onboarding

- [ ] In `src/app/api/locations/route.ts`, replace the nested owner membership
  write at line 37 with an owner reference once the transition is complete.
  Creating a restaurant alone must not put its creator on the staff roster.
- [ ] In `src/app/(onboarding)/setup/page.tsx` and `src/context/AuthContext.tsx`,
  make the newly created restaurant active before navigating to position
  setup. Test creating B while A is selected. Positions, invitations and
  completion must all apply to B, leaving A unchanged.
- [ ] In `src/lib/setup.ts`, determine ownership from the authenticated ID
  and selected location. Update the callers in `src/app/(auth)/layout.tsx`,
  `src/app/(onboarding)/layout.tsx` and `src/app/(protected)/layout.tsx`.
  Verify that owners with and without employment resume at the correct step
  after reload. Staff should never enter another owner's setup flow.
- [ ] Check `src/app/(onboarding)/setup/roles/page.tsx` and
  `src/app/(onboarding)/setup/invite/page.tsx` against the selected restaurant's
  position count and completion timestamp. Completing setup should end the
  redirect cycle even when the owner has no membership.

### Login, renewal and restaurant switching

- [ ] In `src/types/auth.ts`, change `AuthenticationResponse.locations` to
  `AccessibleLocation[]`. Keep role and status together so a missing
  membership has one explicit representation.

  ```ts
  interface AccessibleLocation {
    location: LocationCount;
    membership: { role: $Enums.Role; status: $Enums.Status } | null;
  }
  ```

- [ ] In the shared session query, select only the caller's membership for
  each qualifying restaurant. Map an empty result to `null`. Preserve an
  owner's inactive membership if present. Include `ownerId`, position count
  and setup completion. Account for serialized timestamps at the API boundary.
- [ ] In `src/context/AuthContext.tsx`, derive `isOwner` from a signed-in user
  and a resolved active location. Read staff role from the nullable membership.
  With no active location, ownership must be false. Do not store a separate
  ownership flag that can go stale.
- [ ] Check `src/app/(auth)/login/page.tsx` and session renewal for empty lists
  and initial selection. If renewal removes access to the selected restaurant,
  clear its data and select only an accessible location.
- [ ] In `src/components/AddPersonForm.tsx`, use the same ownership decision
  for the grid layout and manager option. Check the separate invitation form
  in `src/app/(protected)/staff/page.tsx` too. Switch from owner at A to
  employee at B and verify that owner controls disappear.
- [ ] Test both `src/app/(protected)/staff/page.tsx` and
  `src/app/(protected)/schedule/page.tsx` while switching restaurants.
  Confirm the selected restaurant, displayed records and available actions
  agree after a slow response. Clear any shift selection from the prior location.

### Shared regression fixture

Use one account across these restaurants. Run the same assertions after login
and renewal. The selector should contain A, B, C and D exactly once each.

| Restaurant | Owner | Staff membership | Can manage shifts | Eligible for new shifts |
| --- | --- | --- | --- | --- |
| A | Yes | Active employee | Yes | Yes |
| B | Yes | None | Yes | No |
| C | Yes | Inactive employee | Yes | No |
| D | No | Active manager | Yes | Yes |
| E | No | Inactive manager | No | No |
| F | No | Pending employee | No | No |

Also test an active employee who owns no restaurants. Their restaurant must
appear in the selector and they can receive shifts without managing them.

## Migration and recovery checklist

1. **Prepare.** Back up the development data and verify restoration on an
   isolated copy. Record owner IDs, memberships and shift IDs per restaurant.
   Stop and resolve missing or competing owner records before backfilling.
2. **Expand.** Add a nullable owner foreign key. During the transition, keep
   creation writes compatible with old readers. Recheck restaurants created
   during the backfill before enforcing the required field.
3. **Backfill.** Copy the verified owner ID for each restaurant. Confirm every
   ID references an existing user and matches the original owner. Allow one
   user to own several locations.
4. **Reconcile employment.** Confirm each dummy owner's staffing status and
   staff role separately. Shift history can inform that decision but cannot
   establish current employment. Record unresolved cases and pause cleanup.
5. **Switch consumers.** Enforce the required owner reference once every
   writer supplies it. Coordinate the new session contract, authorization
   and roster changes. Verify the fixture above and compare historical
   assignments and unrelated memberships with the baseline.
6. **Contract.** Once old consumers are retired, apply the confirmed staff
   decisions, remove the legacy owner role and regenerate the Prisma client.
   Verify the schema, type checks and regression suite before release.

**Recovery.** Before cleanup, stop on any discrepancy and retain the legacy
records for comparison. Revert to a compatible application version only if
its reads and writes still work with the current schema. After cleanup,
rehearse restoring the snapshot and matching application version on an
isolated database. Reconcile later writes before replacing any live data.

## Separate follow-ups

Track rehiring inactive staff, handling partial invitation failures and
verifying that an acceptance updated exactly one membership outside this
refactor. Keep sensitive findings in private review notes.
