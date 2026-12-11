import { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, X } from 'lucide-react';
import type { RecipePhoto } from '@/lib/types';
import Lightbox from './Lightbox';

interface Props {
  photos: RecipePhoto[];
  max?: number;
  uploading: boolean;
  onPick: (file: File) => void;
  onCaption: (id: string, caption: string) => void;
  onRemove: (id: string) => void;
}

export default function PhotoUploader({ photos, max = 4, uploading, onPick, onCaption, onRemove }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const [viewer, setViewer] = useState<number | null>(null);

  const slot = (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="btn-secondary !justify-start !py-2 text-xs"
        onClick={() => cameraRef.current?.click()}
        disabled={photos.length >= max || uploading}
      >
        <Camera size={14} /> 拍照
      </button>
      <button
        type="button"
        className="btn-secondary !justify-start !py-2 text-xs"
        onClick={() => albumRef.current?.click()}
        disabled={photos.length >= max || uploading}
      >
        <ImagePlus size={14} /> 從相簿選取
      </button>
    </div>
  );

  return (
    <div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
      <input
        ref={albumRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-start gap-3">
        {photos.map((p, i) => (
          <div key={p.id} className="w-28">
            <div className="group relative">
              <img
                src={p.url}
                alt={p.caption}
                className="aspect-square w-28 cursor-zoom-in rounded-xl border border-stone-200 object-cover"
                onClick={() => setViewer(i)}
              />
              <button
                type="button"
                onClick={() => onRemove(p.id)}
                className="absolute -right-1.5 -top-1.5 rounded-full bg-stone-800 p-1 text-white shadow"
              >
                <X size={11} />
              </button>
            </div>
            <input
              className="field-input mt-1 !px-2 !py-1.5 !text-[11px]"
              placeholder="圖說…"
              value={p.caption}
              onChange={(e) => onCaption(p.id, e.target.value)}
            />
          </div>
        ))}

        {photos.length < max && (
          <div className="w-28">{slot}</div>
        )}
        {uploading && (
          <div className="flex h-28 w-28 items-center justify-center rounded-xl bg-stone-100">
            <Loader2 size={20} className="animate-spin text-amber-700" />
          </div>
        )}
      </div>
      <p className="mt-2 text-[11px] text-stone-400">
        最多 {max} 張，上傳前會自動壓縮以節省空間。點擊照片可放大檢視。
      </p>

      {viewer != null && (
        <Lightbox photos={photos} index={viewer} onClose={() => setViewer(null)} />
      )}
    </div>
  );
}
