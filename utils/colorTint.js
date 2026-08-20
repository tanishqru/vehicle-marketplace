const CAR_PALETTE = ['#2F63FF', '#06AECC', '#3D5AFE', '#0E9AAE', '#1F4FD8', '#0891A8'];
const BIKE_PALETTE = ['#F5A623', '#E13E8F', '#D98A1F', '#C9327C', '#E68A2E', '#B8266B'];

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function colorTintFor(category, make) {
  const palette = category === 'bike' ? BIKE_PALETTE : CAR_PALETTE;
  const idx = hashString(`${category}:${make}`) % palette.length;
  return palette[idx];
}

module.exports = { colorTintFor };
