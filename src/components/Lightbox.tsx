import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export default function Lightbox({
  photos,
  index,
  onClose,
}: {
  photos: { url: string; caption: string }[];
  index: number;
  onClose: () => void;
}) {
  const [current, setCurrent] = useState(index);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setCurrent((c) => (c + 1) % photos.length);
      if (e.key === 'ArrowLeft') setCurrent((c) => (c - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photos.length, onClose]);

  if (photos.length === 0) return null;
  const photo = photos[current];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-950/90 p-4"
      onClick={onClose}
    >
      <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white" onClick={onClose}>
        <X size={20} />
      </button>
      <img
        src={photo.url}
        alt={photo.caption}
        className="max-h-[75vh] max-w-full rounded-xl object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <p className="mt-3 text-sm text-stone-300">{photo.caption || `照片 ${current + 1}`}</p>
      {photos.length > 1 && (
        <div className="mt-2 flex gap-1.5" onClick={(e) => e.stopPropagation()}>
          {photos.map((p, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`h-1.5 w-6 rounded-full transition ${i === current ? 'bg-amber-500' : 'bg-white/30'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
