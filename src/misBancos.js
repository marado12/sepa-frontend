/**
 * 22/12: los bancos del usuario quedan guardados en este navegador.
 *
 * Antes se elegían de nuevo en cada comparación. Ahora, si hay bancos guardados,
 * la comparación los usa directo y la pantalla de bancos solo aparece para
 * cambiarlos. No hay cuenta: es localStorage, así que es por celular/navegador.
 *
 * Formato: [{ banco_id: 'Banco Nación', medios: ['credito'] }, ...]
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

/** ¿La promo `p` le sirve a alguien con estos bancos (y medios)? */
export function promoEsMia(p, banco) {
  if (!banco) return false
  const medios = banco.medios || []
  const medio = p.medio || 'cualquiera'
  return medios.length === 0 || medio === 'cualquiera' || medios.includes(medio)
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
      if (!(p.descuento_pct > 0) || !promoEsMia(p, mio)) continue
      const dias = p.dias_semana?.length ? p.dias_semana : [0, 1, 2, 3, 4, 5, 6]
      for (const d of dias) res[d] = Math.max(res[d] || 0, p.descuento_pct)
    }
  }
  return res
}
