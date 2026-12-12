'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { parseSse } from '@/lib/client/sse';
import { IconAlert, IconCircleCheck, IconCube, IconDownload, IconList, IconOctagon, IconUpload, IconX } from './icons';

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = '.stl,.obj,.3mf';
const OPS = [
  { no: '10', name: 'Measure', who: 'Code' },
  { no: '20', name: 'Read', who: 'Reader agent' },
  { no: '30', name: 'Choose settings', who: 'Settings agent' },
  { no: '40', name: 'Save', who: 'Database' },
] as const;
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

function Plate({ tone, label }: { tone: 'ok' | 'warn' | 'bad'; label: string }) {
  const cls = { ok: 'bg-[var(--ok-bg)] text-[var(--ok)]', warn: 'bg-[var(--warn-bg)] text-[var(--warn)]', bad: 'bg-[var(--bad-bg)] text-[var(--bad)]' }[tone];
  const Icon = tone === 'ok' ? IconCircleCheck : tone === 'warn' ? IconAlert : IconOctagon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] px-2 py-0.5 text-[13px] font-semibold leading-[18px] ${cls}`}>
      <span className="scale-[0.75] -mx-0.5"><Icon /></span>{label}
    </span>
  );
}
const verdictPlate = (v: string) => <Plate tone={v === 'PRINTABLE' ? 'ok' : v === 'REJECT' ? 'bad' : 'warn'} label={v === 'PRINTABLE WITH WARNINGS' ? 'With warnings' : v === 'PRINTABLE' ? 'Printable' : v === 'REJECT' ? 'Rejected' : v} />;
const riskPlate = (r: Row['risk']) => <Plate tone={r === 'low' ? 'ok' : r === 'medium' ? 'warn' : 'bad'} label={`${r[0].toUpperCase()}${r.slice(1)} risk`} />;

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
  const [notSaved, setNotSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [jobDate, setJobDate] = useState('');
  const travelerRef = useRef<HTMLElement>(null);
  const filed = rows?.find((r) => r.order_id === newest);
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
    setError(''); setReply(''); setNewest(''); setNotSaved(false); setExportError('');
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

  async function download3mf() {
    if (!file || !filed || exporting) return;
    setExporting(true); setExportError('');
    try {
      const form = new FormData();
      form.set('file', file); form.set('orderId', filed.order_id);
      const res = await fetch('/api/export', { method: 'POST', body: form });
      if (!res.ok) {
        let m = `The server answered ${res.status}.`;
        try { m = (await res.json()).message ?? m; } catch { /* keep default */ }
        throw new Error(m);
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `${filed.order_id}.3mf`;
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a'); a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setLive('3MF downloaded.');
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'The download failed.');
    } finally { setExporting(false); }
  }

  async function run() {
    if (!file || running) return;
    setRunning(true); setError(''); setReply(''); setNewest(''); setNotSaved(false); setExportError('');
    setJobDate(new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
    if (window.matchMedia('(max-width: 767px)').matches) travelerRef.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
            setSteps(['done', 'done', 'done', saved ? 'done' : 'pending']); setNotSaved(!saved);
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
    <div className="min-h-screen pb-28 md:pb-12">
      <header className="bg-sign text-white">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between px-4 md:h-16 md:px-6">
          <div className="flex items-center gap-2.5 text-[20px] font-extrabold tracking-tight"><span className="text-white"><IconCube /></span>Print Master</div>
          <p className="hidden text-[13px] font-medium text-sign-2 sm:block">Job traveler, build volume 256 mm</p>
        </div>
      </header>
      <h1 className="sr-only">Print Master</h1>

      <div className="mx-auto w-full max-w-[1200px] px-4 pt-6 md:px-6">
        {broke && (
          <section role="alert" className="pm-rise overflow-hidden rounded-[4px] border border-rule bg-sheet">
            <div className="flex items-center gap-3 bg-sign px-5 py-4 text-white">
              <span className="text-white"><IconOctagon /></span>
              <h2 className="text-[20px] font-bold">Print Master is out of service</h2>
            </div>
            <div className="p-6">
              <p className="text-[28px] font-bold leading-[34px]">We ran out of money</p>
              <p className="mt-2 max-w-xl text-[15px] text-ink-2">Out of budget until more is added. Your earlier saved settings stay in the table below.</p>
            </div>
          </section>
        )}

        <div className={`grid gap-6 md:grid-cols-12 ${broke ? 'hidden' : ''}`}>
          <section className="sheet min-w-0 p-5 md:col-span-5" aria-labelledby="job-h">
            <h2 id="job-h" className="text-[17px] font-bold leading-6">Job intake</h2>
            {file ? (
              <div className="mt-4 flex h-[200px] flex-col items-center justify-center gap-3 rounded-[4px] border-y border-rule px-4 text-center transition-all duration-200">
                <span className="text-route"><IconCube /></span>
                <div className="max-w-full">
                  <p className="truncate font-mono text-[13px] font-semibold">{file.name}</p>
                  <p className="font-mono text-[12px] text-ink-2">{fmtSize(file.size)}</p>
                </div>
                <button type="button" onClick={() => { setFile(null); setReply(''); setError(''); setSteps(['pending', 'pending', 'pending', 'pending']); }} disabled={running}
                  className="inline-flex h-9 items-center gap-1 rounded-[4px] px-3 text-[13px] font-semibold text-route hover:bg-route/10 active:bg-route/15 disabled:opacity-40 disabled:hover:bg-transparent">
                  <IconX />Remove
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]); }}
                className={`mt-4 flex h-[200px] flex-col items-center justify-center gap-3 rounded-[4px] border-2 border-dashed px-4 text-center transition-colors duration-150 ${dragging ? 'border-route bg-route-container' : 'border-rule-strong bg-well'}`}
              >
                <span className="text-route"><IconUpload /></span>
                <p className="text-[15px]">Drop an STL, OBJ or 3MF here (up to 4&nbsp;MB)</p>
                <button type="button" onClick={() => input.current?.click()} className="inline-flex h-10 items-center rounded-[4px] bg-route-container px-4 text-[15px] font-semibold text-sign hover:brightness-95 active:brightness-90">
                  Choose a file
                </button>
              </div>
            )}
            <input ref={input} type="file" accept={ACCEPT} className="sr-only" aria-label="Choose a model file" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />

            <label htmlFor="msg" className="mt-5 block text-[13px] font-semibold">Material and color</label>
            <input id="msg" value={message} onChange={(e) => setMessage(e.target.value)} disabled={running} maxLength={300}
              placeholder="e.g. black PETG"
              className="mt-1.5 h-10 w-full rounded-[4px] border border-rule-strong bg-well px-3 text-[15px] text-ink placeholder:text-ink-2 focus:border-2 focus:border-route disabled:opacity-40" />
            <p className="mt-1.5 text-[12px] text-ink-2">Leave it empty for white PLA.</p>

            <div className="fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-sheet p-4 md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
              <button type="button" onClick={run} disabled={!file || running}
                className="btn-primary h-12 w-full rounded-[4px] text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 md:h-10">
                {running ? 'Working...' : 'Prepare settings'}
              </button>
            </div>
          </section>

          <section ref={travelerRef} className="sheet min-w-0 scroll-mt-4 p-5 md:col-span-7" aria-labelledby="run-h">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="run-h" className="text-[24px] font-extrabold leading-8 tracking-tight">Traveler</h2>
                <p className="mt-0.5 break-words text-[13px] text-ink-2">
                  {file ? <>No. <span className="font-mono font-semibold text-ink">{filed ? filed.order_id : 'pending'}</span><span className="mx-2 text-rule-strong" aria-hidden="true">/</span><span className="font-mono [overflow-wrap:anywhere]">{file.name}</span>{jobDate && <><span className="mx-2 text-rule-strong" aria-hidden="true">/</span>{jobDate}</>}</> : 'No file on this traveler'}
                </p>
              </div>
              {filed && <div className="pm-rise shrink-0 pt-1">{verdictPlate(filed.reader_verdict)}</div>}
            </div>
            <ol className="mt-4 divide-y divide-rule border-y border-rule">
              {OPS.map((op, i) => {
                const st = steps[i];
                return (
                  <li key={op.no} className={`grid grid-cols-[2.25rem_1fr_auto] items-center gap-x-3 px-1 py-3 transition-colors duration-150 sm:grid-cols-[2.5rem_1fr_9rem_7.5rem] ${st === 'active' ? 'bg-route-container' : ''}`}>
                    <span className="font-mono text-[13px] font-semibold text-ink-2">{op.no}</span>
                    <div className="min-w-0">
                      <p className={`text-[15px] ${st === 'pending' ? 'font-medium text-ink-2' : 'font-bold'}`}>{op.name}</p>
                      <p className="text-[12px] text-ink-2 sm:hidden">{op.who}</p>
                    </div>
                    <p className="hidden text-[13px] text-ink-2 sm:block">{op.who}</p>
                    <div className="flex min-h-8 items-center justify-end gap-2">
                      {st === 'pending' && !(i === 3 && notSaved) && <span className="h-6 w-16 rounded-[4px] border border-dashed border-rule-strong" aria-label="not started" />}
                      {st === 'active' && <span className="pm-working stamp !rotate-0 text-sign">Running</span>}
                      {st === 'done' && (
                        <>
                          <span className="font-mono text-[12px] text-ink-2">{times[i] !== null ? `${times[i]} s` : ''}</span>
                          <span className="stamp stamp-land text-route">OK</span>
                        </>
                      )}
                      {st === 'failed' && <span className="stamp stamp-land text-[var(--bad)]">Stopped</span>}
                      {st === 'pending' && i === 3 && notSaved && <span className="stamp stamp-land text-[var(--warn)]">Not saved</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="sr-only" role="status" aria-live="polite">{live}</p>
            {notSaved && <p className="pm-rise mt-3 text-[13px] font-semibold text-[var(--warn)]">The settings were prepared but not filed. Run the job again to save the row.</p>}

            {!running && !reply && !error && steps.every((s) => s === 'pending') && (
              <p className="mt-4 text-[13px] text-ink-2">Code measures the file, two agents judge it and choose settings, then one row is saved. Each operation is stamped as it finishes.</p>
            )}
            {error && (
              <div role="alert" className="pm-rise mt-4 flex items-start gap-3 rounded-[4px] bg-[var(--bad-bg)] p-4 text-[var(--bad)]">
                <span className="mt-0.5"><IconOctagon /></span>
                <div className="flex-1 text-[15px]">
                  <p className="font-semibold">{error}</p>
                  {file && !running && <button type="button" onClick={run} className="mt-2 inline-flex h-9 items-center rounded-[4px] px-3 text-[13px] font-semibold underline underline-offset-2 hover:bg-black/5">Try again</button>}
                </div>
              </div>
            )}
            {reply && (
              <div className="pm-rise mt-4 border-t-2 border-sign pt-3">
                <p className="text-[13px] font-bold">Inspector&apos;s note</p>
                <p className="mt-1.5 whitespace-pre-line text-[15px] leading-[22px]">{reply}</p>
              </div>
            )}
            {filed && file && !running && (
              <div className="pm-rise mt-4 flex flex-col gap-2 border-t border-rule pt-4 sm:flex-row sm:items-center sm:gap-4">
                <button type="button" onClick={download3mf} disabled={exporting}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[4px] bg-route-container px-4 text-[15px] font-semibold text-sign hover:brightness-95 active:brightness-90 disabled:opacity-40">
                  <IconDownload />{exporting ? 'Preparing...' : 'Download 3MF'}
                </button>
                <p className="text-[13px] text-ink-2">The model plus these settings, for the slicer of your choice.</p>
              </div>
            )}
            {exportError && <p role="alert" className="mt-2 text-[13px] font-semibold text-[var(--bad)]">{exportError}</p>}
          </section>
        </div>

        <section className="sheet mt-6 overflow-hidden" aria-labelledby="rows-h">
          <h2 id="rows-h" className="px-5 pt-5 text-[17px] font-bold leading-6">Filed travelers</h2>
          {rowsError && <p role="alert" className="mx-5 mt-4 rounded-[4px] bg-[var(--bad-bg)] p-3 text-[13px] font-semibold text-[var(--bad)]">{rowsError}</p>}
          {rows === null && !rowsError && <div className="mx-5 mt-4 h-24 animate-pulse rounded-[4px] bg-well" aria-label="Loading saved settings" />}
          {rows && rows.length === 0 && (
            <div className="mx-5 mt-4 flex flex-col items-center gap-2 border-t border-rule px-4 py-10 text-center text-ink-2">
              <IconList />
              <p className="max-w-md text-[15px]">No filed travelers yet. Drop a model to run the first job; each run saves one row with size, layer height, infill, walls, supports, risk and verdict.</p>
            </div>
          )}
          {rows && rows.length > 0 && (
            <>
              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="w-full text-left text-[15px]">
                  <thead>
                    <tr className="bg-sign text-[13px] font-semibold text-white">
                      {['Order', 'File', 'Material', 'Size (mm)', 'Layer, infill', 'Walls', 'Supports', 'Risk', 'Verdict'].map((h) => <th key={h} scope="col" className="h-10 whitespace-nowrap px-2.5">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.order_id} className={`border-b border-rule last:border-0 ${r.order_id === newest ? 'pm-flash' : ''}`}>
                        <td className="h-11 whitespace-nowrap px-2.5 font-mono text-[13px] font-semibold">{r.order_id}</td>
                        <td className="max-w-[180px] truncate px-3 font-mono text-[13px]" title={r.file}>{r.file}</td>
                        <td className="whitespace-nowrap px-2.5">{r.material}, {r.color}</td>
                        <td className="whitespace-nowrap px-2.5">{r.size_mm}</td>
                        <td className="px-2.5"><div className="max-w-[170px] text-[14px] leading-5" title={`${r.layer_height}, ${r.infill}`}>{r.layer_height}, {r.infill}</div></td>
                        <td className="px-2.5"><div className="max-w-[170px] text-[14px] leading-5" title={r.walls}>{r.walls}</div></td>
                        <td className="px-2.5">{r.supports ? 'Yes' : 'No'}</td>
                        <td className="px-2.5">{riskPlate(r.risk)}</td>
                        <td className="pl-2.5 pr-4">{verdictPlate(r.reader_verdict)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-rule px-5 pb-2 pt-2 md:hidden">
                {rows.map((r) => (
                  <li key={r.order_id} className={`py-3 ${r.order_id === newest ? 'pm-flash' : ''}`}>
                    <div className="flex items-center justify-between gap-2"><span className="truncate font-mono text-[13px] font-semibold">{r.file}</span>{verdictPlate(r.reader_verdict)}</div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
                      <div><dt className="text-ink-2">Material</dt><dd>{r.material}, {r.color}</dd></div>
                      <div><dt className="text-ink-2">Size (mm)</dt><dd>{r.size_mm}</dd></div>
                      <div><dt className="text-ink-2">Layer, infill</dt><dd>{r.layer_height}, {r.infill}</dd></div>
                      <div><dt className="text-ink-2">Walls</dt><dd>{r.walls}</dd></div>
                      <div><dt className="text-ink-2">Supports</dt><dd>{r.supports ? 'Yes' : 'No'}</dd></div>
                      <div><dt className="text-ink-2">Risk</dt><dd>{riskPlate(r.risk)}</dd></div>
                    </dl>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
