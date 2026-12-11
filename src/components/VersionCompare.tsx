import { useState } from 'react';
import { X } from 'lucide-react';
import {
  bakeLossPct, doughHydrationPct, doughTotalG, portionWeightG, UNIFORM_PLATE_OPTIONS, type Recipe,
} from '@/lib/types';
import { bakerPercent, ingredientCost, type Ingredient } from '@/lib/types';

interface DiffRow {
  label: string;
  a: string | number | null;
  b: string | number | null;
  unit?: string;
}

function fmt(v: string | number | null, unit = ''): string {
  if (v == null || v === '') return '—';
  return `${v}${unit}`;
}

function diffClass(a: string | number | null, b: string | number | null): string {
  const na = a === '' || a == null ? null : Number(a);
  const nb = b === '' || b == null ? null : Number(b);
  if (na == null && nb == null) return '';
  if (na == null) return 'bg-green-50 text-green-700';
  if (nb == null) return 'bg-red-50 text-red-600';
  if (na === nb) return 'text-stone-500';
  return nb > na ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600';
}

function textDiffClass(a: string | number | null, b: string | number | null): string {
  if (a === b) return 'text-stone-500';
  return 'bg-orange-100 font-bold text-orange-800';
}

function num(v: number | null | undefined): string | number | null {
  return v == null ? null : Math.round(v * 10) / 10;
}

function buildRows(A: Recipe, B: Recipe): DiffRow[] {
  const rows: DiffRow[] = [];
  rows.push({ label: '室溫 (°C)', a: num(A.roomTempC), b: num(B.roomTempC) });  rows.push({ label: '環境濕度 (%)', a: num(A.humidityPct), b: num(B.humidityPct) });
  rows.push({ label: '麵團終溫 (°C)', a: num(A.doughFinalTempC), b: num(B.doughFinalTempC) });
  for (let i = 0; i < 3; i++) {
    const fa = A.fermentation[i];
    const fb = B.fermentation[i];
    const stage = fa?.stage ?? fb?.stage ?? `階段 ${i + 1}`;
    rows.push({ label: `${stage}・時間 (分)`, a: num(fa?.minutes ?? null), b: num(fb?.minutes ?? null) });
    rows.push({ label: `${stage}・溫度 (°C)`, a: num(fa?.tempC ?? null), b: num(fb?.tempC ?? null) });
  }  rows.push({ label: '配方麵糰總重 (g)', a: num(doughTotalG(A)), b: num(doughTotalG(B)) });
  rows.push({ label: '麵團總含水量 (%)', a: num(doughHydrationPct(A)), b: num(doughHydrationPct(B)) });
  rows.push({ label: '分割顆數', a: num(A.portionCount), b: num(B.portionCount) });
  rows.push({ label: '單顆分割重量 (g)', a: num(portionWeightG(A)), b: num(portionWeightG(B)) });
  rows.push({ label: '單顆烤焙後重量 (g)', a: num(A.bakedPerPieceG), b: num(B.bakedPerPieceG) });
  rows.push({ label: '烤焙損耗率 (%)', a: num(bakeLossPct(A)), b: num(bakeLossPct(B)) });
  rows.push({ label: '烤箱層架位置', a: A.baking.rackPosition, b: B.baking.rackPosition });
  rows.push({ label: '入爐方式 / 承載工具', a: A.baking.loadingMethod, b: B.baking.loadingMethod });
  const plateLabel = (v: Recipe['baking']['uniformPlate']) =>
    UNIFORM_PLATE_OPTIONS.find((o) => o.value === v)?.label ?? '—';
  rows.push({ label: '上均勻板狀態', a: plateLabel(A.baking.uniformPlate), b: plateLabel(B.baking.uniformPlate) });
  const stageCount = Math.max(A.baking.stages.length, B.baking.stages.length);
  for (let i = 0; i < stageCount; i++) {
    const sa = A.baking.stages[i];
    const sb = B.baking.stages[i];
    const stageNum = i + 1;
    rows.push({ label: `烤溫 ${stageNum}・上火 (°C)`, a: num(sa?.topTempC ?? null), b: num(sb?.topTempC ?? null) });
    rows.push({ label: `烤溫 ${stageNum}・下火 (°C)`, a: num(sa?.bottomTempC ?? null), b: num(sb?.bottomTempC ?? null) });
    rows.push({ label: `烤溫 ${stageNum}・時間 (分)`, a: num(sa?.minutes ?? null), b: num(sb?.minutes ?? null) });
    rows.push({ label: `烤溫 ${stageNum}・階段備註`, a: sa?.note ?? '', b: sb?.note ?? '' });
  }
  return rows;
}

function ingredientRows(A: Recipe, B: Recipe) {
  const names: string[] = [];
  const push = (ing: Ingredient) => {
    if (ing.name && !names.includes(ing.name)) names.push(ing.name);
  };
  A.ingredients.forEach(push);
  B.ingredients.forEach(push);
  return names.map((name) => {
    const ia = A.ingredients.find((i) => i.name === name);
    const ib = B.ingredients.find((i) => i.name === name);
    const wa = ia?.weightG ?? null;
    const wb = ib?.weightG ?? null;
    const pa = ia ? bakerPercent(A, ia) : null;
    const pb = ib ? bakerPercent(B, ib) : null;
    const ca = ia ? ingredientCost(ia) : null;
    const cb = ib ? ingredientCost(ib) : null;
    return { name, wa, wb, pa, pb, ca, cb };
  });
}

