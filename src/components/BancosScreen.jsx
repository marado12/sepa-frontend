import { useState, useEffect } from 'react'
import { API } from '../useCacheStatus'
import { BancoInsignia } from './Insignias'

const DIA_LABELS = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']

const MEDIO_LABELS = {
  credito:   { label: 'Crédito',   icon: '💳' },
  debito:    { label: 'Débito',    icon: '🟦' },
  cuenta:    { label: 'Dinero en cuenta', icon: '📱' },
  prepaga:   { label: 'Prepaga',   icon: '🎫' },
  billetera: { label: 'Billetera', icon: '📱' },
}

// 22/12: marca de cada tarjeta (4ta vuelta: se pueden marcar varias). Algunas promos la piden (Cuenta DNI con Visa, Credicoop
// con Cabal, MODO por NFC solo Visa en varios bancos).
const MARCA_LABELS = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', cabal: 'Cabal', maestro: 'Maestro' }
const VIA_LABELS = { modo: 'con MODO', app: 'desde la app', tarjeta: 'con la tarjeta' }
const MEDIO_CORTO = { debito: 'débito', credito: 'crédito', cuenta: 'dinero en cuenta', prepaga: 'prepaga' }

/** Lo guardado antes decía "billetera"; ahora es "cuenta" (dinero en cuenta). */
const normalizarMedio = m => (m === 'billetera' ? 'cuenta' : m)

// 22/12: las insignias de bancos viven en Insignias.jsx (siglas propias, no logos
// oficiales), compartidas con el inicio.
function BancoLogo({ bancoId }) {
  return <BancoInsignia bancoId={bancoId} tam="lg" />
}

// ── Lógica: mejor promo gana (sin acumulación) ────────────────────────────────
/**
 * Dado un total de canasta y las promos del banco seleccionado,
 * devuelve la mejor promo aplicable (mayor ahorro real considerando tope).
 */
export function calcularMejorPromo(total, todasPromos, dia, cadena) {
  let mejorAhorro = 0
  let mejorPromo = null

  for (const p of todasPromos) {
    if (p.descuento_pct <= 0) continue
    // 22/12: debajo de la compra mínima la promo no aplica (igual que en el backend)
    if (p.compra_minima > 0 && total < p.compra_minima) continue
    // Filtrar por día si aplica
    if (p.dias_semana && p.dias_semana.length > 0 && !p.dias_semana.includes(dia)) continue
    // Filtrar por cadena si aplica
    if (cadena && p.cadenas_aplica && p.cadenas_aplica.length > 0 && !p.cadenas_aplica.includes(cadena)) continue

    const ahorroSinTope = total * (p.descuento_pct / 100)
    const ahorro = p.tope_reintegro > 0 ? Math.min(ahorroSinTope, p.tope_reintegro) : ahorroSinTope

    if (ahorro > mejorAhorro) {
      mejorAhorro = ahorro
      mejorPromo = { ...p, ahorro_real: ahorro }
    }
  }

  return mejorPromo
}

// ─────────────────────────────────────────────────────────────────────────────

