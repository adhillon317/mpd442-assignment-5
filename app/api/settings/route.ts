import { connection } from 'next/server';
import { createSettingsStore } from '@/lib/db/supabase';


export async function GET(): Promise<Response> {
  await connection(); // always run at request time, never prerender
  try {
    return Response.json({ rows: await createSettingsStore().recent(20) });
  } catch (e) {
    return Response.json({ message: e instanceof Error ? e.message : 'Could not load settings.' }, { status: 500 });
  }
}
