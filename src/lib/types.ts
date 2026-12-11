export interface Ingredient {
  id: string;
  name: string;
  weightG: number | null;
  pricePerKg: number | null;
  isFlourBase: boolean;
  hydrationPct: number | null;
}

export interface FermentationStage {
  id: string;
  stage: string;
  minutes: number | null;
  tempC: number | null;
}

export interface BakingStage {
  id: string;
  topTempC: number | null;
  bottomTempC: number | null;
  minutes: number | null;
  note: string;
}

export interface BakingConfig {
  rackPosition: string;
  loadingMethod: string;
  uniformPlate: 'keep' | 'remove';
  stages: BakingStage[];
}

export interface RecipePhoto {
  id: string;
  url: string;
  caption: string;
  path?: string;
}

export interface Recipe {
  id: string;
  familyId: string;
  versionLabel: string;
  versionNumber: number;
  name: string;
  source: string;
  notes: string;
  roomTempC: number | null;
  humidityPct: number | null;
  doughFinalTempC: number | null;
  fermentation: FermentationStage[];
  portionCount: number | null;
  bakedPerPieceG: number | null;
  ingredients: Ingredient[];
  steps: { id: string; text: string }[];
  baking: BakingConfig;
  photos: RecipePhoto[];
  updatedAt?: string;
}

export interface PantryItem {
  id: string;
  name: string;
  purchaseWeightG: number | null;
  purchasePrice: number | null;
  hydrationPct: number | null;
  isFlourBase: boolean;
}

export function pantryPricePerKg(item: PantryItem): number | null {
  if (item.purchaseWeightG == null || item.purchasePrice == null || !item.purchaseWeightG) return null;
  return Math.round((item.purchasePrice / (item.purchaseWeightG / 1000)) * 10) / 10;
}

export const STAGE_NAMES = ['基本發酵', '中間鬆弛', '最後發酵'];

export const RACK_POSITIONS = ['中上層', '中下層', '下層'];
export const LOADING_METHODS = ['直接放石板上', '烤盤放石板上', '烤盤/烤模放層架'];
export const UNIFORM_PLATE_OPTIONS: { value: BakingConfig['uniformPlate']; label: string }[] = [
  { value: 'keep', label: '保留上均勻板' },
  { value: 'remove', label: '拿掉上均勻板' },
];

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyRecipe(name = ''): Recipe {
  return {
    id: uid(),
    familyId: uid(),
    versionLabel: 'v1.0 原始版',
    versionNumber: 1,
    name,
    source: '',
    notes: '',
    roomTempC: null,
    humidityPct: null,
    doughFinalTempC: null,
    fermentation: STAGE_NAMES.map((stage) => ({
      id: uid(),
      stage,
      minutes: null,
      tempC: null,
    })),
    portionCount: null,
    bakedPerPieceG: null,
    ingredients: [],
    steps: [],
    baking: {
      rackPosition: '',
      loadingMethod: '',
      uniformPlate: 'keep',
      stages: [{ id: uid(), topTempC: null, bottomTempC: null, minutes: null, note: '' }],
    },
    photos: [],
  };
}

export const BAKER_PERCENT_MAX = 100;

export function flourBaseTotalG(recipe: Recipe): number {
  return recipe.ingredients
    .filter((i) => i.isFlourBase && i.weightG != null)
    .reduce((sum, i) => sum + (i.weightG ?? 0), 0);
}

export function bakerPercent(recipe: Recipe, ingredient: Ingredient): number | null {
  const base = flourBaseTotalG(recipe);
  if (!base || ingredient.weightG == null) return null;
  return (ingredient.weightG / base) * BAKER_PERCENT_MAX;
}

export function ingredientCost(ingredient: Ingredient): number | null {
  if (ingredient.weightG == null || ingredient.pricePerKg == null) return null;
  return (ingredient.weightG / 1000) * ingredient.pricePerKg;
}

export function doughTotalG(recipe: Recipe): number {
  return recipe.ingredients.reduce((sum, i) => sum + (i.weightG ?? 0), 0);
}

export function defaultHydrationPct(name: string): number | null {
  const n = name.trim();
  if (!n) return null;
  if (/水/.test(n)) return 100;
  if (/魯邦種|液種|中種|老麵|湯種/.test(n)) return 100;
  if (/鮮奶油/.test(n)) return 58;
  if (/牛奶|鮮奶/.test(n)) return 87;
  if (/蛋/.test(n)) return 75;
  if (/奶油/.test(n)) return 16;
  if (/麵粉|高筋|中筋|低筋|全麥/.test(n)) return 0;
  return null;
}

export function totalWaterG(recipe: Recipe, factor = 1): number {
  return (
    recipe.ingredients.reduce(
      (sum, i) => sum + (i.weightG ?? 0) * ((i.hydrationPct ?? 0) / 100),
      0
    ) * factor
  );
}

export function doughHydrationPct(recipe: Recipe, factor = 1): number | null {
  const base = flourBaseTotalG(recipe) * factor;
  if (!base) return null;
  return Math.round((totalWaterG(recipe, factor) / base) * 100 * 10) / 10;
}

export function totalCost(recipe: Recipe): number {
  return recipe.ingredients.reduce((sum, i) => sum + (ingredientCost(i) ?? 0), 0);
}

export function portionWeightG(recipe: Recipe, factor = 1): number | null {
  const count = recipe.portionCount;
  if (!count || count <= 0) return null;
  return Math.round((doughTotalG(recipe) * factor) / count * 10) / 10;
}

export function bakeLossPct(recipe: Recipe, factor = 1): number | null {
  const raw = portionWeightG(recipe, factor);
  const baked = recipe.bakedPerPieceG;
  if (raw == null || !raw || baked == null) return null;
  return Math.round(((raw - baked) / raw) * BAKER_PERCENT_MAX * 10) / 10;
}

export interface ScaleState {
  mode: 'factor' | 'count' | 'dough';
  factor: number;
  targetCount: number;
  targetDoughG: number;
}

export function scaleFactor(recipe: Recipe, scale: ScaleState): number {
  if (scale.mode === 'factor') return scale.factor;
  if (scale.mode === 'count') {
    const base = recipe.portionCount;
    if (!base) return 1;
    return scale.targetCount / base;
  }
  const base = doughTotalG(recipe);
  if (!base) return 1;
  return scale.targetDoughG / base;
}

export function scaledIngredientWeight(
  recipe: Recipe,
  ingredient: Ingredient,
  factor: number
): number {
  const w = ingredient.weightG ?? 0;
  return Math.round(w * factor * 10) / 10;
}