export default function BancosScreen({ cadenas = [], diaSeleccionado, onAplicar, onOmitir,
                                      iniciales = [], soloEditar = false, onBorrar }) {
  const [bancos, setBancos] = useState([])
  const [loading, setLoading] = useState(true)
  // 22/12: arranca con los bancos guardados del usuario, si tiene.
  const [seleccion, setSeleccion] = useState(() =>
    Object.fromEntries(iniciales.map(b => [b.banco_id, new Set((b.medios || []).map(normalizarMedio))]))
  ) // { [banco_id]: Set<medios> }
  // 22/12: marcas de las tarjetas por banco y medio, y quién no usa MODO.
  // 4ta vuelta: varias marcas por medio (una Visa y una Mastercard de crédito del mismo banco).
  const [marcas, setMarcas] = useState(() =>
    Object.fromEntries(iniciales.map(b => {
      const porTipo = {}
      for (const t of b.tarjetas || []) {
        if (!t.marca) continue
        porTipo[t.tipo] = [...new Set([...(porTipo[t.tipo] || []), t.marca])]
      }
      return [b.banco_id, porTipo]
    }))
  ) // { [banco_id]: { debito: ['visa'], credito: ['visa', 'mastercard'] } }
  const [sinModo, setSinModo] = useState(() =>
    new Set(iniciales.filter(b => b.usa_modo === false).map(b => b.banco_id)))
  const [recordar, setRecordar] = useState(true)
  const [promosEstado, setPromosEstado] = useState(null)   // 22/12: si las promos vencieron
  const tieneGuardados = iniciales.length > 0

  // "Cualquier día" (o nada) → las promos se marcan contra hoy.
  const dia = typeof diaSeleccionado === 'number' ? diaSeleccionado
    : (new Date().getDay() === 0 ? 6 : new Date().getDay() - 1)

  useEffect(() => {
    const query = cadenas.length > 0 ? `?cadenas=${cadenas.join(',')}` : ''
    fetch(`${API}/api/bancos${query}`)
      .then(r => r.json())
      .then(d => { setBancos(d.bancos || []); setPromosEstado(d.promos_estado || null); setLoading(false) })
      .catch(() => { setBancos(BANCOS_FALLBACK); setLoading(false) })
  }, [cadenas.join(',')])

  const toggleBanco = (bancoId, medios) => {
    setSeleccion(prev => {
      const next = { ...prev }
      if (next[bancoId]) { delete next[bancoId] }
      else { next[bancoId] = new Set(medios) }
      return next
    })
  }

  const toggleMedio = (bancoId, medio) => {
    setSeleccion(prev => {
      const current = new Set(prev[bancoId] || [])
      if (current.has(medio)) {
        current.delete(medio)
        if (current.size === 0) {
          const next = { ...prev }; delete next[bancoId]; return next
        }
      } else {
        current.add(medio)
      }
      return { ...prev, [bancoId]: current }
    })
  }

  const toggleMarca = (bancoId, medio, marca) => setMarcas(prev => {
    const actuales = prev[bancoId]?.[medio] || []
    const nuevas = actuales.includes(marca) ? actuales.filter(m => m !== marca) : [...actuales, marca]
    return { ...prev, [bancoId]: { ...(prev[bancoId] || {}), [medio]: nuevas } }
  })

  const toggleModo = bancoId => setSinModo(prev => {
    const next = new Set(prev)
    if (next.has(bancoId)) next.delete(bancoId); else next.add(bancoId)
    return next
  })

  const handleAplicar = () => {
    const bancosSeleccionados = Object.entries(seleccion).map(([banco_id, mediosSet]) => {
      const medios = [...mediosSet]
      return {
        banco_id,
        medios,
        // Una entrada por tarjeta; sin marca elegida va una sola sin marca (no restringe).
        tarjetas: medios.filter(m => m === 'debito' || m === 'credito')
          .flatMap(tipo => {
            const ms = marcas[banco_id]?.[tipo] || []
            return ms.length ? ms.map(marca => ({ tipo, marca })) : [{ tipo, marca: '' }]
          }),
        usa_modo: !sinModo.has(banco_id),
      }
    })
    onAplicar(bancosSeleccionados, soloEditar || recordar)
  }

  const nSeleccionados = Object.keys(seleccion).length

  // Agrupar bancos por categoría para mostrar sección de billeteras separada
  const bancosTradicionales = bancos.filter(b => !b.es_billetera)
  const billeteras = bancos.filter(b => b.es_billetera)

  return (
    <div className="bancos-screen">
      <div className="bancos-header">
        <div className="bancos-header-top">
          <div className="bancos-icon-wrap">🏦</div>
          <div>
            <h2 className="bancos-title">{soloEditar ? 'Tus bancos y billeteras' : '¿Con qué banco pagás?'}</h2>
            <p className="bancos-subtitle">
              {soloEditar
                ? 'Quedan guardados en este celular y se usan en cada comparación'
                : 'Aplicamos la mejor promo disponible — sin acumular'}
            </p>
          </div>
        </div>
      </div>

      <div className="bancos-aclaracion">
        <span className="bancos-aclaracion-icon">ℹ️</span>
        <span>Las promos bancarias <strong>no se acumulan</strong>. Calculamos la que te da mayor ahorro real (con tope incluido).</span>
      </div>

      {promosEstado?.vencidas && (
        <div className="bancos-aclaracion">
          <span className="bancos-aclaracion-icon">⚠️</span>
          <span>{promosEstado.aviso}</span>
        </div>
      )}

      <div className="bancos-list">
        {loading ? (
          <div className="bancos-loading">
            <div className="loading-spinner" style={{ width: 32, height: 32, margin: '2rem auto' }} />
          </div>
        ) : bancos.length === 0 ? (
          <p className="bancos-empty">No hay promos disponibles para las cadenas de tu zona.</p>
        ) : (
          <>
            <p className="bancos-guia">
              <span className="medio-chip-caja" aria-hidden="true">✓</span>
              {' '}Marcá <strong>Débito</strong>, <strong>Crédito</strong> o <strong>Dinero en cuenta</strong> en cada banco o billetera que tengas.
            </p>
            {bancosTradicionales.length > 0 && (
              <>
                <p className="bancos-section-label">Bancos</p>
                {bancosTradicionales.map(banco => (
                  <BancoCard
                    key={banco.id}
                    banco={banco}
                    dia={dia}
                    estaSeleccionado={!!seleccion[banco.id]}
                    mediosSeleccionados={seleccion[banco.id] || new Set()}
                    onToggleBanco={() => toggleBanco(banco.id, banco.medios)}
                    onToggleMedio={(medio) => toggleMedio(banco.id, medio)}
                    onActivarConMedio={(medio) => setSeleccion(prev => ({ ...prev, [banco.id]: new Set([medio]) }))}
                    marcas={marcas[banco.id] || {}}
                    onMarca={(medio, marca) => toggleMarca(banco.id, medio, marca)}
                    usaModo={!sinModo.has(banco.id)}
                    onToggleModo={() => toggleModo(banco.id)}
                  />
                ))}
              </>
            )}
            {billeteras.length > 0 && (
              <>
                <p className="bancos-section-label" style={{ marginTop: '1.2rem' }}>Billeteras virtuales</p>
                {billeteras.map(banco => (
                  <BancoCard
                    key={banco.id}
                    banco={banco}
                    dia={dia}
                    estaSeleccionado={!!seleccion[banco.id]}
                    mediosSeleccionados={seleccion[banco.id] || new Set()}
                    onToggleBanco={() => toggleBanco(banco.id, banco.medios)}
                    onToggleMedio={(medio) => toggleMedio(banco.id, medio)}
                    onActivarConMedio={(medio) => setSeleccion(prev => ({ ...prev, [banco.id]: new Set([medio]) }))}
                    marcas={marcas[banco.id] || {}}
                    onMarca={(medio, marca) => toggleMarca(banco.id, medio, marca)}
                    usaModo={!sinModo.has(banco.id)}
                    onToggleModo={() => toggleModo(banco.id)}
                  />
                ))}
              </>
            )}
          </>
        )}
      </div>

      <div className="bancos-footer">
        {nSeleccionados > 0 && (
          <p className="bancos-footer-hint">
            {nSeleccionados} medio{nSeleccionados > 1 ? 's' : ''} seleccionado{nSeleccionados > 1 ? 's' : ''}
            {' — '}usamos la mejor promo de cada cadena
          </p>
        )}
        {!soloEditar && nSeleccionados > 0 && (
          <label className="bancos-recordar">
            <input type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)} />
            {' '}Recordar mis bancos en este celular
          </label>
        )}
        <button
          className="btn-primary btn-aplicar"
          onClick={handleAplicar}
          disabled={nSeleccionados === 0}
        >
          {nSeleccionados === 0
            ? 'Seleccioná al menos un banco'
            : soloEditar ? 'Guardar mis bancos' : 'Ver resultados con reintegros'}
        </button>
        <button className="btn-ghost btn-omitir" onClick={onOmitir}>
          {soloEditar || tieneGuardados ? 'Volver sin cambiar' : 'Omitir — ver resultados sin promos'}
        </button>
        {tieneGuardados && onBorrar && (
          <button className="btn-ghost btn-omitir" onClick={onBorrar}>
            Borrar mis bancos guardados
          </button>
        )}
      </div>
    </div>
  )
}

