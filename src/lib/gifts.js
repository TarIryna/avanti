export const physicalGiftNominals = {
  199999: 500,
  199998: 1000,
  199994: 2000,
};

// Negative codes keep electronic certificates separate from catalog products
// while preserving numeric codes in shop operations.
export const electronicGiftNominals = {
  "-500": 500,
  "-1000": 1000,
  "-2000": 2000,
};

export const giftNominals = { ...physicalGiftNominals, ...electronicGiftNominals };

export const giftDesigns = {
  birthday: "З днем народження",
  special: "Для особливої",
  march: "З 8 березня",
  holiday: "Зі святом",
  thanks: "Дякую",
};

export const isGiftProduct = (code) => Object.hasOwn(giftNominals, code);
export const isGiftBarcode = (value) => /^[0-9]{7,32}$/.test(value);
export const giftBarcodeRequired = "Для повернення сертифіката відскануйте або введіть довгий штрихкод.";

const kyivDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit",
});

export const giftDate = (date = new Date()) => kyivDate.format(date);

export function giftExpiry(date) {
  const [year, month, day] = giftDate(date).split("-").map(Number);
  const lastDay = new Date(Date.UTC(year + 1, month, 0)).getUTCDate();
  return [year + 1, month, Math.min(day, lastDay)]
    .map((part) => String(part).padStart(2, "0")).join("-");
}
