/**
 * 22/12: un ícono (emoji) para cada producto de la lista, según palabras del nombre.
 *
 * Son emojis del sistema, no imágenes de otras apps ni fotos de las tiendas. Se busca
 * la primera regla cuya palabra aparezca en el nombre; si ninguna coincide, va el carrito.
 * El orden importa: lo más específico primero ("dulce de leche" antes que "leche").
 * Una palabra con espacios alrededor (' sal ') tiene que ir suelta, no dentro de otra.
 */
const REGLAS = [
  ['🧻', ['papel higienico', 'rollo de cocina', 'servilleta', 'panuelo']],
  ['🪥', ['pasta dental', 'crema dental', 'cepillo de dientes', 'enjuague']],
  ['🧴', ['shampoo', 'acondicionador', 'jabon liquido', 'desodorante', 'protector solar', 'crema corporal']],
  ['🧼', ['jabon', 'detergente', 'lavandina', 'limpiador', 'suavizante', 'desinfectante', 'esponja', 'lavavajilla']],
  ['🍼', ['panal', 'toallita']],
  ['🐶', ['alimento para perro', 'perro', 'gato', 'mascota']],
  ['🍟', ['papas fritas', 'snack', 'palitos', ' mani']],
  ['🍯', ['dulce de leche', 'miel', 'mermelada']],
  ['🧈', ['manteca', 'margarina']],
  ['🧀', ['queso', 'muzzarella', 'mozzarella', 'reggianito', 'cremoso', 'rallado']],
  ['🥛', ['leche', 'yogur', 'yogurt', 'crema de leche', 'postrecito', 'flan']],
  ['🧉', ['yerba', 'mate cocido']],
  ['☕', ['cafe', 'capsula']],
  ['🍵', [' te ', 'te en saquitos', 'saquito', 'infusion']],
  ['🍚', ['arroz']],
  ['🍝', ['fideo', 'tallarin', 'spaghetti', 'tirabuzon', 'mostachol', 'ravioles', 'noquis', 'pasta']],
  ['🥫', ['tomate perita', 'pure de tomate', 'salsa', ' lata', 'atun', 'arveja', 'choclo en', 'conserva', ' pate ']],
  ['🫒', ['aceite', 'oliva', 'aceituna']],
  ['🧂', [' sal ', 'sal fina', 'sal gruesa', 'pimienta', 'condimento', 'oregano', 'caldo']],
  ['🍬', ['azucar', 'edulcorante', 'caramelo', 'golosina']],
  ['🍫', ['chocolat', 'cacao', 'alfajor', 'nesquik', 'toddy']],
  ['🍪', ['galletita', 'galleta', 'oblea', 'bizcocho']],
  ['🍞', [' pan ', 'pan lactal', 'pan de', 'tostada', 'grisin', 'prepizza', 'tapa de empanada']],
  ['🌾', ['harina', 'polenta', 'avena', 'cereal', 'granola', 'semola']],
  ['🥚', ['huevo']],
  ['🍗', ['pollo', 'pechuga', 'suprema', 'patita']],
  ['🥩', ['carne', 'asado', 'nalga', 'peceto', 'bife', 'milanesa', 'picada', 'vacio', 'matambre', 'cerdo']],
  ['🌭', ['salchicha', 'hamburguesa', 'jamon', 'salame', 'fiambre', 'mortadela', 'chorizo']],
  ['🐟', ['pescado', 'merluza', 'salmon']],
  ['🥔', ['papa', 'batata']],
  ['🧅', ['cebolla', 'ajo']],
  ['🍅', ['tomate']],
  ['🥕', ['zanahoria', 'zapallo', 'calabaza']],
  ['🥬', ['lechuga', 'acelga', 'espinaca', 'verdura', 'ensalada']],
  ['🍌', ['banana']],
  ['🍎', ['manzana', 'pera', 'fruta']],
  ['🍊', ['naranja', 'mandarina', 'limon']],
  ['🥤', ['gaseosa', 'coca', 'pepsi', 'sprite', 'fanta', 'jugo', 'agua', 'soda', 'bebida', 'isotonica']],
  ['🍺', ['cerveza']],
  ['🍷', ['vino', 'fernet', 'sidra', 'champagne', 'aperitivo']],
]

const normalizar = (t) =>
  ` ${t || ''} `.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ')

export function iconoProducto(nombre) {
  const n = normalizar(nombre)
  for (const [icono, palabras] of REGLAS) {
    if (palabras.some(p => n.includes(p))) return icono
  }
  return '🛒'
}
