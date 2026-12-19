/**
 * Seeds all 114 Surahs into remote Cloudflare D1 via parameterized D1 HTTP API
 * (avoids SQLITE_TOOBIG on large Surahs like Al-Baqarah).
 */
const ACCOUNT_ID = 'b243488215458cc1c447b662cb4c5c2e';
const DATABASE_ID = 'e2eac67f-351b-4bf6-a76c-c0f138d183b9';

interface ApiSurah {
  number: number;
  name: string;
  ayahs: Array<{ numberInSurah: number; text: string }>;
}

async function main() {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error('CLOUDFLARE_API_TOKEN is required');

  console.log('Fetching 114 Surahs...');
  const res = await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani');
  const payload = (await res.json()) as { data: { surahs: ApiSurah[] } };
  const surahs = payload.data.surahs;

  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DATABASE_ID}/query`;

  for (const surah of surahs) {
    const cleanAyahs = surah.ayahs.map((a) => ({
      numberInSurah: a.numberInSurah,
      text: a.text.trim(),
    }));
    const d1Res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sql: 'INSERT OR IGNORE INTO quran_surahs (number, name_ar, ayah_count, ayahs_json) VALUES (?, ?, ?, ?)',
        params: [surah.number, surah.name, cleanAyahs.length, JSON.stringify(cleanAyahs)],
      }),
    });
    if (!d1Res.ok) {
      const txt = await d1Res.text();
      throw new Error(`Surah ${surah.number} failed: ${d1Res.status} ${txt}`);
    }
  }
  console.log('Successfully seeded all 114 Surahs to remote D1!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
