export const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
export const positive = (n) => Number.isSafeInteger(n) && n > 0;
export const clean = (v) => (typeof v === "string" ? v.trim() : "");
export const money = (n) =>
  typeof n === "number" &&
  Number.isFinite(n) &&
  n >= 0 &&
  Math.abs(n * 100 - Math.round(n * 100)) < 0.000001 &&
  Number.isSafeInteger(Math.round(n * 100));
export const eventView = (e) => ({ ...e, price: e.price / 100 });
