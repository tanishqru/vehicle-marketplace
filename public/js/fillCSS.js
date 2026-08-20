// Ported from paracord.astro: procedurally-generated gradient thumbnail instead of a real photo.
function fillCSS(i, hex) {
  const angle = (i * 47) % 360;
  const cx = 20 + ((i * 23) % 60);
  const cy = 20 + ((i * 31) % 60);
  const mix = 55 + (i % 3) * 10;
  const tint = hex || 'var(--accent)';
  return (
    'background:radial-gradient(60% 60% at ' + cx + '% ' + cy + '%, color-mix(in srgb, ' + tint + ' ' + mix + '%, transparent), transparent 65%),' +
    'linear-gradient(' + angle + 'deg, #1c1d24, #05060a 70%);'
  );
}

// Firestore doc IDs are opaque strings (not the small integers this was
// originally seeded with), so hash the string down to a number first.
function hashToInt(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

document.querySelectorAll('[data-fill-id][data-fill-hex]').forEach((el) => {
  const rawId = el.getAttribute('data-fill-id');
  const id = hashToInt(rawId);
  const hex = el.getAttribute('data-fill-hex');
  el.setAttribute('style', fillCSS(id, hex));
});
