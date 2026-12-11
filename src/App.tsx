import { useCallback, useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import RecipeList, { GuestBanner } from '@/components/RecipeList';
import RecipeEditor, { type SaveState } from '@/components/RecipeEditor';
import VersionCompare from '@/components/VersionCompare';
import Welcome from '@/components/Welcome';
import { emptyRecipe, uid, type Recipe } from '@/lib/types';
import { supabase } from '@/lib/supabase';
import {
  getSession, loadRecipes, saveRecipe, deleteRecipe, uploadPhoto, removePhoto, saveLocal,
  signInGoogle, type SessionUser,
} from '@/lib/store';

export default function App() {
  const [booted, setBooted] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [compareFamily, setCompareFamily] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showGuestBanner, setShowGuestBanner] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editedRef = useRef<Recipe | null>(null);

  useEffect(() => {
    (async () => {
      const session = await getSession();
      if (session) {
        setUser(session);
        try {
          setRecipes(await loadRecipes(session, false));
        } catch {
          setSaveState('error');
        }
      }
      setBooted(true);
    })();
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setGuestMode(false);
        setRecipes([]);
      } else if (event === 'SIGNED_IN' && session?.user) {
        (async () => {
          const u = {
            id: session.user.id,
            email: session.user.email,
            name: session.user.user_metadata?.name ?? session.user.email ?? '',
          };
          setUser(u);
          setGuestMode(false);
          setShowGuestBanner(false);
          try {
            setRecipes(await loadRecipes(u, false));
          } catch {
            setSaveState('error');
          }
        })();
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const cloud = !!user && !guestMode;

  const scheduleSave = useCallback(
    (recipe: Recipe) => {
      editedRef.current = recipe;
      setSaveState('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        const target = editedRef.current;
        if (!target) return;
        try {
          if (cloud) {
            const saved = await saveRecipe(user, false, target);
            setRecipes((rs) => rs.map((r) => (r.id === saved.id ? saved : r)));
          } else {
            saveLocal(recipes.map((r) => (r.id === target.id ? target : r)));
          }
          setSaveState('saved');
          setTimeout(() => setSaveState((s) => (s === 'saved' ? 'idle' : s)), 2000);
        } catch {
          setSaveState('error');
        }
      }, 900);
    },
    [cloud, user, recipes]
  );

  const handleChange = (recipe: Recipe) => {
    setRecipes((rs) => rs.map((r) => (r.id === recipe.id ? recipe : r)));
    scheduleSave(recipe);
  };

  const startEdit = (recipe: Recipe) => {
    setEditingId(recipe.id);
    setSaveState('idle');
  };

  const createNew = () => {
    const r = emptyRecipe();
    r.name = '';
    setRecipes((rs) => [...rs, r]);
    if (!cloud) saveLocal([...recipes, r]);
    setEditingId(r.id);
  };

  const newVersion = (base: Recipe, factor = 1) => {
    const familyVersions = recipes.filter((r) => r.familyId === base.familyId);
    const maxVersion = Math.max(...familyVersions.map((r) => r.versionNumber), 0);
    const versionNumber = maxVersion + 1;
    const clone: Recipe = {
      ...base,
      id: uid(),
      versionNumber,
      versionLabel:
        factor !== 1
          ? `v1.${versionNumber - 1} 倍率 ${factor}x 版`
          : base.versionLabel.replace(/^v[\d.]+\s*/, `v${(versionNumber - 1) * 0.1 + 1}.0 `),
      ingredients: base.ingredients.map((i) => ({
        ...i,
        id: uid(),
        weightG: factor !== 1 && i.weightG != null ? Math.round(i.weightG * factor * 10) / 10 : i.weightG,
      })),
      photos: base.photos.map((p) => ({ ...p, id: uid() })),
      fermentation: base.fermentation.map((f) => ({ ...f, id: uid() })),
      steps: base.steps.map((s) => ({ ...s, id: uid() })),
    };
    setRecipes((rs) => {
      const next = [...rs, clone];
      if (!cloud) saveLocal(next);
      return next;
    });
    if (cloud) void saveRecipe(user, false, clone);
    setEditingId(clone.id);
  };

  const handleDeleteVersion = () => {
    const current = recipes.find((r) => r.id === editingId);
    if (!current) return;
    if (!window.confirm(`確定要刪除「${current.versionLabel}」這個版本嗎？`)) return;
    setEditingId(null);
    setRecipes((rs) => {
      const next = rs.filter((r) => r.id !== current.id);
      if (!cloud) saveLocal(next);
      return next;
    });
    if (cloud) void deleteRecipe(user, false, current);
  };

  const deleteFamily = (recipe: Recipe) => {
    const family = recipes.filter((r) => r.familyId === recipe.familyId);
    if (!window.confirm(`確定要刪除「${recipe.name}」的全部 ${family.length} 個版本嗎？`)) return;
    setRecipes((rs) => {
      const next = rs.filter((r) => r.familyId !== recipe.familyId);
      if (!cloud) saveLocal(next);
      return next;
    });
    if (cloud) family.forEach((r) => void deleteRecipe(user, false, r));
  };

  const pickPhoto = async (file: File) => {
    const current = recipes.find((r) => r.id === editingId);
    if (!current || current.photos.length >= 4) return;
    setUploadingPhoto(true);
    try {
      const { compressImage } = await import('@/lib/image');
      const compressed = await compressImage(file);
      let url: string;
      let path: string | undefined;
      if (cloud && user) {
        const jpeg =
          compressed instanceof File
            ? compressed
            : new File([compressed], 'photo.jpg', { type: 'image/jpeg' });
        const up = await uploadPhoto(user, jpeg);
        url = up.url;
        path = up.path;
      } else {
        url = URL.createObjectURL(compressed);
      }
      const photo = { id: uid(), url, caption: '', path };
      setRecipes((rs) =>
        rs.map((r) => (r.id === current.id ? { ...r, photos: [...r.photos, photo] } : r))
      );
      scheduleSave({ ...current, photos: [...current.photos, photo] });
    } catch {
      setSaveState('error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhotoById = async (id: string) => {
    const current = recipes.find((r) => r.id === editingId);
    if (!current) return;
    const photo = current.photos.find((p) => p.id === id);
    if (photo?.path && user) {
      try {
        await removePhoto(user, photo.path);
      } catch {
        /* keep going; remove locally anyway */
      }
    }
    if (photo?.url.startsWith('blob:')) URL.revokeObjectURL(photo.url);
    handleChange({ ...current, photos: current.photos.filter((p) => p.id !== id) });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(recipes, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `烘焙配方備份-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const editing = recipes.find((r) => r.id === editingId) ?? null;
  const compareVersions = compareFamily ? recipes.filter((r) => r.familyId === compareFamily) : [];

  if (!booted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-amber-700 border-t-transparent" />
      </div>
    );
  }

  if (!user && !guestMode) {
    return (
      <Welcome
        onSignIn={() => void signInGoogle()}
        onGuest={() => {
          setGuestMode(true);
          void loadRecipes(null, true).then(setRecipes);
          setShowGuestBanner(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen">
      <Header
        user={user}
        guestMode={guestMode}
        onEnterGuest={() => {
          setGuestMode(true);
          void loadRecipes(null, true).then(setRecipes);
          setShowGuestBanner(true);
        }}
        onExitGuest={() => {
          setGuestMode(false);
          setShowGuestBanner(false);
          void signInGoogle();
        }}
        onSignIn={() => void signInGoogle()}
      />

      {guestMode && showGuestBanner && <GuestBanner onDismiss={() => setShowGuestBanner(false)} />}

      {editing ? (
        <RecipeEditor
          recipe={editing}
          cloud={cloud}
          saveState={saveState}
          onChange={handleChange}
          onBack={() => setEditingId(null)}
          onNewVersion={newVersion}
          onPickPhoto={(f) => void pickPhoto(f)}
          uploadingPhoto={uploadingPhoto}
          onDeleteVersion={handleDeleteVersion}
          onExport={exportJson}
        />
      ) : (
        <RecipeList
          recipes={recipes}
          user={user}
          onOpen={startEdit}
          onNew={createNew}
          onCompare={() => setCompareFamily(recipes[0]?.familyId ?? null)}
          onExport={exportJson}
          onDelete={deleteFamily}
        />
      )}

      {compareVersions.length > 0 && (
        <VersionCompare versions={compareVersions} onClose={() => setCompareFamily(null)} />
      )}
    </div>
  );
}
