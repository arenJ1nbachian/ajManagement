# ajManagement

A scheduling and staff management app for independent restaurants and small chains. Built with Next.js, React, TypeScript, PostgreSQL and Prisma.

Working in a restaurant made me familiar with a simple problem. When a manager changes a shift, someone may still be looking at yesterday’s copy of the schedule. My goal is to give the team one place to check the latest published week.

**In development.** Managers can work on draft schedules. Publishing a week and displaying it to employees are [still planned](https://github.com/arenJ1nbachian/ajManagement/issues/29).

## What works today

- Create a restaurant, set up positions and send staff invitations by email.
- Create, edit and delete shift assignments in a weekly grid.
- Check permissions separately for each restaurant when handling staff, position and scheduling requests.

## Why ownership and employment are separate

Imagine someone who owns a café, manages a diner and works weekends as a server at a third restaurant. The same account needs different permissions at each location.

| Restaurant | Relationship | Can manage shifts? | Can receive shifts? |
| --- | --- | --- | --- |
| Café | Owner with no staff role | Yes | No |
| Diner | Active manager | Yes | Yes, for assigned positions |
| Third restaurant | Active employee | No | Yes, for assigned positions |

The [access lookup](src/lib/permissions/access.ts) reads the owner from `Location` and the person's staff role and status from `UserLocation`. The [permission functions](src/lib/permissions/policies.ts) decide which actions are allowed. For example, when deleting a shift, the [API](src/app/api/shifts/route.ts) finds the restaurant through the saved shift's position before checking the caller's permissions.

See the [permission matrix](docs/permissions.md) for the full set of rules, including planned workflows.

## Run the permission tests

Use Node.js 22.12 or later in the 22.x series and npm. From the project root, run these commands. The policy tests do not require PostgreSQL or an email account.

```sh
npm ci
npm test
```

The [Vitest suite](src/lib/permissions/policies.test.ts) covers 114 cases across 11 permission functions. Use `npm run test:watch` during development. [Database integration tests](https://github.com/arenJ1nbachian/ajManagement/issues/21) are a separate step.

## Run the app locally

1. Install dependencies as above and create an empty PostgreSQL database for development.
2. Create a local `.env` in the project root. Replace the placeholders and keep the file out of Git.

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/ajmanagement_dev
JWT_ACCESS_SECRET=replace_with_a_random_secret
JWT_REFRESH_SECRET=replace_with_a_different_random_secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
RESEND_API_KEY=replace_with_your_resend_key
```

3. Apply the migrations to your development database, generate the Prisma client and start Next.js.

```sh
npx prisma migrate deploy
npx prisma generate
npm run dev
```

Open [localhost:3000](http://localhost:3000). Sending invitations requires a Resend account authorized to send from the address in the [employee route](src/app/api/employees/route.ts). Use a test recipient you control.

## Current limits

The shift editor currently updates an existing shift for the same employee, restaurant and date. [Split shifts and conflict handling](https://github.com/arenJ1nbachian/ajManagement/issues/30) are still in progress. The [ownership migration](docs/decisions/0001-separate-ownership-from-employment.md) also has follow-up work in [location selection](https://github.com/arenJ1nbachian/ajManagement/issues/22) and [staff membership](https://github.com/arenJ1nbachian/ajManagement/issues/23).
