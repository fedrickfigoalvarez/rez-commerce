This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/page.tsx`. The page auto-updates as you edit the file.

## Database

Copy `.env.example` to `.env` and fill in the Supabase PostgreSQL connection strings. Use the pooled connection string for `DATABASE_URL` and the direct connection string for `DIRECT_URL`.

```bash
bun run db:generate
bun run db:migrate --name <migration-name>
bun run db:deploy
bun run db:check
```

## Authentication and roles

Better Auth runs at `/api/auth/*`. Set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in `.env` before starting the app. Public registration always creates a `customer` account; the `role` field is server-controlled and cannot be set through registration or profile updates.

For local development, register a user through the app first, then grant the admin role from the server:

```bash
bun run admin:grant -- user@example.com
```

The provisioning script refuses to run when `NODE_ENV=production`.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
