export const currency = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n,
  );
export const date = (d) => new Date(d).toLocaleString();
export const blank = {
  code: "",
  name: "",
  venue: "",
  category: "",
  date: "",
  price: "",
  seats: "",
};
