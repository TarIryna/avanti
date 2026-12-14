const parseQuantity = (value) => {
  if (value == null || value === "") return null;
  const quantity = Number(value);
  return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : null;
};

export const sumInvoiceSizes = (sizes = []) =>
  sizes.reduce((total, entry) => total + (parseQuantity(entry?.q) ?? 0), 0);

export const sumInvoicePairs = (items = []) =>
  items.reduce((total, item) => total + (
    parseQuantity(item?.quantity) ?? sumInvoiceSizes(item?.sizes ?? [])
  ), 0);