// 26/12: resumen corto de cada promo para la tarjeta del banco.
const PROMOS_RESUMEN = 3
const fmtPesos = n => '$' + new Intl.NumberFormat('es-AR').format(n)
const esDeHoy = (p, dia) => !p.dias_semana?.length || p.dias_semana.includes(dia)
const textoDescuento = p =>
  p.cuotas_sin_interes > 0 && p.descuento_pct === 0 ? `${p.cuotas_sin_interes} cuotas s/i` : `${p.descuento_pct}%`

function resumenPromo(p, dia) {
  const donde = p.cadenas_aplica?.length > 0 ? p.cadenas_aplica.join(', ') : 'todas las cadenas'
  const cuando = !p.dias_semana?.length ? 'todos los días'
    : esDeHoy(p, dia) ? 'hoy' : p.dias_semana.map(d => DIA_LABELS[d]).join('/')
  return [`en ${donde}`, cuando, p.tope_reintegro > 0 ? `tope ${fmtPesos(p.tope_reintegro)}` : '',
          p.via === 'modo' ? 'con MODO' : ''].filter(Boolean).join(' · ')
}

/** Si la promo se puede usar con los medios, marcas y MODO que marcó. Sin datos, no se descarta. */
function sirveConLoMarcado(p, medios, marcas, usaModo) {
  if (p.via === 'modo' && !usaModo) return false
  const mediosPromo = (p.medios || []).map(normalizarMedio)
  if (mediosPromo.length && medios.size && !mediosPromo.some(m => medios.has(m))) return false
  if (p.marcas?.length) {
    const elegidas = mediosPromo.filter(m => medios.has(m)).flatMap(m => marcas[m] || [])
    if (elegidas.length && !p.marcas.some(mc => elegidas.includes(mc))) return false
  }
  return true
}

