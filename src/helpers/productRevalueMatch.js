import { years } from "@/data/years";

const parseCount = (value) => {
  if (value == null || value === "") return undefined;
  if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return NaN;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : NaN;
};

export const getProductPairCountMatch = ({ totalCount, pop } = {}) => {
  const stock = parseCount(totalCount);
  const sold = parseCount(pop);
  if (Number.isNaN(stock) || Number.isNaN(sold)) return null;

  const match = {};
  if (sold !== undefined) match.pop = sold === 0 ? { $in: [0, null] } : sold;
  if (stock === undefined) return match;

  // Operations update per-location totals. Older products may only have totalCount.
  match.$expr = {
    $eq: [
      {
        $cond: [
          { $and: [{ $isArray: "$total" }, { $ne: ["$total", []] }] },
          {
            $sum: {
              $map: {
                input: "$total",
                as: "location",
                in: { $convert: { input: "$$location.q", to: "double", onError: 0, onNull: 0 } },
              },
            },
          },
          "$totalCount",
        ],
      },
      stock,
    ],
  };
  return match;
};

export const getProductCodeMatch = (value) => {
  if (value == null) return {};
  if (typeof value !== "string") return null;
  const code = value.trim();
  if (!code) return {};

  const matches = [{ code }, { barcodes: code }];
  const legacyCode = /^\d+$/.test(code) ? Number(code) : NaN;
  if (Number.isSafeInteger(legacyCode)) matches.push({ code: legacyCode });
  return { $or: matches };
};
const seasonById = new Map(years.map(({ value, name }) => [value, name.slice(0, 6)]));

export const getProductYearMatch = ({ year, yearPlus, yearMinus }) => {
  const from = yearPlus && yearPlus !== "null" ? seasonById.get(Number(yearPlus)) : "";
  const to = yearMinus && yearMinus !== "null" ? seasonById.get(Number(yearMinus)) : "";

  if (from === undefined || to === undefined || (from && to && from > to)) return null;
  if (from || to) {
    const ids = years.filter(({ value }) => {
      const season = seasonById.get(value);
      return (!from || season >= from) && (!to || season <= to);
    }).map(({ value }) => value);
    return { year: { $in: ids } };
  }

  return year && year !== "null" ? { year: Number(year) } : {};
};