export default function VersionCompare({
  versions,
  onClose,
}: {
  versions: Recipe[];
  onClose: () => void;
}) {
  const [aId, setAId] = useState(versions[0]?.id ?? '');
  const [bId, setBId] = useState(versions[versions.length - 1]?.id ?? '');

  const A = versions.find((v) => v.id === aId) ?? versions[0];
  const B = versions.find((v) => v.id === bId) ?? versions[versions.length - 1];

  if (!A || !B) return null;
  const rows = buildRows(A, B);
  const ings = ingredientRows(A, B);

  const select = (value: string, set: (v: string) => void) => (
    <select value={value} onChange={(e) => set(e.target.value)} className="field-input !py-2 text-sm">
      {versions.map((v) => (
        <option key={v.id} value={v.id}>
          {v.versionLabel}
        </option>
      ))}
    </select>
  );

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-stone-950/40 backdrop-blur-sm">
      <div className="mx-auto min-h-full max-w-3xl px-3 py-6">
        <div className="card overflow-hidden">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-100 bg-white px-4 py-3">
            <h2 className="font-serif-tc text-base font-bold">版本差異對照</h2>
            <button onClick={onClose} className="btn-ghost !p-2">
              <X size={18} />
            </button>
          </div>

          <div className="space-y-6 px-4 py-4">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="field-label">版本 A（舊）</label>
                {select(aId, setAId)}
              </div>
              <div>
                <label className="field-label">版本 B（新）</label>
                {select(bId, setBId)}
              </div>
            </div>

            <section>
              <h3 className="mb-2 text-sm font-bold text-stone-700">食材（重量 g ／ 烘焙百分比 %）</h3>
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full min-w-[420px] text-xs">
                  <thead>
                    <tr className="bg-stone-50 text-left text-stone-400">
                      <th className="px-3 py-2 font-medium">食材</th>
                      <th className="px-3 py-2 font-medium">A 版</th>
                      <th className="px-3 py-2 font-medium">B 版</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ings.map((r) => (
                      <tr key={r.name} className="border-t border-stone-100">
                        <td className="px-3 py-2 font-medium text-stone-700">{r.name}</td>
                        <td className={`px-3 py-2 ${diffClass(r.wa, r.wb)}`}>
                          {fmt(num(r.wa), 'g')} · {fmt(num(r.pa), '%')}
                        </td>
                        <td className={`px-3 py-2 ${diffClass(r.wa, r.wb)}`}>
                          {fmt(num(r.wb), 'g')} · {fmt(num(r.pb), '%')}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-stone-200 bg-stone-50/70">
                      <td className="px-3 py-2 font-bold text-stone-700">成本 (元)</td>
                      <td className="px-3 py-2">{fmt(num(ings.reduce((s, i) => s + (i.ca ?? 0), 0)))}</td>
                      <td className="px-3 py-2">{fmt(num(ings.reduce((s, i) => s + (i.cb ?? 0), 0)))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-1.5 text-[11px] text-stone-400">
                <span className="rounded bg-green-50 px-1 text-green-700">綠色</span> = B 版增加、
                <span className="rounded bg-red-50 px-1 text-red-600">紅色</span> = B 版減少、
                <span className="rounded bg-orange-100 px-1 font-bold text-orange-800">橘色</span> = 文字設定不同
              </p>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-bold text-stone-700">環境、發酵與烘烤</h3>
              <div className="overflow-hidden rounded-xl border border-stone-200">
                <table className="w-full text-xs">
                  <tbody>
                    {rows.map((r) => {
                      const isText = typeof r.a === 'string' || typeof r.b === 'string';
                      const cellA = isText ? textDiffClass(r.a ?? '', r.b ?? '') : diffClass(r.a, r.b);
                      const cellB = isText ? textDiffClass(r.a ?? '', r.b ?? '') : diffClass(r.a, r.b);
                      return (
                        <tr key={r.label} className="border-t border-stone-100 first:border-t-0">
                          <td className="bg-stone-50/60 px-3 py-2 text-stone-500">{r.label}</td>
                          <td className={`px-3 py-2 ${cellA}`}>{fmt(r.a)}</td>
                          <td className={`px-3 py-2 ${cellB}`}>{fmt(r.b)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-bold text-stone-700">口感與成品心得</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-stone-200 p-3 text-xs leading-relaxed text-stone-600">
                  <p className="mb-1 font-bold text-stone-400">{A.versionLabel}</p>
                  {A.notes || '—'}
                </div>
                <div className="rounded-xl border border-stone-200 p-3 text-xs leading-relaxed text-stone-600">
                  <p className="mb-1 font-bold text-stone-400">{B.versionLabel}</p>
                  {B.notes || '—'}
                </div>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-bold text-stone-700">成品照片對照</h3>
              <div className="grid grid-cols-2 gap-3">
                {[A, B].map((v, idx) => (
                  <div key={v.id}>
                    <p className="mb-1.5 text-[11px] font-bold text-stone-400">{v.versionLabel}</p>
                    {v.photos.length === 0 ? (
                      <div className="flex h-28 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-400">
                        無照片
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        {v.photos.map((p) => (
                          <img
                            key={p.id}
                            src={p.url}
                            alt={p.caption}
                            className="aspect-square w-full rounded-lg object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
