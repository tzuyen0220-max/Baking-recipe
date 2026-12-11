import { useEffect, useState } from 'react';
import { Croissant, LogOut, ChevronDown } from 'lucide-react';
import { signOut, type SessionUser } from '@/lib/store';

interface Props {
  user: SessionUser | null;
  guestMode: boolean;
  onEnterGuest: () => void;
  onExitGuest: () => void;
  onSignIn: () => void;
}

export default function Header({ user, guestMode, onEnterGuest, onExitGuest, onSignIn }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-stone-50/90 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-700 text-white">
            <Croissant size={20} />
          </div>
          <div>
            <h1 className="font-serif-tc text-lg font-bold leading-tight">烘焙配方手帳</h1>
            <p className="text-[11px] leading-tight text-stone-400">
              {guestMode ? '訪客模式・資料僅存於此裝置' : user ? '已同步至雲端' : ''}
            </p>
          </div>
        </div>

        {user ? (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              className="btn-secondary !py-2 max-w-[10rem] truncate"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span className="truncate">{user.name || user.email}</span>
              <ChevronDown size={14} className="shrink-0" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-44 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
                <button
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-stone-600 hover:bg-stone-50"
                  onClick={() => {
                    setMenuOpen(false);
                    void signOut();
                  }}
                >
                  <LogOut size={15} /> 登出
                </button>
              </div>
            )}
          </div>
        ) : guestMode ? (
          <button className="btn-secondary !py-2" onClick={onExitGuest}>
            登入同步
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button className="btn-ghost !py-2 hidden sm:inline-flex" onClick={onEnterGuest}>
              訪客模式
            </button>
            <button className="btn-primary !py-2" onClick={onSignIn}>
              Google 登入
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
