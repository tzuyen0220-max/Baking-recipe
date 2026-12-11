import { uid, type Recipe } from './types';

export function sampleRecipes(): Recipe[] {
  const familyId = 'sample-crown-toast';

  const v1: Recipe = {
    id: uid(),
    familyId,
    versionLabel: 'v1.0 原始版',
    versionNumber: 1,
    name: '皇冠土司（北海道牛奶土司）',
    source: '參考自「 professionnel 麵包師傅的聖經」第 88 頁',
    notes:
      '組織細緻柔軟，奶香明顯，上色均勻漂亮。切割面氣孔大小適中。下次想再降低一點糖，並把最後發酵稍微拉長，看能不能更蓬鬆。',
    roomTempC: 26,
    humidityPct: 68,
    doughFinalTempC: 26.5,
    fermentation: [
      { id: uid(), stage: '基本發酵', minutes: 60, tempC: 27 },
      { id: uid(), stage: '中間鬆弛', minutes: 20, tempC: 26 },
      { id: uid(), stage: '最後發酵', minutes: 55, tempC: 32 },
    ],
    portionCount: 8,
    bakedPerPieceG: 61.3,
    ingredients: [
      { id: uid(), name: '高筋麵粉', weightG: 250, pricePerKg: 55, isFlourBase: true, hydrationPct: 0 },
      { id: uid(), name: '細砂糖', weightG: 38, pricePerKg: 45, isFlourBase: false, hydrationPct: 0 },
      { id: uid(), name: '鹽', weightG: 4, pricePerKg: 30, isFlourBase: false, hydrationPct: 0 },
      { id: uid(), name: '速發酵母', weightG: 3, pricePerKg: 320, isFlourBase: false, hydrationPct: 0 },
      { id: uid(), name: '全蛋液', weightG: 38, pricePerKg: 120, isFlourBase: false, hydrationPct: 75 },
      { id: uid(), name: '鮮奶油', weightG: 50, pricePerKg: 260, isFlourBase: false, hydrationPct: 58 },
      { id: uid(), name: '鮮奶', weightG: 105, pricePerKg: 45, isFlourBase: false, hydrationPct: 87 },
      { id: uid(), name: '無鹽奶油', weightG: 20, pricePerKg: 340, isFlourBase: false, hydrationPct: 16 },
    ],
    steps: [
      { id: uid(), text: '所有材料（除奶油外）攪拌至粗膜，再加入奶油打到擴展階段（薄膜破洞平滑）。' },
      { id: uid(), text: '基本發酵 60 分鐘（27°C），40 分鐘時翻面摺疊一次。' },
      { id: uid(), text: '分割滾圓，中間鬆弛 20 分鐘後整形入模。' },
      { id: uid(), text: '最後發酵至 9 分滿（32°C / 約 55 分鐘），表面刷蛋液。' },
      { id: uid(), text: '入爐烘烤，出爐後立刻脫模放涼。' },
    ],
    baking: {
      topTempC: 180,
      bottomTempC: 210,
      minutes: 32,
      steam: false,
      rackPosition: '中下層',
      loadingMethod: '烤盤/烤模放層架',
      uniformPlate: 'remove',
      midBakeNotes: '烤到第 20 分鐘將烤模調頭，讓上色更均勻。',
    },
    photos: [],
  };

  const v2: Recipe = {
    ...v1,
    id: uid(),
    versionLabel: 'v1.1 減糖調整版',
    versionNumber: 2,
    notes:
      '糖降到 30g，甜度更清爽，奶香依然充足。最後發酵拉長到 65 分鐘，組織更蓬鬆，高度多了約 1 公分。烤色略淺，下火降 10 度剛剛好。',
    fermentation: [
      { id: uid(), stage: '基本發酵', minutes: 60, tempC: 27 },
      { id: uid(), stage: '中間鬆弛', minutes: 20, tempC: 26 },
      { id: uid(), stage: '最後發酵', minutes: 65, tempC: 32 },
    ],
    bakedPerPieceG: 61.9,
    ingredients: v1.ingredients.map((ing) =>
      ing.name === '細砂糖'
        ? { ...ing, weightG: 30 }
        : ing.name === '無鹽奶油'
          ? { ...ing, weightG: 25 }
          : ing.name === '鮮奶'
            ? { ...ing, weightG: 118 }
            : { ...ing }
    ),
    baking: {
      topTempC: 180,
      bottomTempC: 200,
      minutes: 32,
      steam: false,
      rackPosition: '中下層',
      loadingMethod: '烤盤/烤模放層架',
      uniformPlate: 'remove',
      midBakeNotes: '烤到第 20 分鐘調頭；第 26 分鐘觀察上色若過深則蓋錫箔紙。',
    },
  };

  return [v1, v2];
}