// ── BancoCard ─────────────────────────────────────────────────────────────────

function BancoCard({ banco, dia, estaSeleccionado, mediosSeleccionados, onToggleBanco, onToggleMedio, onActivarConMedio,
                     marcas = {}, onMarca, usaModo = true, onToggleModo }) {
  const marcasBanco = banco.marcas || []
  const tienePromoHoy = banco.tiene_promo_hoy
  const [verDetalle, setVerDetalle] = useState(false)

  // 26/12: solo las promos que sirven con lo marcado (medio, marca y MODO), hoy primero.
  const promosVisibles = (banco.todas_promos || [])
    .filter(p => p.descuento_pct > 0 || p.cuotas_sin_interes > 0)
    .filter(p => sirveConLoMarcado(p, mediosSeleccionados, marcas, usaModo))
    .sort((a, b) => (esDeHoy(b, dia) - esDeHoy(a, dia)) || (b.descuento_pct - a.descuento_pct))

  // Calcular la mejor promo hoy para previsualización
  const mejorPromoHoy = banco.todas_promos
    ? banco.todas_promos
        .filter(p => p.descuento_pct > 0 && (!p.dias_semana?.length || p.dias_semana.includes(dia)))
        .sort((a, b) => b.descuento_pct - a.descuento_pct)[0]
    : null

  return (
    <div className={`banco-card${estaSeleccionado ? ' banco-card-selected' : ''}`}>
      <div className="banco-card-header" onClick={onToggleBanco}>
        <div className="banco-card-left">
          <div className={`banco-checkbox${estaSeleccionado ? ' checked' : ''}`}>
            {estaSeleccionado && <span className="banco-check-mark">✓</span>}
          </div>
          <div className="banco-logo-wrap">
            <BancoLogo bancoId={banco.id} />
          </div>
          <div className="banco-info">
            <span className="banco-label">{banco.label}</span>
            <div className="banco-badges-row">
              {tienePromoHoy && mejorPromoHoy && (
                <span className="banco-hoy-badge">🔥 {mejorPromoHoy.descuento_pct}% hoy</span>
              )}
              {tienePromoHoy && !mejorPromoHoy && (
                <span className="banco-hoy-badge">Promo hoy</span>
              )}
            </div>
          </div>
        </div>
        <span className="banco-expand-arrow">{estaSeleccionado ? '▲' : '▼'}</span>
      </div>

      {banco.nota && <p className="banco-nota">{banco.nota}</p>}

      {/* 26/12: probando con gente, nadie se daba cuenta de que había que tocar Débito o
          Crédito. Ahora cada opción se ve como una casilla para marcar, con una guía arriba de la lista. */}
      <div className="banco-medios">
        {banco.medios.map(medio => {
          const info = MEDIO_LABELS[medio] || { label: medio, icon: '💳' }
          const activo = estaSeleccionado && mediosSeleccionados.has(medio)
          return (
            <button
              key={medio}
              type="button"
              role="checkbox"
              aria-checked={activo}
              className={`medio-chip medio-chip-casilla${activo ? ' medio-chip-active' : ''}`}
              onClick={e => {
                e.stopPropagation()
                if (!estaSeleccionado) onActivarConMedio(medio)
                else onToggleMedio(medio)
              }}
            >
              <span className="medio-chip-caja" aria-hidden="true">{activo ? '✓' : ''}</span>
              <span>{info.label}</span>
            </button>
          )
        })}
      </div>

      {/* 22/12: marca de cada tarjeta y si usa MODO */}
      {estaSeleccionado && marcasBanco.length > 0 && ['debito', 'credito']
        .filter(m => mediosSeleccionados.has(m))
        .map(m => (
          <div key={m} className="banco-marca" onClick={e => e.stopPropagation()}>
            <span>Tus tarjetas de {MEDIO_CORTO[m]}:</span>
            <div className="banco-marca-chips">
              {marcasBanco.map(mc => {
                const activa = (marcas[m] || []).includes(mc)
                return (
                  <button key={mc} type="button"
                    className={`medio-chip${activa ? ' medio-chip-active' : ''}`}
                    onClick={() => onMarca?.(m, mc)}>
                    {activa ? '✓ ' : ''}{MARCA_LABELS[mc] || mc}
                  </button>
                )
              })}
            </div>
            {!(marcas[m] || []).length && (
              <span className="banco-marca-hint">Si no marcás ninguna, contamos todas las promos de {MEDIO_CORTO[m]}.</span>
            )}
          </div>
        ))}
      {estaSeleccionado && banco.modo && (
        <label className="banco-modo" onClick={e => e.stopPropagation()}>
          <input type="checkbox" checked={usaModo} onChange={() => onToggleModo?.()} />
          {' '}Pago con MODO (QR o NFC)
        </label>
      )}

      {estaSeleccionado && promosVisibles.length > 0 && (
        <div className="banco-promos" onClick={e => e.stopPropagation()}>
          {/* 26/12: antes se listaban todas las promos con todo el detalle y la gente se
              perdía. Ahora: solo las que sirven con lo que marcó, las de hoy primero, las 3
              mejores en una línea cada una. El detalle completo queda a un toque. */}
          <p className="banco-promos-title">
            Tus promos con {banco.label} <span className="banco-promos-hint">(se aplica la mejor)</span>
          </p>
          {!verDetalle && promosVisibles.slice(0, PROMOS_RESUMEN).map((p, i) => (
            <div key={i} className={`promo-linea${esDeHoy(p, dia) ? ' promo-linea-hoy' : ''}`}>
              <strong className="promo-linea-pct">{textoDescuento(p)}</strong>
              <span>{resumenPromo(p, dia)}</span>
            </div>
          ))}
          {verDetalle && promosVisibles
            .map((p, i) => {
              const esHoy = !p.dias_semana || p.dias_semana.length === 0 || p.dias_semana.includes(dia)
              return (
                <div key={i} className={`promo-pill${esHoy ? ' promo-pill-hoy' : ''}`}>
                  <span className="promo-pill-pct">
                    {p.cuotas_sin_interes > 0 && p.descuento_pct === 0
                      ? `${p.cuotas_sin_interes} cuotas s/i`
                      : `${p.descuento_pct}% off`}
                  </span>
                  <span className="promo-pill-cadenas">
                    {p.cadenas_aplica?.length > 0 ? p.cadenas_aplica.join(', ') : 'Todas las cadenas'}
                  </span>
                  {p.dias_semana && p.dias_semana.length > 0 && (
                    <span className="promo-pill-dias">
                      {p.dias_semana.map(d => DIA_LABELS[d]).join('/')}
                    </span>
                  )}
                  {p.tope_reintegro > 0 && (
                    <span className="promo-pill-tope">
                      tope ${new Intl.NumberFormat('es-AR').format(p.tope_reintegro)}
                    </span>
                  )}
                  {!esHoy && <span className="promo-pill-nodia">No aplica hoy</span>}
                  {/* 22/12: cómo hay que pagar y la letra chica */}
                  <span className="promo-pill-medio">
                    {[VIA_LABELS[p.via], (p.medios || []).map(m => MEDIO_CORTO[m] || m).join(' o '),
                      (p.marcas || []).map(mc => MARCA_LABELS[mc] || mc).join('/')]
                      .filter(Boolean).join(' · ')}
                  </span>
                  {p.compra_minima > 0 && (
                    <span className="promo-pill-tope">
                      mín. ${new Intl.NumberFormat('es-AR').format(p.compra_minima)}
                    </span>
                  )}
                  {p.solo_productos_seleccionados && (
                    <span className="promo-pill-nodia">Solo productos seleccionados: no la sumamos al total</span>
                  )}
                  {p.letra_chica && (
                    <details className="promo-letra-chica" onClick={e => e.stopPropagation()}>
                      <summary>Letra chica</summary>
                      <p>{p.letra_chica}</p>
                    </details>
                  )}
                </div>
              )
            })}
          <button type="button" className="promo-ver-mas" onClick={() => setVerDetalle(v => !v)}>
            {verDetalle
              ? 'Ver menos'
              : promosVisibles.length > PROMOS_RESUMEN
                ? `Ver las ${promosVisibles.length} promos con detalle`
                : 'Ver detalle (topes, cómo pagar, letra chica)'}
          </button>
        </div>
      )}
    </div>
  )
}

