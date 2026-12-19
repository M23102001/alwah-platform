import { hashPassword } from '../src/utils/crypto.ts';

const h = await hashPassword('23102001#');
const res = await fetch(
  'https://api.cloudflare.com/client/v4/accounts/b243488215458cc1c447b662cb4c5c2e/d1/database/e2eac67f-351b-4bf6-a76c-c0f138d183b9/query',
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sql: 'UPDATE users SET name = ?, phone = ?, password_hash = ? WHERE id = 1',
      params: ['المدير العام - Sibai', 'Sibai', h],
    }),
  }
);
console.log(res.status, await res.text());
