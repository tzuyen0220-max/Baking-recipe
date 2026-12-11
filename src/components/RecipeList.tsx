import { Croissant, Download, Plus, Scale, GitCompare, Trash2, X } from 'lucide-react';
import { flourBaseTotalG, doughTotalG, type Recipe } from '@/lib/types';

interface Props {
  recipes: Recipe[];
  user: SessionUser_like;
  onOpen: (recipe: Recipe) => void;
  onNew: () => void;
  onCompare: () => void;
  onExport: () => void;
  onDelete: (recipe: Recipe) => void;
}
type SessionUser_like = { id: string } | null;

export default function RecipeList({
  recipes,
  onOpen,
  onNew,
  onCompare,
  onExport,
  onDelete,
}: Props) {
  const families = new Map<string, Recipe[]>();
  for (const r of recipes) {
    if (!families.has(r.familyId)) families.set(r.familyId, []);
    families.get(r.familyId)!.push(r);
  }
  const groups = [...families.values()].map((versions) =>
    [...versions].sort((a, b) => a.versionNumber - b.versionNumber)
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif-tc text-xl font-bold">我的配方</h2>
        <button onClick={onExport} className="btn-ghost !py-2 text-xs">
          <Download size={15} /> 匯出 JSON 備份
        </button>
      </div>

      {groups.length === 0 && (
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
          <Croissant size={40} className="text-amber-700/40" />
          <p className="text-sm text-stone-500">還沒有任何配方，建立你的第一個食譜吧！</p>
        </div>
      )}

      <div className="space-y-4">
        {groups.map((versions) => {
          const latest = versions[versions.length - 1];
          return (
            <div key={latest.familyId} className="card overflow-hidden">
              <button
                className="block w-full px-4 pb-3 pt-4 text-left"
                onClick={() => onOpen(latest)}
              >
                <h3 className="font-serif-tc text-base font-bold">{latest.name || '未命名配方'}</h3>
                <p className="mt-1 line-clamp-1 text-xs text-stone-400">
                  {latest.notes || latest.source || '尚無心得備註'}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-stone-500">
                  <span className="rounded-full bg-amber-50 px-2.5 py-1">
                    {versions.length} 個版本
                  </span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1">
                    麵團 {Math.round(doughTotalG(latest))} g
                  </span>
                  {flourBaseTotalG(latest) > 0 && (
                    <span className="rounded-full bg-stone-100 px-2.5 py-1">
                      <Scale size={10} className="mr-0.5 inline" />
                      粉類 {Math.round(flourBaseTotalG(latest))} g
                    </span>
                  )}
                  {latest.photos.length > 0 && (
                    <span className="rounded-full bg-stone-100 px-2.5 py-1">
                      {latest.photos.length} 張照片
                    </span>
                  )}
                </div>
              </button>
              <div className="flex items-center gap-1 border-t border-stone-100 px-3 py-2">
                {versions.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => onOpen(v)}
                    className="rounded-full px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-amber-50 hover:text-amber-800"
                  >
                    {v.versionLabel}
                  </button>
                ))}
                <span className="flex-1" />
                <button
                  className="btn-ghost !p-2 !text-stone-300 hover:!text-red-500"
                  title="刪除此配方所有版本"
                  onClick={() => onDelete(latest)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex gap-2">
        <button className="btn-primary flex-1" onClick={onNew}>
          <Plus size={17} /> 新增配方
        </button>
        <button className="btn-secondary flex-1" onClick={onCompare} disabled={groups.length === 0}>
          <GitCompare size={16} /> 版本差異對照
        </button>
      </div>
    </div>
  );
}

export function GuestBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-4">
      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <p className="flex-1">
          目前為訪客模式，資料僅保存在這台裝置的瀏覽器中。登入 Google
          帳號即可雲端同步，跨裝置使用。
        </p>
        <button onClick={onDismiss} className="shrink-0 p-0.5 text-amber-700/60 hover:text-amber-900">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
