// Shop details shown on the public page and bills. Edit these freely.
export const SHOP = {
  name: "Sili Sili Polythene Store",
  shortName: "Sili Sili",
  tagline: "Polythene bags, wraps and rolls. Retail and wholesale.",
  phone: "", // e.g. "077 123 4567" — shown on the public page when filled in
  address: "", // e.g. "Main Street, Negombo"
  currency: "Rs",
};

// Units offered in the product form
export const UNITS = [
  "piece",
  "packet",
  "kg",
  "roll",
  "bundle",
  "dozen",
  "box",
] as const;
