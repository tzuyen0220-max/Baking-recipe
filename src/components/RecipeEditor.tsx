import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Check, ChevronUp, ChevronDown, Copy, Download, Loader2, Plus, RotateCcw, Trash2, X,
} from 'lucide-react';
import {
  bakerPercent, bakeLossPct, defaultHydrationPct, doughHydrationPct, doughTotalG, flourBaseTotalG,
  ingredientCost, LOADING_METHODS, pantryPricePerKg, portionWeightG, RACK_POSITIONS, scaleFactor,
  scaledIngredientWeight, totalCost, totalWaterG, uid, UNIFORM_PLATE_OPTIONS,
  type Ingredient, type PantryItem, type Recipe, type ScaleState,
} from '@/lib/types';
import { savePantryItem } from '@/lib/store';
import PhotoUploader from './PhotoUploader';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface Props {
  recipe: Recipe;
  cloud: boolean;
  saveState: SaveState;
  pantry: PantryItem[];
  user: SessionUserT | null;
  guestMode: boolean;
  onChange: (r: Recipe) => void;
  onBack: () => void;
  onNewVersion: (r: Recipe, factor?: number) => void;
  onPickPhoto: (file: File) => void;
  uploadingPhoto: boolean;
  onDeleteVersion: () => void;
  onExport: () => void;
  onPantryChange: (items: PantryItem[]) => void;
}
type SessionUserT = { id: string } | null;

type ScaleMode = ScaleState['mode'];

function NumInput({
  value, onChange, placeholder, step,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
  step?: string;
}) {
  return (
    <input
      type="number"
      step={step ?? 'any'}
      className="field-input"
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    />
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card px-4 py-4">
      <h3 className="mb-3 font-serif-tc text-sm font-bold text-amber-900">{title}</h3>
      {children}
    </section>
  );
}

