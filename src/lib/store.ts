import { supabase } from './supabase';
import { sampleRecipes } from './sample';
import { defaultHydrationPct, uid, type PantryItem, type Recipe } from './types';

export type SessionUser = { id: string; email?: string; name?: string };

const LS_KEY = 'bakery-recipes-v1';

export function toRow(recipe: Recipe) {
  const { id: _id, updatedAt: _u, ...rest } = recipe;
  return rest;
}

function fromRow(row: any): Recipe {
  return {
    id: row.id,
    familyId: row.family_id,
    versionLabel: row.version_label,
    versionNumber: row.version_number,
    name: row.name,
    source: row.source ?? '',
    notes: row.notes ?? '',
    roomTempC: row.room_temp_c,
    humidityPct: row.humidity_pct,
    doughFinalTempC: row.dough_final_temp_c,
    fermentation: (row.fermentation ?? []).map((f: any) => ({
      id: f.id ?? uid(),
      stage: f.stage,
      minutes: f.minutes,
      tempC: f.tempC,
    })),
    portionCount: row.portion_count,
    bakedPerPieceG: row.baked_per_piece_g,
    baking: {
      rackPosition: row.baking?.rackPosition ?? '',
      loadingMethod: row.baking?.loadingMethod ?? '',
      uniformPlate: row.baking?.uniformPlate === 'remove' ? 'remove' : 'keep',
      stages:
        row.baking?.stages && row.baking.stages.length > 0
          ? row.baking.stages.map((s: any) => ({
              id: s.id ?? uid(),
              topTempC: s.topTempC ?? null,
              bottomTempC: s.bottomTempC ?? null,
              minutes: s.minutes ?? null,
              note: s.note ?? '',
            }))
          : [
              {
                id: uid(),
                topTempC: row.baking?.topTempC ?? null,
                bottomTempC: row.baking?.bottomTempC ?? null,
                minutes: row.baking?.minutes ?? null,
                note: row.baking?.midBakeNotes ?? '',
              },
            ],
    },
    ingredients: (row.ingredients ?? []).map((i: any) => ({
      id: i.id ?? uid(),
      name: i.name,
      weightG: i.weightG,
      pricePerKg: i.pricePerKg,
      isFlourBase: !!i.isFlourBase,
      hydrationPct: i.hydrationPct ?? defaultHydrationPct(i.name ?? ''),
    })),
    steps: (row.steps ?? []).map((s: any) => ({ id: s.id ?? uid(), text: s.text })),
    photos: (row.photos ?? []).map((p: any) => ({
      id: p.id ?? uid(),
      url: p.url,
      caption: p.caption ?? '',
      path: p.path,
    })),
    updatedAt: row.updated_at,
  };
}

function loadLocal(): Recipe[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as Recipe[];
  } catch {
    /* ignore corrupt data */
  }
  const seeded = sampleRecipes();
  localStorage.setItem(LS_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveLocal(recipes: Recipe[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(recipes));
}

export async function getSession(): Promise<SessionUser | null> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name ?? user.email ?? '',
  };
}

export async function signInGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

export async function loadRecipes(
  user: SessionUser | null,
  guestMode: boolean
): Promise<Recipe[]> {
  if (guestMode || !user) return loadLocal();
  const { data, error } = await supabase
    .from('recipes')
    .select('*')
    .order('family_id')
    .order('version_number');
  if (error) throw error;
  if (data.length === 0) {
    const seeded = sampleRecipes();
    const rows = seeded.map((r) => toRow(r));
    const { error: insertError } = await supabase.from('recipes').insert(rows);
    if (insertError) throw insertError;
    return seeded;
  }
  return data.map(fromRow);
}

export async function saveRecipe(
  user: SessionUser | null,
  guestMode: boolean,
  recipe: Recipe
): Promise<Recipe> {
  if (guestMode || !user) {
    return recipe; // local save handled by caller via saveLocalList
  }
  const row = toRow(recipe);
  const { data, error } = await supabase
    .from('recipes')
    .upsert(row, { onConflict: 'id' })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : recipe;
}

