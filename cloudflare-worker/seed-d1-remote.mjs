import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

execSync(
  `npx wrangler d1 execute steam-db --remote --file="${path.join(__dirname, 'd1-schema.sql')}"`,
  { cwd: __dirname, stdio: 'inherit' }
);
