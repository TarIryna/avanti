// Замініть тестові імена, зберігаючи ID для вже записаних операцій.
export const fops = [
  { id: 1, name: "Ромац Віктор Володимирович" },
  { id: 2, name: "Санич Юлія Степанівна" },
  { id: 3, name: "Тар Ірина Степанівна" },
];

export const findFop = (id) => fops.find((fop) => fop.id === id);

export function fopLabel(id) {
  if (id == null) return "—";
  const fop = findFop(id);
  return fop ? `${fop.name} (#${id})` : `#${id}`;
}
