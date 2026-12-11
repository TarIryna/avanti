export const arrivalPlatformNames = { 4: "Rozetka", 5: "Prom", 6: "Сайт" };

export const findArrivalSize = (sizes, size) =>
  sizes?.find((entry) => String(entry.size) === String(size));

const available = (sizes, size) => Math.max(0, Number(findArrivalSize(sizes, size)?.q) || 0);

export function planArrivalSize(sizesAll, shop, { size, q, arrivalSource }, linkedTransfer = false) {
  if (shop === "3") return { regular: 0, shortage: 0, online: 0, candidates: [] };

  const regular = Math.min(q, available(sizesAll["3"], size));
  const remaining = q - regular;
  const candidates = remaining && !linkedTransfer
    ? Object.keys(arrivalPlatformNames).filter((id) => id !== shop && available(sizesAll[id], size) > 0)
    : [];
  const source = arrivalSource || (candidates.length === 1 ? candidates[0] : undefined);

  if ((arrivalSource && !candidates.includes(source)) || (!source && candidates.length > 1)) {
    return { candidates, error: "Уточніть джерело онлайн-транзиту та оновіть залишки." };
  }

  const online = source ? Math.min(remaining, available(sizesAll[source], size)) : 0;
  const shortage = remaining - online;
  if (shortage && candidates.length > 1) {
    return { candidates, error: "На вибраному балансі недостатньо пар. Оформіть окремий прихід з кожного балансу." };
  }

  return { regular, online, source, shortage, candidates };
}
