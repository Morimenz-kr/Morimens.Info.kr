// RES55 clientItemId in party builder order [SSR, SR, silver key].
// null means no dedicated item was identified for this form in this release.
// SSR uses RecommendedAwaker. SR and keys use character-specific item names
// and established owner mappings. Story artwork alone is not ownership.
const expected = {
  '24': [9588, 45297, null],
  'nautila': [9856, null, null],
  'nymphaea': [9589, null, null],
  'ryker': [10100, 56640, 45301],
  'lily': [9734, null, null],
  'mouchette': [94448, 94443, 120491],
  'vivian': [151737, 151763, 151695],
  'GOgier': [148660, 148665, 148671],
  'alva': [9689, null, null],
  'doll_inferno': [54113, 56637, 56643],
  'lotan_cetarchon': [145300, 145277, 145281],
  'karen': [9974, null, null],
  'kathigu-ra': [77909, 78885, 95548],
  'tawil': [54105, 56642, 56636],
  'pandia': [9943, null, null],
  'hameln': [54114, 56639, 56638],
  'ramona_timeworn': [null, null, null],
  'goliath': [9827, null, null],
  'murphy': [9581, 56641, null],
  'vortice': [130704, 130727, 130703],
  'miryam': [10101, 47519, 45300],
  'sanga': [9642, null, null],
  'celeste': [9530, null, null],
  'tulu_godking': [153747, 153745, 152378],
  'aurita': [9876, null, null],
  'caecus': [9529, null, null],
  'coporsant': [77882, 78878, 81756],
  'Murphy_Fauxborn': [78774, 97317, 118128],
  'tulu': [9644, 68682, 70919],
  'faros': [9630, null, null],
  'pontos': [141205, 141202, 141174],
  'doresain': [95699, 95674, 95691],
  'leigh': [9998, null, null],
  'saya': [130053, 130039, 130063],
  'salvador': [10069, null, null],
  'xu': [125195, 125136, 125190],
  'sorel': [9884, 53767, null],
  'agrippa': [10025, null, null],
  'aigis': [9786, null, null],
  'uvhash': [9877, null, null],
  'caraboo': [77900, 78880, 145970],
  'thais': [9881, 47521, null],
  'faint': [9667, null, null],
  'pickman': [77877, 78874, 99102],
  'helot_catena': [54115, 56635, 45302],
  'helot': [9846, null, null],
  'dafoodil': [9577, 68683, null],
  'liz': [9623, null, 45299],
  'arachne': [77893, 78877, 124899],
  'erica': [9616, null, null],
  'horla': [9570, 47520, 45298],
  'wanda': [9677, 41379, null],
  'winkle': [9947, null, null],
  'tinct_genesis': [147238, 147234, 147549],
  'jenkin': [9845, null, null],
  'castor': [77859, 78871, 88873],
  'casiah': [9736, null, null],
  'clementine': [77888, 68689, 80191],
  'tinct': [9789, null, null],
  'pollux': [77889, 78884, 99724],
  'doll': [9849, null, null],
  'ramona': [9817, null, 119952],
  'lotan': [9516, null, null],
  'ogier': [9873, null, null],
};

export function validateDedicatedEquipment(id, { wheels, silverkeys }, exists) {
  const errors = [], warnings = [], details = [];
  const known = Object.hasOwn(expected, id);
  if (!known) warnings.push({ code: 'dedicated_equipment.unreviewed', message: id + ' requires an equipment review.' });
  for (const [index, grade] of ['SSR', 'SR', 'key'].entries()) {
    const key = grade === 'key';
    const code = key ? 'dedicated_key' : 'dedicated_wheel.' + grade;
    const owned = (key ? silverkeys : wheels).filter(item =>
      (key || item.grade === grade) && Array.isArray(item.owner_character_ids) && item.owner_character_ids.includes(id));
    const target = known ? expected[id][index] : undefined;
    if (target != null && !owned.some(item => item.clientItemId === target)) {
      errors.push({ code: code + '.missing', message: id + ' must own item ' + target });
    }
    if (owned.length > 1) errors.push({ code: code + '.duplicate', message: id + ' has multiple auto-equip targets.' });
    for (const item of owned) {
      if (known && target !== item.clientItemId) {
        errors.push({ code: code + '.unexpected', message: id + ' has unexpected item ' + item.clientItemId });
      }
      details.push(grade + ' ' + item.english_name + ' matched via owner_character_ids.');
      if (!item.image_path || !exists(item.image_path)) {
        errors.push({ code: code + '.image_missing', message: item.english_name + ' image missing: ' + item.image_path });
      }
    }
  }
  return { errors, warnings, details };
}
