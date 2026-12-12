'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { parseSse } from '@/lib/client/sse';
import { IconAlert, IconBlock, IconCheck, IconCube, IconList, IconUpload, IconX } from './icons';

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = '.stl,.obj,.3mf';
const STEPS = ['Measure', 'Read', 'Choose settings', 'Save'] as const;
const STEP_FOR: Record<string, number> = {
  'Measuring your model...': 0,
  'Reading your model...': 1,
  'Choosing print settings...': 2,
  'Saving your settings...': 3,
};

type StepState = 'pending' | 'active' | 'done' | 'failed';
interface Row {
  order_id: string; file: string; material: string; color: string; size_mm: string; layer_height: string;
  infill: string; walls: string; supports: boolean; risk: 'low' | 'medium' | 'high'; reader_verdict: string;
}

const fmtSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function sessionId(): string {
  try {
    let id = localStorage.getItem('pm-session');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('pm-session', id); }
    return id;
  } catch { return 'anonymous'; }
}

function Chip({ tone, label }: { tone: 'ok' | 'warn' | 'bad'; label: string }) {
  const cls = { ok: 'bg-[var(--ok-bg)] text-[var(--ok)]', warn: 'bg-[var(--warn-bg)] text-[var(--warn)]', bad: 'bg-[var(--bad-bg)] text-[var(--bad)]' }[tone];
  const Icon = tone === 'ok' ? IconCheck : tone === 'warn' ? IconAlert : IconBlock;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-medium leading-[18px] ${cls}`}>
      <span className="scale-[0.7] -mx-1"><Icon /></span>{label}
    </span>
  );
}
const verdictChip = (v: string) => <Chip tone={v === 'PRINTABLE' ? 'ok' : v === 'REJECT' ? 'bad' : 'warn'} label={v === 'PRINTABLE WITH WARNINGS' ? 'Printable with warnings' : v === 'PRINTABLE' ? 'Printable' : v === 'REJECT' ? 'Rejected' : v} />;
const riskChip = (r: Row['risk']) => <Chip tone={r === 'low' ? 'ok' : r === 'medium' ? 'warn' : 'bad'} label={`${r[0].toUpperCase()}${r.slice(1)} risk`} />;

export default function PrintMaster() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<StepState[]>(['pending', 'pending', 'pending', 'pending']);
  const [times, setTimes] = useState<(number | null)[]>([null, null, null, null]);
  const [live, setLive] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [rowsError, setRowsError] = useState('');
  const [broke, setBroke] = useState(false);
  const [newest, setNewest] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const t0 = useRef<number[]>([0, 0, 0, 0]);

  const loadRows = useCallback(async (highlight?: string) => {
    try {
      const r = await fetch('/api/settings', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message || 'Could not load settings.');
      setRows(j.rows); setRowsError('');
      if (highlight) setNewest(highlight);
    } catch (e) { setRowsError(e instanceof Error ? e.message : 'Could not load settings.'); }
  }, []);
  useEffect(() => {
    let live = true;
    fetch('/api/settings', { cache: 'no-store' })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.message || 'Could not load settings.'); return j.rows as Row[]; })
      .then((r) => { if (live) setRows(r); })
      .catch((e) => { if (live) setRowsError(e instanceof Error ? e.message : 'Could not load settings.'); });
    return () => { live = false; };
  }, []);

  function choose(f: File | null | undefined) {
    if (!f) return;
    setError(''); setReply('');
    setSteps(['pending', 'pending', 'pending', 'pending']); setTimes([null, null, null, null]);
    if (!/\.(stl|obj|3mf)$/i.test(f.name)) { setFile(null); setError('That file type is not supported. Choose an STL, OBJ or 3MF file.'); return; }
    if (f.size > MAX_BYTES) { setFile(null); setError(`File is ${fmtSize(f.size)}, over the 4 MB limit. Export the model with fewer triangles and try again.`); return; }
    setFile(f);
  }

  function setStep(active: number) {
    const now = Date.now();
    setSteps((s) => s.map((v, i) => (i < active ? 'done' : i === active ? 'active' : v === 'done' ? 'done' : 'pending')));
    setTimes((t) => t.map((v, i) => (i < active && v === null ? Math.max(1, Math.round((now - t0.current[i]) / 1000)) : v)));
    t0.current[active] = now;
  }

  async function run() {
    if (!file || running) return;
    setRunning(true); setError(''); setReply(''); setNewest('');
    setSteps(['pending', 'pending', 'pending', 'pending']); setTimes([null, null, null, null]);
    t0.current = [Date.now(), 0, 0, 0];
    let failedAt = 0; let sawDone = false;
    try {
      const form = new FormData();
      form.set('file', file); form.set('message', message); form.set('sessionId', sessionId());
      const res = await fetch('/api/chat', { method: 'POST', body: form });
      if (!res.ok || !res.body) {
        let msg = `The server answered ${res.status}.`;
        try { msg = (await res.json()).message ?? msg; } catch { /* keep default */ }
        throw new Error(msg);
      }
      setSteps(['active', 'pending', 'pending', 'pending']);
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const { events, rest } = parseSse(buf); buf = rest;
        for (const e of events) {
          if (e.event === 'progress' && e.data in STEP_FOR) { failedAt = STEP_FOR[e.data]; setStep(failedAt); setLive(e.data); }
          else if (e.event === 'message') { setReply(e.data); setLive('Reply ready.'); }
          else if (e.event === 'done') {
            sawDone = true;
            const now = Date.now();
            let saved = false; try { saved = JSON.parse(e.data).saved === true; } catch { /* ignore */ }
            setSteps(['done', 'done', 'done', saved ? 'done' : 'pending']);
            setTimes((t) => t.map((v, i) => v ?? Math.max(1, Math.round((now - (t0.current[i] || now)) / 1000))));
            let id = ''; try { id = JSON.parse(e.data).orderId ?? ''; } catch { /* ignore */ }
            loadRows(saved ? id : undefined);
          } else if (e.event === 'error') {
            let m = e.data;
            try { const j = JSON.parse(e.data); m = j.message ?? m; if (j.code === 'out_of_money') setBroke(true); } catch { /* plain text */ }
            throw new Error(m);
          }
        }
      }
      if (!sawDone) throw new Error('The connection ended before the run finished. Try again.');
    } catch (e) {
      setSteps((s) => s.map((v, i) => (i === failedAt && v !== 'done' ? 'failed' : v)));
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setLive('The run failed.');
    } finally { setRunning(false); }
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-24 md:px-6 md:pb-12">
      <header className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-2 text-[17px] font-semibold"><span className="text-primary"><IconCube /></span>Print Master</div>
        <p className="text-[13px] text-ink-2">Build volume 256 mm</p>
      </header>
      <h1 className="sr-only">Print Master</h1>

      {broke && (
        <div role="alert" className="card pm-rise mx-auto mt-10 max-w-xl p-8 text-center">
          <h2 className="text-[28px] font-semibold leading-[34px]">We ran out of money</h2>
          <p className="mt-3 text-[15px] text-ink-2">Print Master is switched off until more budget is added. Your earlier saved settings are still below.</p>
        </div>
      )}

      <div className={`mt-2 grid gap-6 md:grid-cols-12 ${broke ? 'hidden' : ''}`}>
        <section className="card p-5 md:col-span-5" aria-labelledby="job-h">
          <h2 id="job-h" className="text-[17px] font-semibold leading-6">Job</h2>
          {file ? (
            <div className="mt-4 flex h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-line bg-surface-2 px-4 text-center transition-all duration-200">
              <span className="text-primary"><IconCube /></span>
              <div className="max-w-full">
                <p className="truncate font-mono text-[13px] font-medium">{file.name}</p>
                <p className="text-[12px] text-ink-2">{fmtSize(file.size)}</p>
              </div>
              <button type="button" onClick={() => { setFile(null); setReply(''); setError(''); setSteps(['pending', 'pending', 'pending', 'pending']); }} disabled={running}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-primary/10 active:bg-primary/15 disabled:opacity-40 disabled:hover:bg-transparent">
                <IconX />Remove
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]); }}
              className={`mt-4 flex h-[220px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 text-center transition-colors duration-150 ${dragging ? 'border-primary bg-primary/10' : 'border-line-strong bg-surface-2'}`}
            >
              <span className="text-primary"><IconUpload /></span>
              <p className="text-[15px]">Drop an STL, OBJ or 3MF here (up to 4&nbsp;MB)</p>
              <button type="button" onClick={() => input.current?.click()} className="inline-flex h-10 items-center rounded-lg bg-primary-container px-4 text-[15px] font-medium text-on-primary-container hover:brightness-95 active:brightness-90 md:h-10">
                Choose a file
              </button>
            </div>
          )}
          <input ref={input} type="file" accept={ACCEPT} className="sr-only" aria-label="Choose a model file" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />

          <label htmlFor="msg" className="mt-5 block text-[13px] font-medium">Material and color</label>
          <input id="msg" value={message} onChange={(e) => setMessage(e.target.value)} disabled={running} maxLength={300}
            placeholder="e.g. black PETG"
            className="mt-1.5 h-10 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-[15px] text-ink placeholder:text-ink-2 focus:border-2 focus:border-primary disabled:opacity-40" />
          <p className="mt-1.5 text-[12px] text-ink-2">Leave it empty for white PLA.</p>

          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface p-4 md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
            <button type="button" onClick={run} disabled={!file || running}
              className="h-12 w-full rounded-lg bg-primary text-[15px] font-medium text-on-primary hover:brightness-110 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100 md:h-10">
              {running ? 'Working...' : 'Prepare settings'}
            </button>
          </div>
        </section>

        <section className="card p-5 md:col-span-7" aria-labelledby="run-h">
          <h2 id="run-h" className="text-[17px] font-semibold leading-6">Run</h2>
          <ol className="mt-4 space-y-0">
            {STEPS.map((name, i) => {
              const st = steps[i];
              return (
                <li key={name} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < STEPS.length - 1 && <span aria-hidden className={`absolute left-[9px] top-6 h-[calc(100%-1.5rem)] w-0.5 transition-colors duration-200 ${st === 'done' ? 'bg-primary' : 'bg-line'}`} />}
                  <span className="relative mt-0.5 flex h-5 w-5 items-center justify-center" aria-hidden>
                    {st === 'pending' && <span className="h-3 w-3 rounded-full border-2 border-ink-2" />}
                    {st === 'active' && <span className="pm-pulse h-3 w-3 rounded-full bg-primary" />}
                    {st === 'done' && <span className="text-primary"><IconCheck /></span>}
                    {st === 'failed' && <span className="text-[var(--bad)]"><IconX /></span>}
                  </span>
                  <div className="flex flex-1 items-baseline justify-between">
                    <span className={`text-[15px] ${st === 'pending' ? 'text-ink-2' : 'font-medium'}`}>{name}</span>
                    <span className="text-[12px] text-ink-2">{st === 'done' && times[i] !== null ? `${times[i]} s` : st === 'active' ? 'working' : st === 'failed' ? 'failed' : ''}</span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="sr-only" role="status" aria-live="polite">{live}</p>

          {!running && !reply && !error && steps.every((s) => s === 'pending') && (
            <p className="mt-5 text-[13px] text-ink-2">Your AI team measures the file, reads the numbers, picks settings, then saves one row.</p>
          )}
          {error && (
            <div role="alert" className="pm-rise mt-5 flex items-start gap-3 rounded-xl bg-[var(--bad-bg)] p-4 text-[var(--bad)]">
              <span className="mt-0.5"><IconAlert /></span>
              <div className="flex-1 text-[15px]">
                <p>{error}</p>
                {file && !running && <button type="button" onClick={run} className="mt-2 inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium underline underline-offset-2 hover:bg-black/5">Try again</button>}
              </div>
            </div>
          )}
          {reply && (
            <blockquote className="pm-rise mt-5 whitespace-pre-line rounded-xl bg-surface-2 p-4 text-[15px] leading-[22px]">{reply}</blockquote>
          )}
        </section>
      </div>

      <section className="card mt-6 p-5" aria-labelledby="rows-h">
        <h2 id="rows-h" className="text-[17px] font-semibold leading-6">Recent settings</h2>
        {rowsError && <p role="alert" className="mt-4 rounded-xl bg-[var(--bad-bg)] p-3 text-[13px] text-[var(--bad)]">{rowsError}</p>}
        {rows === null && !rowsError && <div className="mt-4 h-24 animate-pulse rounded-xl bg-surface-2" aria-label="Loading saved settings" />}
        {rows && rows.length === 0 && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-surface-2 px-4 py-10 text-center text-ink-2">
            <IconList />
            <p className="max-w-md text-[15px]">No saved settings yet. Each run adds one row: size, layer height, infill, walls, supports, risk and verdict.</p>
          </div>
        )}
        {rows && rows.length > 0 && (
          <>
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[15px]">
                <thead>
                  <tr className="bg-surface-2 text-[13px] font-medium text-ink-2">
                    {['Order', 'File', 'Material', 'Color', 'Size (mm)', 'Layer', 'Infill', 'Walls', 'Supports', 'Risk', 'Verdict'].map((h) => <th key={h} scope="col" className="h-10 whitespace-nowrap px-3 first:rounded-l-lg last:rounded-r-lg">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.order_id} className={`border-b border-line last:border-0 ${r.order_id === newest ? 'pm-flash' : ''}`}>
                      <td className="h-11 whitespace-nowrap px-3 font-mono text-[13px]">{r.order_id}</td>
                      <td className="max-w-[180px] truncate px-3 font-mono text-[13px]" title={r.file}>{r.file}</td>
                      <td className="px-3">{r.material}</td>
                      <td className="px-3">{r.color}</td>
                      <td className="whitespace-nowrap px-3">{r.size_mm}</td>
                      <td className="whitespace-nowrap px-3">{r.layer_height}</td>
                      <td className="whitespace-nowrap px-3">{r.infill}</td>
                      <td className="px-3">{r.walls}</td>
                      <td className="px-3">{r.supports ? 'Yes' : 'No'}</td>
                      <td className="px-3">{riskChip(r.risk)}</td>
                      <td className="px-3">{verdictChip(r.reader_verdict)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-4 space-y-3 md:hidden">
              {rows.map((r) => (
                <li key={r.order_id} className={`rounded-xl border border-line p-3 ${r.order_id === newest ? 'pm-flash' : ''}`}>
                  <div className="flex items-center justify-between gap-2"><span className="truncate font-mono text-[13px] font-medium">{r.file}</span>{verdictChip(r.reader_verdict)}</div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
                    <div><dt className="text-ink-2">Material</dt><dd>{r.material}, {r.color}</dd></div>
                    <div><dt className="text-ink-2">Size (mm)</dt><dd>{r.size_mm}</dd></div>
                    <div><dt className="text-ink-2">Layer, infill</dt><dd>{r.layer_height}, {r.infill}</dd></div>
                    <div><dt className="text-ink-2">Walls</dt><dd>{r.walls}</dd></div>
                    <div><dt className="text-ink-2">Supports</dt><dd>{r.supports ? 'Yes' : 'No'}</dd></div>
                    <div><dt className="text-ink-2">Risk</dt><dd>{riskChip(r.risk)}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
