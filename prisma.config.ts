import { defineConfig } from 'prisma/config';

// Prisma CLI config for migrations, seeding, and schema inspection.
export default defineConfig({
  migrations: {
    seed: 'npx tsx prisma/seed.ts',
  },
  datasource: {
    url:
      process.env['DATABASE_URL'] ??
      'postgresql://savi_user:savi_password@localhost:5432/savi_dev',
  },
});
