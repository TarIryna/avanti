const warningStyle = {
  backgroundColor: "rgba(255, 216, 0, 0.12)",
  boxShadow: "0 1px 4px rgba(170, 130, 0, 0.1)",
};

export const defectHighlight = (count) =>
  Number(count) > 0 ? { style: warningStyle, title: `Брак: ${count}` } : {};

// Keep the warning on the on-screen check without adding it to the JSON operation.
export const checkDefects = Symbol("checkDefects");
