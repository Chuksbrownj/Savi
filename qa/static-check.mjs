import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const failures = [];
const required = [
  'apps/api/src/lib/orders/state-machine.ts',
  'apps/api/src/lib/payments/reconcile.ts',
  'apps/api/src/lib/dispatch/engine.ts',
  'apps/api/src/lib/notifications/service.ts',
  'apps/api/src/lib/location/geo.ts',
  'prisma/schema.prisma',
];
for (const rel of required) if (!fs.existsSync(path.join(root, rel))) failures.push(`Missing required file: ${rel}`);

const packages = ['api','customer','business_web','dispatch','superadmin'];
const ports = new Map();
for (const app of packages) {
  const file = path.join(root, 'apps', app, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  const match = pkg.scripts?.dev?.match(/-p\s+(\d+)/);
  if (match) {
    const port = match[1];
    if (ports.has(port)) failures.push(`Dev port collision: ${app} and ${ports.get(port)} both use ${port}`);
    ports.set(port, app);
  }
}

const schema = fs.readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8');
for (const model of ['User','Business','Order','Payment','DispatchTask','Notification','RiderLocationPing']) {
  if (!schema.includes(`model ${model} {`)) failures.push(`Prisma model missing: ${model}`);
}

if (failures.length) {
  console.error('Savi QA static checks failed:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log(`Savi QA static checks passed. Checked ${required.length} core files, ${packages.length} app ports, and critical Prisma models.`);
