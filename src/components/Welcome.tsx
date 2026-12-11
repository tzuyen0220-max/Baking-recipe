import { useState } from 'react';
import { Croissant, CloudUpload, WifiOff } from 'lucide-react';

export default function Welcome({
  onSignIn,
  onGuest,
}: {
  onSignIn: () => void;
  onGuest: () => void;
}) {
  const [signingIn, setSigningIn] = useState(false);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-stone-50 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-700 text-white shadow-lg shadow-amber-700/20">
        <Croissant size={32} />
      </div>
      <h1 className="mt-5 font-serif-tc text-3xl font-bold text-stone-800">烘焙配方手帳</h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-stone-500">
        專業烘焙食譜配方與版本調整記錄。記下每次微調，看見配方進化的軌跡。
      </p>

      <div className="mt-8 w-full max-w-xs space-y-3">
        <button
          className="btn-primary w-full !py-3"
          disabled={signingIn}
          onClick={() => {
            setSigningIn(true);
            try {
              onSignIn();
            } finally {
              setTimeout(() => setSigningIn(false), 3000);
            }
          }}
        >
          {signingIn ? '前往 Google 登入…' : '使用 Google 帳號登入'}
        </button>
        <button className="btn-secondary w-full !py-3" onClick={onGuest}>
          <WifiOff size={16} /> 訪客模式（僅存於此裝置）
        </button>
      </div>

      <div className="mt-10 space-y-2 text-xs text-stone-400">
        <p className="flex items-center justify-center gap-1.5">
          <CloudUpload size={14} /> 登入後食譜與照片自動雲端同步
        </p>
        <p>每個帳號僅能讀取自己的資料，隱私安全</p>
      </div>
    </div>
  );
}
