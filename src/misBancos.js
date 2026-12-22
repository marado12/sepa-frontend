/**
 * 22/12: los bancos del usuario quedan guardados en este navegador.
 *
 * Antes se elegían de nuevo en cada comparación. Ahora, si hay bancos guardados,
 * la comparación los usa directo y la pantalla de bancos solo aparece para
 * cambiarlos. No hay cuenta: es localStorage, así que es por celular/navegador.
 *
 * Formato: [{ banco_id: 'Banco Nación', medios: ['credito'],
 *            tarjetas: [{ tipo: 'credito', marca: 'visa' }], usa_modo: true }, ...]
 * (el mismo que `bancos_seleccionados` de /api/comparar).
 */
const KEY = 'sepa_mis_bancos'

export function leerMisBancos() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter(b => b && typeof b.banco_id === 'string') : []
  } catch {
    return []
  }
}

export function guardarMisBancos(bancos) {
  try {
    if (bancos && bancos.length) localStorage.setItem(KEY, JSON.stringify(bancos))
    else localStorage.removeItem(KEY)
  } catch { /* modo privado sin storage: se usan solo en esta visita */ }
}

/**
 * ¿La promo `p` le sirve a alguien con este banco guardado? (22/12)
 * Misma regla que medios_pago.py del backend: medio (débito, crédito, dinero en cuenta),
 * marca si la promo la pide y el usuario la dijo, y MODO si no dijo que no lo usa.
 * El banco ya viene filtrado: el catálogo trae en `todas_promos` las propias y las de MODO.
 */
const MEDIO_VIEJO = { credito: ['credito'], debito: ['debito'], billetera: ['cuenta'] }
const normalizar = m => (m === 'billetera' ? 'cuenta' : m)

export function promoEsMia(p, banco) {
  if (!banco) return false
  if (p.via === 'modo' && banco.usa_modo === false) return false
  const medios = (banco.medios || []).map(normalizar)
  if (medios.length === 0) return true      // formato viejo sin medios: no restringe
  const medioViejo = p.medio && p.medio !== 'cualquiera' ? MEDIO_VIEJO[p.medio] : null
  const mediosPromo = p.medios?.length ? p.medios : (medioViejo || ['debito', 'credito', 'prepaga', 'cuenta'])
  const marcasPromo = p.marcas || []
  return mediosPromo.some(m => {
    if (!medios.includes(m)) return false
    if (!marcasPromo.length) return true
    const marca = (banco.tarjetas || []).find(t => t.tipo === m)?.marca
    return !marca || marcasPromo.includes(marca)
  })
}

/**
 * Mejor % de descuento por día de la semana (0 = lunes) con los bancos guardados.
 * `catalogo` es la lista de /api/bancos (cada banco trae `todas_promos`).
 * Devuelve { [dia]: pct } solo para los días con alguna promo.
 */
export function mejorPctPorDia(catalogo, misBancos) {
  const porId = Object.fromEntries((misBancos || []).map(b => [b.banco_id, b]))
  const res = {}
  for (const banco of catalogo || []) {
    const mio = porId[banco.id]
    if (!mio) continue
    for (const p of banco.todas_promos || []) {
      if (!(p.descuento_pct > 0) || p.solo_productos_seleccionados || !promoEsMia(p, mio)) continue
      const dias = p.dias_semana?.length ? p.dias_semana : [0, 1, 2, 3, 4, 5, 6]
      for (const d of dias) res[d] = Math.max(res[d] || 0, p.descuento_pct)
    }
  }
  return res
}
