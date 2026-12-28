// Edge Function: nimmt einen Eintrag für die Bestenliste entgegen, prüft ihn und speichert ihn.
// Der geheime Schlüssel kommt aus der Umgebung von Supabase und steht nie im Repository.
import { Bremse, pruefe } from './pruefen.js';

const bremse = new Bremse();
const ALLOWED = ['https://gxdomenik-cell.github.io', 'http://localhost:8000'];

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') ?? '';
  const headers = {
    'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Access-Control-Allow-Headers': 'apikey, content-type',
    'Access-Control-Allow-Methods': 'POST',
    'Content-Type': 'application/json; charset=utf-8',
    Vary: 'Origin',
  };
  const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return answer(405, { fehler: 'Nur Einträge sind möglich.' });

  try {
    const text = await req.text();
    if (text.length > 400) return answer(400, { fehler: 'Der Eintrag ist zu lang.' });
    let data: unknown = null;
    try {
      data = JSON.parse(text);
    } catch { /* wird gleich als unvollständig abgelehnt */ }
    const { eintrag, fehler, status } = pruefe(data);
    if (!eintrag) return answer(status, { fehler });

    const sender = (req.headers.get('x-forwarded-for') ?? 'unbekannt').split(',')[0].trim();
    if (!bremse.darf(sender)) return answer(429, { fehler: 'Das war etwas schnell. Versuch es in einer Minute noch einmal.' });

    const neu = Deno.env.get('SUPABASE_SECRET_KEYS'), alt = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const key: string = (neu && JSON.parse(neu).default) || alt;
    const saved = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/eintrag_speichern`, {
      method: 'POST',
      // Die neuen Schlüssel gehören nur in „apikey“, der alte braucht zusätzlich „Authorization“
      headers: { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) },
      body: JSON.stringify({ p_name: eintrag.name, p_punkte: eintrag.punkte, p_stufe: eintrag.stufe, p_fahrzeug: eintrag.fahrzeug }),
    });
    if (!saved.ok) throw new Error(`Datenbank antwortet mit ${saved.status}`);
    if (await saved.json() !== 'ok') return answer(429, { fehler: 'Gerade tragen sich sehr viele ein. Versuch es gleich noch einmal.' });
    return answer(201, { ok: true });
  } catch (e) {
    console.error(e);
    return answer(500, { fehler: 'Das hat nicht geklappt. Versuch es später noch einmal.' });
  }
});
