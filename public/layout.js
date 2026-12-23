// Savaş alanının ortak ölçüleri. 2B ve 3B görünüm aynı koordinatları kullanır (600 birim geniş).
export const GROUND = 290;
export const CASTLE_LEFT = 30;
export const CASTLE_WIDTH = 120;
export const FENCE_LEFT = 190;
export const FENCE_WIDTH = 18;
export const SCALE = 2; // puan başına yükseklik

// Yıkılan kale zemine gömülür
export const castleHeight = (v) => (v > 0 ? 12 + Math.min(v, 110) * SCALE : -50);
export const fenceHeight = (v) => (v > 0 ? 8 + Math.min(v, 100) * SCALE : -10);
export const castleTop = (v) => GROUND - castleHeight(v);