export async function deleteRecipe(
  user: SessionUser | null,
  guestMode: boolean,
  recipe: Recipe
): Promise<void> {
  if (guestMode || !user) return;
  const { error } = await supabase.from('recipes').delete().eq('id', recipe.id);
  if (error) throw error;
  // also remove uploaded photos
  for (const p of recipe.photos) {
    if (p.path) {
      const { error: rmError } = await supabase.storage
        .from('recipe-photos')
        .remove([p.path.replace(/^recipe-photos\//, '')]);
      if (rmError) console.warn(rmError);
    }
  }
}

export async function uploadPhoto(
  user: SessionUser,
  file: File
): Promise<{ url: string; path: string }> {
  const path = `${user.id}/${uid()}.jpg`;
  const { error } = await supabase.storage
    .from('recipe-photos')
    .upload(path, file, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  const { data } = await supabase.storage.from('recipe-photos').createSignedUrl(path, 60 * 60 * 24 * 365);
  if (!data?.signedUrl) throw new Error('無法取得圖片網址');
  return { url: data.signedUrl, path };
}

export async function removePhoto(user: SessionUser, path: string): Promise<void> {
  const { error } = await supabase.storage
    .from('recipe-photos')
    .remove([path.replace(/^recipe-photos\//, '')]);
  if (error) throw error;
}

export { saveLocal };

// ---------- Pantry (ingredient library) ----------

const PANTRY_LS_KEY = 'bakery-pantry-v1';

const SAMPLE_PANTRY: PantryItem[] = [
  { id: uid(), name: '山茶花高筋麵粉', purchaseWeightG: 1000, purchasePrice: 65, hydrationPct: 0, isFlourBase: true },
  { id: uid(), name: '水', purchaseWeightG: 1000, purchasePrice: 1, hydrationPct: 100, isFlourBase: false },
  { id: uid(), name: '細砂糖', purchaseWeightG: 1000, purchasePrice: 45, hydrationPct: 0, isFlourBase: false },
  { id: uid(), name: '無鹽奶油', purchaseWeightG: 500, purchasePrice: 170, hydrationPct: 16, isFlourBase: false },
  { id: uid(), name: '鮮奶', purchaseWeightG: 946, purchasePrice: 45, hydrationPct: 87, isFlourBase: false },
  { id: uid(), name: '全蛋液', purchaseWeightG: 600, purchasePrice: 72, hydrationPct: 75, isFlourBase: false },
  { id: uid(), name: '100%液種魯邦種', purchaseWeightG: 500, purchasePrice: 30, hydrationPct: 100, isFlourBase: false },
];

function loadPantryLocal(): PantryItem[] {
  try {
    const raw = localStorage.getItem(PANTRY_LS_KEY);
    if (raw) return JSON.parse(raw) as PantryItem[];
  } catch {
    /* ignore corrupt data */
  }
  localStorage.setItem(PANTRY_LS_KEY, JSON.stringify(SAMPLE_PANTRY));
  return SAMPLE_PANTRY;
}

function savePantryLocal(items: PantryItem[]) {
  localStorage.setItem(PANTRY_LS_KEY, JSON.stringify(items));
}

function pantryFromRow(row: any): PantryItem {
  return {
    id: row.id,
    name: row.name,
    purchaseWeightG: row.purchase_weight_g,
    purchasePrice: row.purchase_price,
    hydrationPct: row.hydration_pct,
    isFlourBase: !!row.is_flour_base,
  };
}

export async function loadPantry(
  user: SessionUser | null,
  guestMode: boolean
): Promise<PantryItem[]> {
  if (guestMode || !user) return loadPantryLocal();
  const { data, error } = await supabase
    .from('pantry_items')
    .select('*')
    .order('name');
  if (error) throw error;
  if (data.length === 0) {
    const rows = SAMPLE_PANTRY.map((p) => ({
      name: p.name,
      purchase_weight_g: p.purchaseWeightG,
      purchase_price: p.purchasePrice,
      hydration_pct: p.hydrationPct,
      is_flour_base: p.isFlourBase,
    }));
    const { error: insertError } = await supabase.from('pantry_items').insert(rows);
    if (insertError) throw insertError;
    return SAMPLE_PANTRY;
  }
  return data.map(pantryFromRow);
}

export async function savePantryItem(
  user: SessionUser | null,
  guestMode: boolean,
  item: PantryItem
): Promise<PantryItem> {
  if (guestMode || !user) return item;
  const row = {
    name: item.name,
    purchase_weight_g: item.purchaseWeightG,
    purchase_price: item.purchasePrice,
    hydration_pct: item.hydrationPct,
    is_flour_base: item.isFlourBase,
  };
  const { data, error } = await supabase
    .from('pantry_items')
    .upsert({ id: item.id, ...row }, { onConflict: 'id' })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? pantryFromRow(data) : item;
}

export async function deletePantryItem(
  user: SessionUser | null,
  guestMode: boolean,
  item: PantryItem
): Promise<void> {
  if (guestMode || !user) return;
  const { error } = await supabase.from('pantry_items').delete().eq('id', item.id);
  if (error) throw error;
}
