import { connection } from 'next/server';
import { createSettingsStore } from '@/lib/db/supabase';
import { handleExport } from '@/lib/export/handleExport';

export async function POST(req: Request): Promise<Response> {
  await connection(); // always run at request time
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ message: 'Send the file and order id as multipart form data.' }, { status: 400 });
  }
  try {
    return await handleExport(form, createSettingsStore());
  } catch (e) {
    return Response.json({ message: e instanceof Error ? e.message : 'Server is not configured.' }, { status: 500 });
  }
}
