# Restaurant permissions

This document records the MVP rules agreed in [issue #18](https://github.com/arenJ1nbachian/ajManagement/issues/18).
Use it to review authorization decisions and design regression tests. Some
workflows, including archival and schedule publishing, are planned features.

## How to read the tables

Each decision applies to **one restaurant**. The server identifies the caller,
checks which restaurant owns the resource, and evaluates the action there.
The selected restaurant in the browser controls what the interface displays.
The server must independently enforce the same rules and limit returned fields.

| Relationship at this restaurant | Access at an active restaurant |
| --- | --- |
| Owner | Owner permissions, even with no staff record or an inactive, pending or employee membership |
| Active manager | Manager permissions at this restaurant only |
| Active employee | Employee permissions at this restaurant only |
| Pending member | May accept their own valid invitation. No staff access yet. |
| Inactive member | No staff access, including schedule history. May return through reinvitation. |
| Non-member | No restaurant access unless they own it |

The **Manager** and **Employee** columns always mean active memberships.
An owner uses the **Owner** column for administrative actions. To receive
shifts, the owner must independently meet the same eligibility rules as staff.
An archived restaurant overrides the normal permissions below.

For example, Aren owns A and B, works at A and manages C. Aren can administer
A and B, receive shifts at A but not B, and exercise manager permissions at C.
Ownership of A and B grants no extra authority at C.

See [ADR 0001](decisions/0001-separate-ownership-from-employment.md) and the
[ownership impact analysis](impact-analysis/0017-ownership-impact-analysis.md).

## 1. Restaurant management

| Action | Owner | Manager | Employee |
| --- | --- | --- | --- |
| Edit name, address or phone number | Yes | No | No |
| Complete initial setup | Yes | No | No |
| Archive a restaurant | Yes | No | No |
| View an archived restaurant's staff and schedule history | Yes | No | No |
| Restore an archived restaurant | Yes | No | No |
| Permanently delete a restaurant | No | No | No |

An owner may create multiple restaurants. Each has exactly one owner.

**Archival** removes the restaurant from the normal location selector,
invalidates outstanding invitations and preserves membership statuses and
history. Only the owner can open the separate archive view. It is read-only
apart from restoration. No one can edit settings, positions or shifts, send
invitations, or publish schedules while the restaurant is archived.

**Restoration** requires the owner to review staff access before reactivation.
Do not automatically grant access based on a preserved active status before
that review. Invitations invalidated during archival stay invalid.

## 2. Employee management

| Action | Owner | Manager | Employee |
| --- | --- | --- | --- |
| Deactivate an ordinary employee | Yes | Yes | No |
| Deactivate another manager | Yes | No | No |
| Change the owner's own employment status | Yes | No | No |
| Promote an employee or demote a manager | Yes | No | No |
| View another staff member's email or phone number | Yes | Yes | No |
| Edit another person's account information | No | No | No |
| Leave one's own active staff membership | Yes | Yes | Yes |

Check both the caller and the person affected. A manager cannot deactivate
the owner even if the owner's staff role is employee. Only the owner can
deactivate or reactivate their own employment. This leaves ownership intact.

**Personal accounts.** Each person controls their own name, phone, email and
password across restaurants. Email changes require verification. Employee
responses must omit coworkers' contact details, including in schedule data.

**Leaving.** After confirmation, a voluntary departure takes effect immediately.
Mark the membership inactive, notify the owner and relevant managers, flag
future shifts for reassignment and preserve past assignments. Retain the
membership record when management deactivates staff as well.

## 3. Invitations and returning staff

| Action | Owner | Manager | Employee |
| --- | --- | --- | --- |
| Invite or reinvite an ordinary employee | Yes | Yes | No |
| Resend or revoke an employee invitation | Yes | Yes | No |
| Invite or reinvite a manager | Yes | No | No |
| Resend or revoke a manager invitation | Yes | No | No |
| Invite another owner | No | No | No |

Any active manager at the restaurant may manage an employee invitation,
regardless of who sent it. Only the intended recipient may accept a valid
invitation. A pending role grants no staff permissions.

Returning staff keep their existing membership and history. A new invitation
moves an inactive membership to pending. Acceptance restores active status.
If the invitation expires, the membership returns to inactive. A revoked
invitation cannot activate access. Owners can restore their own employment
without inviting themselves.

## 4. Positions

| Action | Owner | Manager | Employee |
| --- | --- | --- | --- |
| View restaurant positions | Yes | Yes | Yes |
| Create, edit or remove positions | Yes | Yes | No |
| Assign positions to staff or remove assignments | Yes | Yes | No |

Archive positions with historical shifts so those assignments remain
readable. A job position named “Manager” grants no administrative permissions.

## 5. Shift management and publishing

| Action | Owner | Manager | Employee |
| --- | --- | --- | --- |
| Create, edit or delete shifts in a draft | Yes | Yes | No |
| Publish a weekly schedule | Yes | Yes | No |
| Prepare and republish revisions | Yes | Yes | No |

**Eligibility.** Owners and managers may schedule any eligible staff member,
including themselves, other managers and working owners. Verify that the
assignee is active at this restaurant and holds the selected restaurant
position. Preserve historical shifts when eligibility changes.

**Time conflicts.** Allow multiple shifts on the same day. A shift may start
when another ends. Reject overlaps across all restaurants, including shifts
that cross midnight. Require an explicit **Ends next day** selection for an
overnight shift and keep it as one assignment. For a conflict elsewhere,
return only a generic message such as “This employee has a scheduling
conflict during the selected time.” Omit the other restaurant, position and
shift details.

**Publication.** Management explicitly publishes a whole week. Keep the
last published version visible while management edits a separate draft.
Only republication replaces the employee-visible version.

| Event | Email recipients |
| --- | --- |
| Draft created or edited | None |
| First publication | All active staff at the restaurant |
| Republication | Only staff whose shifts were added, removed, rescheduled or assigned a different position |

Compare revisions against the previous published version so staff who lost
their last shift are included. Email a link to the current schedule and keep
the schedule itself in the app.

## 6. Schedule visibility

| Action | Owner | Manager | Employee |
| --- | --- | --- | --- |
| View drafts and unpublished revisions | Yes | Yes | No |
| View the full current and upcoming published schedule | Yes | Yes | Yes |
| View personal historical shifts | Yes | Yes | Yes |
| View coworkers' historical shifts | Yes | Yes | No |

Employees can see coworkers' names, positions and shift times on current
and upcoming published schedules. History shows scheduled hours. It does
not establish actual hours worked.

## Regression scenarios

Use these examples alongside the tables when testing allowed and denied
actions. For denied writes, verify that no records changed.

| Given | When | Expected result |
| --- | --- | --- |
| Owner with no staff record | Complete setup and create a position, then try to assign themselves a shift | Setup and position creation succeed. Self-assignment fails. |
| Manager at A, employee at B | Switch from A to B and try to publish at B | B's employee permissions apply. Publication fails. |
| Owner on staff as an employee | A manager tries to deactivate the owner | Employment and ownership both remain unchanged. |
| Two managers at A | The second manager resends the first manager's employee invitation | Resend succeeds. Neither manager can resend a manager invitation. |
| Former employee with past shifts | A reinvitation expires | Membership returns to inactive and historical shifts remain intact. |
| Archived restaurant | A pending invitee follows an old link and an active manager opens the schedule | Neither gains access. Only the owner can consult the archive. |
| Staff member qualified only as a server | Assign a cook shift | Reject the assignment even when an owner submits it. |
| Friday shift ends Saturday at 02:00 | Assign a Saturday shift elsewhere at 01:00, then at 02:00 | Reject the overlap without revealing details. Allow the adjacent shift. |
| A published week with two employees | Remove one person's only shift in a revision | Both see the old week until republication. Only the affected person receives an update. |
| Active employee viewing a prior week | Request schedule history | Return only their own shifts and omit coworkers' personal data. |