export default function RecipeEditor({
  recipe, cloud, saveState, pantry, user, guestMode, onChange, onBack, onNewVersion, onPickPhoto, uploadingPhoto, onDeleteVersion, onExport, onPantryChange,
}: Props) {
  const [scale, setScale] = useState<ScaleState>({ mode: 'factor', factor: 1, targetCount: 0, targetDoughG: 0 });
  const [showScale, setShowScale] = useState(false);

  const patch = (p: Partial<Recipe>) => onChange({ ...recipe, ...p });

  const factor = useMemo(() => scaleFactor(recipe, scale), [recipe, scale]);
  const isScaled = Math.abs(factor - 1) > 0.0001;

  const flour = flourBaseTotalG(recipe);
  const dough = doughTotalG(recipe);
  const cost = totalCost(recipe);
  const hydration = doughHydrationPct(recipe, factor);
  const water = totalWaterG(recipe, factor);
  const perPiece = portionWeightG(recipe, factor);
  const loss = bakeLossPct(recipe, factor);
  const perPieceCost = recipe.portionCount && recipe.portionCount > 0 ? cost / recipe.portionCount : null;

  const updateIngredient = (id: string, p: Partial<Ingredient>) =>
    patch({ ingredients: recipe.ingredients.map((i) => (i.id === id ? { ...i, ...p } : i)) });

  const addIngredient = () =>
    patch({
      ingredients: [
        ...recipe.ingredients,
        { id: uid(), name: '', weightG: null, pricePerKg: null, isFlourBase: false, hydrationPct: null },
      ],
    });

  const moveIngredient = (idx: number, dir: -1 | 1) => {
    const next = [...recipe.ingredients];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    patch({ ingredients: next });
  };

  const applyPantryItem = (id: string, pantryId: string) => {
    const p = pantry.find((x) => x.id === pantryId);
    if (!p) return;
    updateIngredient(id, {
      name: p.name,
      pricePerKg: pantryPricePerKg(p),
      hydrationPct: p.hydrationPct,
      isFlourBase: p.isFlourBase,
    });
  };

  const saveToPantry = async (ing: Ingredient) => {
    if (!ing.name.trim()) return;
    const item: PantryItem = {
      id: uid(),
      name: ing.name.trim(),
      purchaseWeightG: null,
      purchasePrice: null,
      hydrationPct: ing.hydrationPct,
      isFlourBase: ing.isFlourBase,
    };
    onPantryChange([...pantry, item]);
    try {
      const saved = await savePantryItem(user, guestMode, item);
      onPantryChange([...pantry.filter((p) => p.id !== item.id), saved]);
    } catch {
      /* keep local copy */
    }
  };

  const saveBadge = (
    <div className="flex items-center gap-1.5 text-xs">
      {saveState === 'saving' && (
        <span className="flex items-center gap-1 text-stone-400">
          <Loader2 size={13} className="animate-spin" /> 儲存中…
        </span>
      )}
      {saveState === 'saved' && (
        <span className="flex items-center gap-1 font-medium text-green-600">
          <Check size={14} /> 已儲存
        </span>
      )}
      {saveState === 'error' && (
        <span className="font-medium text-red-500">儲存失敗，請重試</span>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <button className="btn-ghost !px-2.5" onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        {saveBadge}
        <div className="flex items-center gap-1">
          <button className="btn-ghost !px-2.5" title="匯出 JSON 備份" onClick={onExport}>
            <Download size={16} />
          </button>
          <button
            className="btn-ghost !px-2.5 !text-red-400 hover:!text-red-600"
            title="刪除此版本"
            onClick={onDeleteVersion}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <Section title="基本資料">
        <div className="space-y-3">
          <div>
            <label className="field-label">食譜名稱</label>
            <input className="field-input" value={recipe.name} placeholder="例如：皇冠土司"
              onChange={(e) => patch({ name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">版本號</label>
              <input className="field-input" value={recipe.versionLabel}
                onChange={(e) => patch({ versionLabel: e.target.value })} />
            </div>
            <div>
              <label className="field-label">原食譜參考來源（文字或網址）</label>
              <input className="field-input" value={recipe.source} placeholder="書名頁數或網址"
                onChange={(e) => patch({ source: e.target.value })} />
            </div>
          </div>
        </div>
      </Section>

      <Section title="環境與發酵紀錄">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="field-label">室溫 (°C)</label>
            <NumInput value={recipe.roomTempC} onChange={(v) => patch({ roomTempC: v })} />
          </div>
          <div>
            <label className="field-label">環境濕度 (%)</label>
            <NumInput value={recipe.humidityPct} onChange={(v) => patch({ humidityPct: v })} />
          </div>
          <div>
            <label className="field-label">麵團終溫 (°C)</label>
            <NumInput value={recipe.doughFinalTempC} onChange={(v) => patch({ doughFinalTempC: v })} step="0.5" />
          </div>
        </div>
        <div className="mt-3 space-y-2">
          {recipe.fermentation.map((f, idx) => (
            <div key={f.id} className="grid grid-cols-[1fr_5rem_5rem] items-center gap-2">
              <input className="field-input !py-2 text-sm" value={f.stage}
                onChange={(e) =>
                  patch({
                    fermentation: recipe.fermentation.map((x) =>
                      x.id === f.id ? { ...x, stage: e.target.value } : x
                    ),
                  })
                } />
              <div className="relative">
                <input type="number" className="field-input !py-2 pr-7 text-sm" placeholder="分鐘"
                  value={f.minutes ?? ''}
                  onChange={(e) =>
                    patch({
                      fermentation: recipe.fermentation.map((x) =>
                        x.id === f.id ? { ...x, minutes: e.target.value === '' ? null : Number(e.target.value) } : x
                      ),
                    })
                  } />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-stone-400">分</span>
              </div>
              <div className="relative">
                <input type="number" className="field-input !py-2 pr-7 text-sm" placeholder="溫度"
                  value={f.tempC ?? ''}
                  onChange={(e) =>
                    patch({
                      fermentation: recipe.fermentation.map((x) =>
                        x.id === f.id ? { ...x, tempC: e.target.value === '' ? null : Number(e.target.value) } : x
                      ),
                    })
                  } />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-stone-400">°C</span>
              </div>
              {idx === recipe.fermentation.length - 1 && recipe.fermentation.length < 6 && (
                <button
                  className="btn-ghost !p-1.5 col-span-3 text-xs"
                  onClick={() =>
                    patch({
                      fermentation: [...recipe.fermentation, { id: uid(), stage: '', minutes: null, tempC: null }],
                    })
                  }
                >
                  <Plus size={13} /> 新增階段
                </button>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="重量與分割規格">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">配方麵糰總重 (g)</label>
            <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-amber-50/60 px-3 py-2.5">
              <span className="text-sm font-bold text-amber-900">{Math.round(dough * factor * 10) / 10}</span>
              <span className="text-[10px] text-stone-400">自動帶入</span>
            </div>
          </div>
          <div>
            <label className="field-label">分割顆數 (顆)</label>
            <NumInput value={recipe.portionCount} onChange={(v) => patch({ portionCount: v })} placeholder="例如：8" />
          </div>
          <div>
            <label className="field-label">單顆分割重量 (g)</label>
            <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-amber-50/60 px-3 py-2.5">
              <span className="text-sm font-bold text-amber-900">
                {perPiece != null ? perPiece.toFixed(1) : '—'}
              </span>
              <span className="text-[10px] text-stone-400">自動計算</span>
            </div>
          </div>
          <div>
            <label className="field-label">單顆烤焙後重量 (g)</label>
            <NumInput value={recipe.bakedPerPieceG} onChange={(v) => patch({ bakedPerPieceG: v })} placeholder="單顆出爐後重量" />
          </div>
        </div>
        <p className="mt-3 rounded-xl bg-stone-100 px-3 py-2 text-xs text-stone-500">
          烤焙損耗率：
          {loss != null ? (
            <span className="font-bold text-amber-800">{loss.toFixed(1)}%</span>
          ) : (
            <span className="font-bold text-stone-400">-</span>
          )}
          <span className="text-stone-400">
            {loss != null && `（單顆分割 ${perPiece?.toFixed(1)} g → 烤後 ${recipe.bakedPerPieceG} g）`}
          </span>
        </p>
      </Section>

      <Section title="食材計算表">
        <p className="mb-2 text-[11px] leading-relaxed text-stone-400">
          勾選「基準粉」的食材總重視為 100%，自動換算其他食材的烘焙百分比。
        </p>
        <div className="overflow-x-auto">
          <datalist id="pantry-options">
            {pantry.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
          <table className="w-full min-w-[560px] text-xs">
            <thead>
              <tr className="text-left text-stone-400">
                <th className="w-8 pb-2"></th>
                <th className="pb-2 font-medium">食材名稱</th>
                <th className="w-20 pb-2 font-medium">重量(g)</th>
                <th className="w-16 pb-2 font-medium">焙%</th>
                <th className="w-16 pb-2 font-medium">含水%</th>
                <th className="w-20 pb-2 font-medium">元/kg</th>
                <th className="w-20 pb-2 font-medium">成本(元)</th>
                <th className="w-14 pb-2"></th>
              </tr>
            </thead>
            <tbody>
              {recipe.ingredients.map((ing, idx) => {
                const bp = bakerPercent(recipe, ing);
                const c = ingredientCost(ing);
                return (
                  <tr key={ing.id} className="border-t border-stone-100">
                    <td className="py-1.5">
                      <input type="checkbox" className="h-4 w-4 accent-amber-700" checked={ing.isFlourBase}
                        onChange={(e) => updateIngredient(ing.id, { isFlourBase: e.target.checked })}
                        title="基準粉類（=100%）" />
                    </td>
                    <td className="py-1.5 pr-2">
                      <div className="flex items-center gap-1">
                        <input
                          className="field-input !py-1.5 min-w-0 flex-1"
                          placeholder="食材"
                          value={ing.name}
                          list="pantry-options"
                          onChange={(e) =>
                            updateIngredient(ing.id, {
                              name: e.target.value,
                              hydrationPct: ing.hydrationPct ?? defaultHydrationPct(e.target.value),
                            })
                          } />
                        {!pantry.some((p) => p.name === ing.name.trim()) && ing.name.trim() !== '' && (
                          <button
                            className="btn-ghost shrink-0 !px-1.5 !py-1 text-[10px] text-amber-700"
                            title="存入食材庫"
                            onClick={() => void saveToPantry(ing)}>
                            存入食材庫
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-1.5 pr-2">
                      <input type="number" className="field-input !py-1.5" value={ing.weightG ?? ''}
                        onChange={(e) => updateIngredient(ing.id, { weightG: e.target.value === '' ? null : Number(e.target.value) })} />
                    </td>
                    <td className="py-1.5 pr-2 text-stone-500">{bp != null ? bp.toFixed(1) : '—'}</td>
                    <td className="py-1.5 pr-2">
                      <input type="number" className="field-input !py-1.5" placeholder="%"
                        value={ing.hydrationPct ?? ''}
                        onChange={(e) =>
                          updateIngredient(ing.id, { hydrationPct: e.target.value === '' ? null : Number(e.target.value) })
                        } />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input type="number" className="field-input !py-1.5" value={ing.pricePerKg ?? ''}
                        onChange={(e) => updateIngredient(ing.id, { pricePerKg: e.target.value === '' ? null : Number(e.target.value) })} />
                    </td>
                    <td className="py-1.5 pr-2 text-stone-500">{c != null ? c.toFixed(1) : '—'}</td>
                    <td className="py-1.5">
                      <div className="flex items-center gap-0.5">
                        <button className="btn-ghost !p-1" onClick={() => moveIngredient(idx, -1)} disabled={idx === 0}>
                          <ChevronUp size={13} />
                        </button>
                        <button className="btn-ghost !p-1" onClick={() => moveIngredient(idx, 1)} disabled={idx === recipe.ingredients.length - 1}>
                          <ChevronDown size={13} />
                        </button>
                        <button className="btn-ghost !p-1 !text-red-300 hover:!text-red-600"
                          onClick={() => patch({ ingredients: recipe.ingredients.filter((x) => x.id !== ing.id) })}>
                          <X size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button className="btn-ghost mt-2 !py-2 text-xs" onClick={addIngredient}>
          <Plus size={14} /> 新增食材
        </button>
        <p className="mt-1 text-[11px] text-stone-400">
          輸入名稱時可從下拉選單選擇食材庫既有原料，自動帶入單價、含水率與基準粉勾選。
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-amber-50 p-3 text-xs sm:grid-cols-4">
          <div>
            <p className="text-stone-400">麵團總重量</p>
            <p className="font-bold text-amber-900">
              {Math.round(dough * factor * 10) / 10} g
              <span className="ml-1.5 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                含水 {hydration != null ? `${hydration}%` : '—'}
              </span>
            </p>
            <p className="mt-0.5 text-[10px] text-stone-400">總水量約 {Math.round(water * 10) / 10} g</p>
          </div>
          <div>
            <p className="text-stone-400">粉類總重 (100%)</p>
            <p className="font-bold text-amber-900">{Math.round(flour)} g</p>
          </div>
          <div>
            <p className="text-stone-400">總成本</p>
            <p className="font-bold text-amber-900">${cost.toFixed(1)}</p>
          </div>
          <div>
            <p className="text-stone-400">單顆食材成本</p>
            <p className="font-bold text-amber-900">
              {perPieceCost != null ? `$${perPieceCost.toFixed(1)}` : '—'}
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-stone-200">
          <button className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium text-stone-700"
            onClick={() => setShowScale((v) => !v)}>
            <span>倍率換算試算（即時，不影響儲存配方）</span>
            {isScaled ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {factor}x
              </span>
            ) : null}
          </button>
          {showScale && (
            <div className="border-t border-stone-100 px-3 py-3">
              <div className="flex flex-wrap gap-2">
                {(['factor', 'count', 'dough'] as ScaleMode[]).map((m) => (
                  <button key={m}
                    className={`btn !px-3 !py-1.5 text-xs ${scale.mode === m ? 'bg-amber-700 text-white' : 'border border-stone-200 bg-white text-stone-600'}`}
                    onClick={() => setScale({ ...scale, mode: m })}>
                    {m === 'factor' ? '倍率' : m === 'count' ? '目標顆數' : '目標麵團總重'}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {scale.mode === 'factor' && (
                  <>
                    {[0.5, 1.5, 2].map((f) => (
                      <button key={f} className={`btn !px-3 !py-1.5 text-xs ${scale.factor === f ? 'bg-amber-100 text-amber-900' : 'border border-stone-200 bg-white text-stone-600'}`}
                        onClick={() => setScale({ ...scale, factor: f })}>
                        {f}x
                      </button>
                    ))}
                    <input type="number" step="0.1" className="field-input !w-24 !py-1.5" placeholder="自訂倍率"
                      value={scale.factor}
                      onChange={(e) => setScale({ ...scale, factor: Number(e.target.value) || 1 })} />
                  </>
                )}
                {scale.mode === 'count' && (
                  <label className="flex items-center gap-2 text-xs text-stone-500">
                    目標顆數
                    <input type="number" min={1} className="field-input !w-24 !py-1.5" value={scale.targetCount || ''}
                      onChange={(e) => setScale({ ...scale, targetCount: Number(e.target.value) || 0 })} />
                  </label>
                )}
                {scale.mode === 'dough' && (
                  <label className="flex items-center gap-2 text-xs text-stone-500">
                    目標麵團總重 (g)
                    <input type="number" className="field-input !w-28 !py-1.5" value={scale.targetDoughG || ''}
                      onChange={(e) => setScale({ ...scale, targetDoughG: Number(e.target.value) || 0 })} />
                  </label>
                )}
              </div>

              {isScaled && (
                <div className="mt-3">
                  <p className="mb-2 text-xs font-bold text-amber-900">本次製作所需克數（{factor.toFixed(2)}x）</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {recipe.ingredients.filter((i) => i.name).map((i) => (
                      <div key={i.id} className="flex items-baseline justify-between rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs">
                        <span className="text-stone-500">{i.name}</span>
                        <span className="font-bold text-stone-800">{scaledIngredientWeight(recipe, i, factor)} g</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-stone-500">
                    麵團總重 {Math.round(dough * factor * 10) / 10} g
                    {recipe.portionCount ? ` ・ 單顆分割約 ${perPiece?.toFixed(1) ?? '—'} g × ${recipe.portionCount} 顆` : ''}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button className="btn-primary !py-2 text-xs" onClick={() => onNewVersion(recipe, factor)}>
                      將換算結果另存為新版本
                    </button>
                    <button className="btn-secondary !py-2 text-xs"
                      onClick={() => setScale({ mode: 'factor', factor: 1, targetCount: 0, targetDoughG: 0 })}>
                      <RotateCcw size={13} /> 恢復原始配方
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Section>

      <Section title="製作過程">
        <div className="space-y-2">
          {recipe.steps.map((s, idx) => (
            <div key={s.id} className="flex items-start gap-2">
              <span className="mt-2.5 w-5 shrink-0 text-center text-xs font-bold text-amber-700">{idx + 1}</span>
              <textarea className="field-input min-h-[2.5rem] resize-y text-sm" rows={2} value={s.text}
                placeholder="步驟說明（攪拌時間、折疊次數…）"
                onChange={(e) =>
                  patch({ steps: recipe.steps.map((x) => (x.id === s.id ? { ...x, text: e.target.value } : x)) })
                } />
              <div className="flex flex-col">
                <button className="btn-ghost !p-1" disabled={idx === 0}
                  onClick={() => {
                    const next = [...recipe.steps];
                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                    patch({ steps: next });
                  }}>
                  <ChevronUp size={13} />
                </button>
                <button className="btn-ghost !p-1" disabled={idx === recipe.steps.length - 1}
                  onClick={() => {
                    const next = [...recipe.steps];
                    [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                    patch({ steps: next });
                  }}>
                  <ChevronDown size={13} />
                </button>
              </div>
              <button className="btn-ghost !p-1.5 mt-1 !text-red-300 hover:!text-red-600"
                onClick={() => patch({ steps: recipe.steps.filter((x) => x.id !== s.id) })}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <button className="btn-ghost mt-2 !py-2 text-xs"
          onClick={() => patch({ steps: [...recipe.steps, { id: uid(), text: '' }] })}>
          <Plus size={14} /> 新增步驟
        </button>
      </Section>

      <Section title="烘烤設定">
        <div className="space-y-4">
          <div>
            <label className="field-label">烤箱層架位置</label>
            <div className="flex flex-wrap gap-2">
              {RACK_POSITIONS.map((pos) => (
                <button key={pos}
                  className={`btn !px-4 !py-2.5 text-sm ${recipe.baking.rackPosition === pos ? 'bg-amber-700 text-white shadow-sm' : 'border border-stone-200 bg-white text-stone-600'}`}
                  onClick={() =>
                    patch({
                      baking: {
                        ...recipe.baking,
                        rackPosition: recipe.baking.rackPosition === pos ? '' : pos,
                      },
                    })
                  }>
                  {pos}
                </button>
              ))}
            </div>
            <input className="field-input mt-2 !py-2 text-sm" placeholder="自訂位置（例如：最底層加墊烤盤）"
              value={RACK_POSITIONS.includes(recipe.baking.rackPosition) ? '' : recipe.baking.rackPosition}
              onChange={(e) => patch({ baking: { ...recipe.baking, rackPosition: e.target.value } })} />
          </div>

          <div>
            <label className="field-label">入爐方式 / 承載工具</label>
            <div className="flex flex-wrap gap-2">
              {LOADING_METHODS.map((m) => (
                <button key={m}
                  className={`btn !px-4 !py-2.5 text-sm ${recipe.baking.loadingMethod === m ? 'bg-amber-700 text-white shadow-sm' : 'border border-stone-200 bg-white text-stone-600'}`}
                  onClick={() =>
                    patch({
                      baking: {
                        ...recipe.baking,
                        loadingMethod: recipe.baking.loadingMethod === m ? '' : m,
                      },
                    })
                  }>
                  {m}
                </button>
              ))}
            </div>
            <input className="field-input mt-2 !py-2 text-sm" placeholder="自訂方式"
              value={LOADING_METHODS.includes(recipe.baking.loadingMethod) ? '' : recipe.baking.loadingMethod}
              onChange={(e) => patch({ baking: { ...recipe.baking, loadingMethod: e.target.value } })} />
          </div>

          <div>
            <label className="field-label">上均勻板狀態</label>
            <div className="flex flex-wrap gap-2">
              {UNIFORM_PLATE_OPTIONS.map((opt) => (
                <button key={opt.value}
                  className={`btn !px-4 !py-2.5 text-sm ${recipe.baking.uniformPlate === opt.value ? 'bg-amber-700 text-white shadow-sm' : 'border border-stone-200 bg-white text-stone-600'}`}
                  onClick={() => patch({ baking: { ...recipe.baking, uniformPlate: opt.value } })}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="field-label !mb-0">多階段烤溫設定</label>
              <button
                className="btn-ghost !py-1.5 text-xs"
                onClick={() =>
                  patch({
                    baking: {
                      ...recipe.baking,
                      stages: [
                        ...recipe.baking.stages,
                        { id: uid(), topTempC: null, bottomTempC: null, minutes: null, note: '' },
                      ],
                    },
                  })
                }>
                <Plus size={13} /> 新增階段
              </button>
            </div>
            <div className="space-y-2">
              {recipe.baking.stages.map((st, idx) => {
                const updateStage = (p: Partial<typeof st>) =>
                  patch({
                    baking: {
                      ...recipe.baking,
                      stages: recipe.baking.stages.map((x) => (x.id === st.id ? { ...x, ...p } : x)),
                    },
                  });
                const moveStage = (dir: -1 | 1) => {
                  const target = idx + dir;
                  if (target < 0 || target >= recipe.baking.stages.length) return;
                  const next = [...recipe.baking.stages];
                  [next[idx], next[target]] = [next[target], next[idx]];
                  patch({ baking: { ...recipe.baking, stages: next } });
                };
                return (
                  <div key={st.id} className="rounded-xl border border-stone-200 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-700">第 {idx + 1} 階段</span>
                      <div className="flex items-center gap-0.5">
                        <button className="btn-ghost !p-1" disabled={idx === 0} onClick={() => moveStage(-1)}>
                          <ChevronUp size={13} />
                        </button>
                        <button
                          className="btn-ghost !p-1"
                          disabled={idx === recipe.baking.stages.length - 1}
                          onClick={() => moveStage(1)}>
                          <ChevronDown size={13} />
                        </button>
                        {recipe.baking.stages.length > 1 && (
                          <button
                            className="btn-ghost !p-1 !text-red-300 hover:!text-red-600"
                            onClick={() =>
                              patch({
                                baking: {
                                  ...recipe.baking,
                                  stages: recipe.baking.stages.filter((x) => x.id !== st.id),
                                },
                              })
                            }>
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="field-label">上火 (°C)</label>
                        <NumInput value={st.topTempC} onChange={(v) => updateStage({ topTempC: v })} />
                      </div>
                      <div>
                        <label className="field-label">下火 (°C)</label>
                        <NumInput value={st.bottomTempC} onChange={(v) => updateStage({ bottomTempC: v })} />
                      </div>
                      <div>
                        <label className="field-label">時間 (分)</label>
                        <NumInput value={st.minutes} onChange={(v) => updateStage({ minutes: v })} />
                      </div>
                    </div>
                    <input
                      className="field-input mt-2 !py-2 text-sm"
                      placeholder="階段備註（調頭、蓋錫箔紙、噴蒸氣…）"
                      value={st.note}
                      onChange={(e) => updateStage({ note: e.target.value })}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Section>

      <Section title="口感與成品心得">
        <textarea className="field-input min-h-24 resize-y" rows={4}
          placeholder="記錄組織、上色、風味調整方向…"
          value={recipe.notes}
          onChange={(e) => patch({ notes: e.target.value })} />
      </Section>

      <Section title={`成品照片（${recipe.photos.length}/4）`}>
        <PhotoUploader
          photos={recipe.photos}
          uploading={uploadingPhoto}
          onPick={onPickPhoto}
          onCaption={(id, caption) =>
            patch({ photos: recipe.photos.map((p) => (p.id === id ? { ...p, caption } : p)) })
          }
          onRemove={(id) => patch({ photos: recipe.photos.filter((p) => p.id !== id) })}
        />
      </Section>

      <div className="mt-4 flex gap-2">
        <button className="btn-primary flex-1" onClick={() => onNewVersion(recipe)}>
          <Copy size={15} /> 複製並建立新版本
        </button>
        <button className="btn-secondary" onClick={onBack}>完成編輯</button>
      </div>
    </div>
  );
}
