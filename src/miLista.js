/**
 * 22/12: la lista del usuario y la lista de ejemplo.
 *
 * Antes la app arrancaba con la canasta de 20 productos del backend, y armar una
 * lista corta obligaba a borrar 20 veces. Ahora:
 * - Sin lista propia, se usa un ejemplo de 3 productos y el botón dice
 *   "Crear lista de supermercado".
 * - Al guardar, la lista queda en este navegador (localStorage) y vuelve en la
 *   próxima visita.
 */
const KEY = 'sepa_mi_lista'

export const LISTA_EJEMPLO = [
  { nombre: 'Leche entera',     cantidad: 1, unidad: 'litro', categoria: 'Lácteos',    palabras_clave: ['leche entera'],     marcas_aceptadas: [] },
  { nombre: 'Yerba mate',       cantidad: 1, unidad: 'kg',    categoria: 'Infusiones', palabras_clave: ['yerba mate'],       marcas_aceptadas: [] },
  { nombre: 'Arroz largo fino', cantidad: 1, unidad: 'kg',    categoria: 'Secos',      palabras_clave: ['arroz largo fino'], marcas_aceptadas: [] },
]

export const copiaEjemplo = () => LISTA_EJEMPLO.map(p => ({ ...p, palabras_clave: [...p.palabras_clave], marcas_aceptadas: [] }))

/** La lista guardada, o null si el usuario todavía no armó la suya. */
export function leerMiLista() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    return Array.isArray(v) ? v : null
  } catch {
    return null
  }
}

export function guardarMiLista(items) {
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* sin storage: vale para esta visita */ }
}
