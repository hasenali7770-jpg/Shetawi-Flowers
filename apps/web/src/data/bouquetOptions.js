// Build-Your-Bouquet configuration: flower types, colors, wrapping, ribbons, add-ons.
// Prices are in the store's smallest currency unit (IQD dinar — integer dinars).

export const CUSTOM_BOUQUET_PRODUCT_ID = 'prod_01M0N3YAT0TGYECJDSV3WH6X71';
export const CUSTOM_BOUQUET_VARIANT_ID = 'variant_01M0N3YAXMN8P3AB8A7YA7X8JY';

export const FLOWER_TYPES = [
  { id: 'red_roses', price: 1500, img: 'https://images.unsplash.com/photo-1437935709936-5b543b93c93d?w=896&h=1216&fit=crop&q=80' },
  { id: 'white_roses', price: 1500, img: 'https://images.unsplash.com/photo-1635872730262-545df395b061?w=896&h=1216&fit=crop&q=80' },
  { id: 'pink_roses', price: 1500, img: 'https://images.unsplash.com/photo-1499487844704-f82865e0fe23?w=896&h=1216&fit=crop&q=80' },
  { id: 'tulips', price: 2000, img: 'https://images.unsplash.com/photo-1682443165649-fc888570b8e?w=896&h=1216&fit=crop&q=80' },
  { id: 'peonies', price: 3500, img: 'https://images.unsplash.com/photo-1621413985102-5d19f1284d57?w=896&h=1216&fit=crop&q=80' },
  { id: 'lilies', price: 2500, img: 'https://images.unsplash.com/photo-1599889279555-b87bf9059bdc?w=896&h=1216&fit=crop&q=80' },
  { id: 'orchids', price: 4000, img: 'https://images.unsplash.com/photo-1667517235723-8de92135c8e2?w=896&h=1216&fit=crop&q=80' },
  { id: 'carnations', price: 1000, img: 'https://images.unsplash.com/photo-1527968247170-a83539c2408b?w=896&h=1216&fit=crop&q=80' },
  { id: 'hydrangeas', price: 3000, img: 'https://images.unsplash.com/photo-1635246430634-f337e8d43bd8?w=896&h=1216&fit=crop&q=80' },
  { id: 'babys_breath', price: 800, img: 'https://images.unsplash.com/photo-1672760980234-7d416e33cf88?w=896&h=1216&fit=crop&q=80' },
  { id: 'mixed', price: 2000, img: 'https://images.unsplash.com/photo-1554327357-f06b2bbb41a3?w=896&h=1216&fit=crop&q=80' },
];

export const COLORS = [
  { id: 'red', hex: '#9b1c2e' },
  { id: 'white', hex: '#f4f1ea' },
  { id: 'pink', hex: '#e8a0b8' },
  { id: 'purple', hex: '#7c5a8a' },
  { id: 'yellow', hex: '#e8c34a' },
  { id: 'orange', hex: '#e08a3c' },
  { id: 'mixed', hex: 'linear-gradient(120deg,#9b1c2e,#e8a0b8,#e8c34a)' },
];

export const WRAPPINGS = [
  { id: 'simple_paper', price: 2000 },
  { id: 'luxury_wrapping', price: 8000 },
  { id: 'transparent_box', price: 12000 },
  { id: 'premium_box', price: 20000 },
  { id: 'custom_design', price: 25000 },
];

export const RIBBONS = [
  { id: 'none', price: 0, colors: [] },
  { id: 'silk', price: 3000, colors: ['red', 'white', 'pink', 'gold'] },
  { id: 'satin', price: 2500, colors: ['red', 'white', 'pink', 'gold'] },
  { id: 'luxury', price: 6000, colors: ['gold'] },
];

export const RIBBON_COLOR_HEX = {
  red: '#9b1c2e',
  white: '#f4f1ea',
  pink: '#e8a0b8',
  gold: '#c9a24a',
};

export const ADDONS = [
  { id: 'chocolate', price: 15000 },
  { id: 'perfume', price: 35000 },
  { id: 'teddy', price: 12000 },
  { id: 'balloons', price: 8000 },
  { id: 'candles', price: 10000 },
  { id: 'custom_gift', price: 20000 },
];

export const CARD_PRICE = 2000;
export const QUANTITY_PRESETS = [12, 24, 50, 100];

export const findFlower = (id) => FLOWER_TYPES.find((f) => f.id === id);
export const findWrapping = (id) => WRAPPINGS.find((w) => w.id === id);
export const findRibbon = (id) => RIBBONS.find((r) => r.id === id);
export const findAddon = (id) => ADDONS.find((a) => a.id === id);
export const findColor = (id) => COLORS.find((c) => c.id === id);

// Compute the full price (in smallest currency unit) for a bouquet design.
export function computeBouquetPrice(design) {
  const flower = findFlower(design.flowerType);
  const wrapping = findWrapping(design.wrapping);
  const ribbon = findRibbon(design.ribbon);
  const qty = Math.max(1, Math.min(100, Number(design.quantity) || 1));

  const flowersCost = (flower ? flower.price : 0) * qty;
  const wrappingCost = wrapping ? wrapping.price : 0;
  const ribbonCost = ribbon && design.ribbon !== 'none' ? ribbon.price : 0;
  const cardCost = design.card ? CARD_PRICE : 0;
  const addonsCost = (design.addons || []).reduce(
    (sum, id) => sum + (findAddon(id)?.price || 0),
    0,
  );

  return flowersCost + wrappingCost + ribbonCost + cardCost + addonsCost;
}

export const DEFAULT_DESIGN = {
  flowerType: 'red_roses',
  color: 'red',
  quantity: 12,
  wrapping: 'luxury_wrapping',
  ribbon: 'silk',
  ribbonColor: 'red',
  card: false,
  cardMessage: '',
  addons: [],
};
