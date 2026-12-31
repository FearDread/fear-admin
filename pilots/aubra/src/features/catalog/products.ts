import data from './products.json';

export type Product = {
  id: number; name: string; price: number; discount: number; stock: number;
  category: string; shortDetails: string; pictures: string[];
  variants?: { color: string; images: string }[]; size?: string[];
};
// Same field names as the template's data.json. Swap these for API calls later.
const products: Product[] = data;
export const getProducts = async (category?: string) =>
  category ? products.filter((p) => p.category === category) : products;
export const getProduct = async (id: number) => products.find((p) => p.id === id);
export const salePrice = (p: Product) => p.price - (p.price * p.discount) / 100;
