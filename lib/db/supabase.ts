import { createClient } from '@supabase/supabase-js';
import type { SettingsStore, StoredRow } from '@/lib/tools/saveSettings';
import type { ExportRow } from '@/lib/export/build3mf';

/** Server-side only: uses the service-role key, which must never reach the browser. */
export function createSettingsStore(): SettingsStore & { byOrderId(id: string): Promise<ExportRow | null> } {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  const db = createClient(url, key, { auth: { persistSession: false } });
  return {
    async insert(r: StoredRow) {
      const { error } = await db.from('print_settings').insert({
        order_id: r.orderId, session_id: r.sessionId, file: r.file, material: r.material, color: r.color,
        size_mm: r.sizeMm, layer_height: r.layerHeight, infill: r.infill, walls: r.walls, temps: r.temps,
        speed: r.speed, supports: r.supports, orientation: r.orientation, risk: r.risk, notes: r.notes,
        measurements: r.measurements, reader_verdict: r.readerVerdict,
      });
      if (error) throw new Error(error.message);
    },
    async recent(limit: number) {
      const { data, error } = await db
        .from('print_settings')
        .select('order_id,created_at,file,material,color,size_mm,layer_height,infill,walls,supports,risk,reader_verdict')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    async byOrderId(id: string) {
      const { data, error } = await db
        .from('print_settings')
        .select('order_id,created_at,file,material,color,size_mm,layer_height,infill,walls,temps,speed,supports,orientation,risk,reader_verdict,notes')
        .eq('order_id', id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as ExportRow | null) ?? null;
    },
  };
}