// ── Fallback si la API no responde ────────────────────────────────────────────
// 22/12: el fallback ya no trae promos escritas a mano (eran de mayo y se mostraban
// como vigentes). Si el backend no responde, se eligen bancos igual y las promos llegan
// con la comparación, desde la tabla del backend, que vence sola.
const _fb = (id, label, medios, marcas, modo, nota, es_billetera = false) => ({
  id, label, medios, marcas, modo, nota, es_billetera,
  cadenas_principales: [], tiene_promo_hoy: false, promos_hoy: [], todas_promos: [],
})
const _T = ['visa', 'mastercard']
const BANCOS_FALLBACK = [
  _fb('Banco Nación', 'Banco Nación', ['debito', 'credito'], [..._T, 'amex'], true, 'Promos de MODO'),
  _fb('Banco Provincia', 'Banco Provincia / Cuenta DNI', ['cuenta', 'debito', 'credito'], _T, false, 'Cuenta DNI'),
  _fb('Banco Galicia', 'Banco Galicia', ['debito', 'credito'], [..._T, 'amex'], true, 'Promos de MODO'),
  _fb('Banco Santander', 'Banco Santander', ['debito', 'credito'], [..._T, 'amex'], true, 'Promos de MODO'),
  _fb('BBVA', 'BBVA', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('Banco Macro', 'Banco Macro', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('ICBC', 'ICBC', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('Banco Ciudad', 'Banco Ciudad', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('Banco Credicoop', 'Banco Credicoop', ['debito', 'credito'], ['cabal', ..._T], true, 'Promos de MODO'),
  _fb('Banco Supervielle', 'Banco Supervielle', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('Banco Hipotecario', 'Banco Hipotecario', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('Banco Comafi', 'Banco Comafi', ['debito', 'credito'], _T, true, 'Promos de MODO'),
  _fb('Tarjeta Cencosud', 'Tarjeta Cencosud', ['credito'], ['mastercard'], false, ''),
  _fb('Banco Patagonia', 'Banco Patagonia', ['debito', 'credito'], [..._T, 'amex'], false, ''),
  _fb('Carrefour Banco', 'Carrefour Banco', ['credito', 'cuenta'], ['mastercard'], false, ''),
  // ── Billeteras virtuales ───────────────────────────────────────────────────
  _fb('Mercado Pago', 'Mercado Pago', ['cuenta'], [], false, 'Con dinero en cuenta', true),
  _fb('Personal Pay', 'Personal Pay', ['cuenta'], [], false, '', true),
  _fb('Naranja X', 'Naranja X', ['cuenta', 'credito'], _T, false, '', true),
  _fb('Ualá', 'Ualá', ['cuenta'], [], false, '', true),
  _fb('Brubank', 'Brubank', ['cuenta', 'debito'], ['visa'], false, '', true),
]
