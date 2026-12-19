import { sizesGroup } from "../data/sizes.js";

const sizeKey = size => String(size).split("/", 1)[0].trim();

const groups = new Map(sizesGroup.map(group => [
  group.id,
  new Set(group.default.map(({ size }) => sizeKey(size))),
]));

export function checkProductSizes({ code, sizesGroup: group, sizes_all }) {
  const allowed = groups.get(Number(group));
  const sizes = new Map();
  for (const rows of Object.values(sizes_all ?? {})) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (!(Number(row?.q) > 0)) continue;
      const size = String(row.size ?? "").trim();
      const key = sizeKey(size);
      if (key && !allowed?.has(key) && !sizes.has(key)) sizes.set(key, size);
    }
  }
  if (!sizes.size) return null;
  return { code, group, unknown: !allowed, sizes: [...sizes.values()] };
}
