// Shop details shown on the public page and bills. Edit these freely.
export const SHOP = {
  name: "Sili Sili Polythene center",
  shortName: "Sili Sili",
  tagline: "Polythene bags, wraps and rolls. Retail and wholesale.",
  phone_1: "071 013 7084", // e.g. "077 123 4567" — shown on the public page when filled in
  phone_2: "077 525 2820",
  address: "115/C/01/A Minuwangoda road Weediyawaththa, Udugampola", // e.g. "Main Street, Negombo"
  currency: "Rs",
  // Last line printed on every receipt
  receiptFooter: "Thank you, come again!",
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
