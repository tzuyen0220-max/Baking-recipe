import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Library, Loader2, Plus, Trash2, X } from 'lucide-react';
import { pantryPricePerKg, uid, type PantryItem } from '@/lib/types';
import { deletePantryItem, savePantryItem, type SessionUser } from '@/lib/store';

interface Props {
  items: PantryItem[];
  user: SessionUser | null;
  guestMode: boolean;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onItemsChange: (items: PantryItem[]) => void;
  onBack: () => void;
}

function NumCell({
  value, onChange, placeholder,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
}) {
  return (
    <input
      type="number"
      className="field-input !py-1.5"
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    />
  );
}

export default function PantryManager({ items, user, guestMode, saveState, onItemsChange, onBack }: Props) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [localSaved, setLocalSaved] = useState(false);

  useEffect(() => {
    if (saveState !== 'saved') return;
    setLocalSaved(true);
    const t = setTimeout(() => setLocalSaved(false), 2000);
    return () => clearTimeout(t);
  }, [saveState]);

  const persist = async (updated: PantryItem[], changed: PantryItem) => {
    onItemsChange(updated);
    setPendingId(changed.id);
    try {
      const saved = await savePantryItem(user, guestMode, changed);
      onItemsChange(updated.map((i) => (i.id === saved.id ? saved : i)));
    } catch {
      /* keep local value; error state shown in header */
    } finally {
      setPendingId(null);
    }
  };

  const update = (id: string, p: Partial<PantryItem>) => {
    const changed = { ...items.find((i) => i.id === id)!, ...p };
    persist(items.map((i) => (i.id === id ? changed : i)), changed);
  };

  const addItem = () => {
    const item: PantryItem = {
      id: uid(),
      name: '',
      purchaseWeightG: null,
      purchasePrice: null,
      hydrationPct: null,
      isFlourBase: false,
    };
    void persist([...items, item], item);
  };

  const remove = (item: PantryItem) => {
    if (!window.confirm(`確定要從食材庫刪除「${item.name || '未命名'}」嗎？`)) return;
    onItemsChange(items.filter((i) => i.id !== item.id));
    void deletePantryItem(user, guestMode, item);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    onItemsChange(next);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-4">
      <div className="mb-4 flex items-center justify-between">
        <button className="btn-ghost !px-2.5" onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        {saveState === 'saving' || pendingId ? (
          <span className="flex items-center gap-1 text-xs text-stone-400">
            <Loader2 size={13} className="animate-spin" /> 儲存中…
          </span>
        ) : localSaved ? (
          <span className="flex items-center gap-1 text-xs font-medium text-green-600">
            <Check size={14} /> 已儲存
          </span>
        ) : (
          <span />
        )}
      </div>

      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-700 text-white">
          <Library size={18} />
        </div>
        <div>
          <h2 className="font-serif-tc text-lg font-bold">食材原料庫管理</h2>
          <p className="text-[11px] text-stone-400">
            維護常用原料的單價與含水率，編輯食譜時會自動帶入。
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {items.map((item, idx) => {
          const perKg = pantryPricePerKg(item);
          return (
            <div key={item.id} className="card px-3 py-3">
              <div className="flex items-center gap-2">
                <span className="w-5 text-center text-xs font-bold text-amber-700">{idx + 1}</span>
                <input
                  className="field-input flex-1 !py-2"
                  placeholder="食材名稱（例如：山茶花高筋麵粉）"
                  value={item.name}
                  onChange={(e) => update(item.id, { name: e.target.value })}
                />
                <div className="flex flex-col">
                  <button className="btn-ghost !p-1" disabled={idx === 0} onClick={() => move(idx, -1)}>
                    <ChevronUp size={13} />
                  </button>
                  <button className="btn-ghost !p-1" disabled={idx === items.length - 1} onClick={() => move(idx, 1)}>
                    <ChevronDown size={13} />
                  </button>
                </div>
                <button className="btn-ghost !p-1.5 !text-red-300 hover:!text-red-600" onClick={() => remove(item)}>
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>
                  <label className="field-label">購買重量 (g)</label>
                  <NumCell value={item.purchaseWeightG} onChange={(v) => update(item.id, { purchaseWeightG: v })} />
                </div>
                <div>
                  <label className="field-label">購買價格 (元)</label>
                  <NumCell value={item.purchasePrice} onChange={(v) => update(item.id, { purchasePrice: v })} />
                </div>
                <div>
                  <label className="field-label">預設含水率 (%)</label>
                  <NumCell value={item.hydrationPct} onChange={(v) => update(item.id, { hydrationPct: v })} placeholder="0–100" />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="field-label">單價換算</label>
                  <p className="text-sm font-bold text-amber-900">
                    {perKg != null ? `$${perKg}/kg` : '—'}
                  </p>
                </div>
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-stone-600">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-amber-700"
                  checked={item.isFlourBase}
                  onChange={(e) => update(item.id, { isFlourBase: e.target.checked })}
                />
                預設為基準粉類（麵粉總重 = 100%）
              </label>
            </div>
          );
        })}
      </div>

      <button className="btn-primary mt-4 w-full" onClick={addItem}>
        <Plus size={16} /> 新增食材
      </button>

      {guestMode && (
        <p className="mt-3 text-center text-[11px] text-stone-400">
          訪客模式：食材庫資料僅保存在此裝置
        </p>
      )}
    </div>
  );
}
