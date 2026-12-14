import { sizesGroup } from "@/data"

export const getSizesObject = (item) => {
    const sizesType = sizesGroup.find(i => i.id === Number(item.sizesGroup))?.default
    const allSizes = item.sizes_all
    if (!sizesType){
      return allSizes
    }
  if (!allSizes) return {}
    return  Object.fromEntries(
      Object.entries(allSizes).map(([key, currentSizes]) => {
      
      // 1. Создаем карту существующих размеров для быстрого поиска O(1)
      const currentMap = new Map(currentSizes.map(item => [String(item.size), item]));

      // 2. Берем все элементы из макета и подменяем их, если они уже есть в currentMap
      const filledFromTemplate = sizesType.map(templateItem => {
        return currentMap.get(String(templateItem.size)) || { ...templateItem, q: 0 };
      });

      // 3. (Опционально) Находим те размеры, которых в макете не было (например, "44"), 
      // чтобы они не удалились из итогового результата
      const templateSizes = new Set(sizesType.map(t => String(t.size)));
      const extraSizes = currentSizes.filter(item => !templateSizes.has(String(item.size)));

      // Соединяем дополненный макет и уникальные старые значения
      return [key, [...filledFromTemplate, ...extraSizes]];
    })  
)
}
