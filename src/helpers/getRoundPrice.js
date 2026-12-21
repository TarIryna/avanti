const endings = [0, 20, 50, 80, 100];

export const getRoundPrice = (price, percent) => {
  const discounted = Number(price) * (100 - Number(percent)) / 100;
  if (!Number.isFinite(discounted)) return NaN;

  const hundred = Math.floor(discounted / 100) * 100;
  const ending = endings.find(value => hundred + value >= discounted);
  return hundred + ending;
};
