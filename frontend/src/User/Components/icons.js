// Microsoft Fluent 3D emoji (MIT licence)
const BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets'
const icon = (folder, file) => `${BASE}/${encodeURIComponent(folder)}/3D/${file}_3d.png`

export const icons = {
  search: icon('Magnifying glass tilted left', 'magnifying_glass_tilted_left'),
  heart: icon('Red heart', 'red_heart'),
  user: icon('Bust in silhouette', 'bust_in_silhouette'),
  cart: icon('Shopping cart', 'shopping_cart'),
  mail: icon('Envelope', 'envelope'),
  pin: icon('Round pushpin', 'round_pushpin'),
  all: icon('Shopping bags', 'shopping_bags'),
  apparel: icon('T-shirt', 't-shirt'),
  watch: icon('Watch', 'watch'),
  mobile: icon('Mobile phone', 'mobile_phone'),
  stationery: icon('Pencil', 'pencil'),
  gift: icon('Wrapped gift', 'wrapped_gift'),
  jewellery: icon('Gem stone', 'gem_stone'),
  offers: icon('Fire', 'fire'),
}
