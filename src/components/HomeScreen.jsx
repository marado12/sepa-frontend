import { useState, useEffect } from 'react'
import CacheBanner from './CacheBanner'
import { API, fechaCorta } from '../useCacheStatus'
import { mejorPctPorDia } from '../misBancos'
import { BancoInsignia } from './Insignias'
import EscanearProducto from './EscanearProducto'

function mensajeErrorUbicacion(err) {
  // 1 = PERMISSION_DENIED, 2 = POSITION_UNAVAILABLE, 3 = TIMEOUT
  if (err?.code === 1)
    return 'Para comparar necesitamos tu ubicación. Habilitala para este sitio en tu navegador (el candado al lado de la dirección) y tocá Reintentar.'
  if (err?.code === 3)
    return 'Tardó mucho en obtener tu ubicación. Tocá Reintentar.'
  return 'No se pudo obtener tu ubicación. Revisá que el GPS esté prendido y tocá Reintentar.'
}

// 22/12: días en que los súper cierran (MM-DD). El backend manda `cerrado`; esto es
// para cuando /api/dias no contesta.
const FERIADOS_CIERRAN = { '01-01': 'Año Nuevo', '05-01': 'Día del Trabajador', '12-25': 'Navidad' }

function _diasFallback() {
  const NOMBRES = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']
  const hoy = new Date()
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(hoy); d.setDate(hoy.getDate() + i)
    const diaNum = d.getDay() === 0 ? 6 : d.getDay() - 1
    return {
      dia: diaNum,
      label: (i === 0 ? 'Hoy · ' : i === 1 ? 'Mañana · ' : '') + NOMBRES[diaNum],
      fecha: d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }),
      promos: [],
      cerrado: FERIADOS_CIERRAN[`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] || null,
    }
  })
}

function useDias() {
  const [dias, setDias] = useState(_diasFallback)
  useEffect(() => {
    fetch(`${API}/api/dias`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(d => { if (d.dias?.length) setDias(d.dias) })
      .catch(err => console.warn('[useDias] fetch falló, usando días locales:', err))
  }, [])
  return dias
}

/**
 * 22/12: debajo de cada día iba la cantidad de promos de TODOS los bancos, un
 * número que no decía nada. Ahora va el mejor descuento de los bancos guardados
 * del usuario, y nada si no guardó bancos.
 */
function useMejorPctPorDia(misBancos) {
  const [catalogo, setCatalogo] = useState([])
  const hayBancos = misBancos.length > 0
  useEffect(() => {
    if (!hayBancos) return
    fetch(`${API}/api/bancos`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(d => setCatalogo(d.bancos || []))
      .catch(err => console.warn('[useMejorPctPorDia] fetch falló:', err))
  }, [hayBancos])
  return hayBancos ? mejorPctPorDia(catalogo, misBancos) : {}
}

/**
 * Antes el footer decía "Precios actualizados al día de hoy", hardcodeado —
 * falso cada vez que la descarga del SEPA fallaba. Ahora refleja el estado real.
 */
function leyendaDatos(estado) {
  if (!estado || !estado.recibido) return 'Cargando estado de los precios…'
  if (estado.datos_degradados) {
    const f = fechaCorta(estado.fecha_datos)
    return f ? `Precios del ${f} — el SEPA no respondió hoy` : 'Precios desactualizados'
  }
  if (estado.listo) return 'Precios actualizados al día de hoy'
  if (estado.en_progreso) return 'Actualizando precios…'
  // `listo: false` es del SEPA, no de la app: con precios de las webs de las
  // cadenas la app anda igual. Decir "Precios sin cargar" acá era falso.
  if (estado.fuente_precios && estado.fuente_precios !== 'sepa')
    return 'Precios de las webs de los supermercados'
  return 'Precios sin cargar'
}

export default function HomeScreen({ cacheStatus, radioKm, onRadioChange, onCompare, onEditBasket, error, diaSeleccionado, onDiaChange,
                                    misBancos = [], onEditarBancos, tieneLista = false,
                                    cantidadLista = 0, onAgregarALista }) {
  const [geoError, setGeoError] = useState(null)
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [escaneando, setEscaneando] = useState(false)

  const dias = useDias()
  const pctPorDia = useMejorPctPorDia(misBancos)

  // Solo se compara cerca de la ubicación del usuario. Si el navegador no la da,
  // se explica por qué y el mismo botón sirve para reintentar.
  const handleGeo = () => {
    if (!navigator.geolocation) {
      setGeoError('Tu navegador no permite compartir la ubicación. Probá desde otro navegador o desde el celular.')
      return
    }
    setLoadingGeo(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLoadingGeo(false)
        onCompare({ lat: pos.coords.latitude, lon: pos.coords.longitude })
      },
      (err) => {
        setLoadingGeo(false)
        setGeoError(mensajeErrorUbicacion(err))
      },
      { timeout: 10000 }
    )
  }

  return (
    <div className="home-screen">
      <header className="home-header">
        <div className="logo-mark">$</div>
        <h1 className="home-title">Comparador<br />de Supermercados</h1>
        <p className="home-subtitle">Encontrá dónde conviene hacer tu compra del mes</p>
      </header>

      <main className="home-main">
        {(error || geoError) && (
          <div className="error-banner">{error || geoError}</div>
        )}

        <CacheBanner estado={cacheStatus} />

        <button className="btn-primary btn-geo" onClick={handleGeo} disabled={loadingGeo}>
          {loadingGeo
            ? <><span className="btn-spinner" /> Obteniendo ubicación...</>
            : <><span className="icon-loc">◎</span> {geoError ? 'Reintentar con mi ubicación' : 'Comparar cerca mío'}</>
          }
        </button>

        {/* 22/12: la lista y el escáner, arriba y a la vista (antes la lista era un
            botón punteado al fondo y el escáner estaba dentro del alta de la lista). */}
        <button className="btn-lista-home" onClick={onEditBasket}>
          <span className="btn-lista-home-icono" aria-hidden="true">🛒</span>
          <span className="btn-lista-home-texto">
            <strong>{tieneLista ? 'Mi lista de supermercado' : 'Crear lista de supermercado'}</strong>
            <span>{tieneLista
              ? `${cantidadLista} ${cantidadLista === 1 ? 'producto' : 'productos'} · tocá para editarla`
              : 'Armá tu compra y comparala en todos los súper'}</span>
          </span>
          <span className="btn-lista-home-flecha" aria-hidden="true">›</span>
        </button>

        <button className="btn-secondary btn-escanear-home" onClick={() => setEscaneando(true)}>
          📷 Escanear un producto
        </button>

        <div className="radio-section">
          <div className="radio-header">
            <span className="radio-label">Radio de búsqueda</span>
            <span className="radio-value">{radioKm} km</span>
          </div>
          <input
            type="range" min={1} max={20} step={1} value={radioKm}
            onChange={e => onRadioChange(Number(e.target.value))}
            className="radio-slider"
          />
          <div className="radio-ticks">
            <span>1 km</span><span>10 km</span><span>20 km</span>
          </div>
        </div>

        {dias.length > 0 && (
          <div className="dia-selector">
            <span className="dia-selector-label">¿Cuándo vas a ir?</span>
            <div className="dia-selector-options">
              {dias.map(d => (
                <button
                  key={d.dia + d.fecha}
                  className={`dia-btn${diaSeleccionado === d.dia ? ' dia-btn-active' : ''}${d.cerrado ? ' dia-btn-cerrado' : ''}`}
                  onClick={() => onDiaChange(d.dia)}
                  disabled={!!d.cerrado}
                  title={d.cerrado ? `${d.cerrado}: los súper cierran`
                    : pctPorDia[d.dia] ? `Hasta ${pctPorDia[d.dia]}% con tus bancos` : undefined}
                >
                  <span className="dia-btn-label">{d.label}</span>
                  <span className="dia-btn-fecha">{d.fecha}</span>
                  {d.cerrado
                    ? <span className="dia-btn-cerrado-txt">Cerrado</span>
                    : pctPorDia[d.dia] > 0 && <span className="dia-btn-promo">hasta {pctPorDia[d.dia]}%</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mis-bancos">
          {misBancos.length > 0 ? (
            <>
              <span className="mis-bancos-texto">Tus bancos:</span>
              {misBancos.map(b => (
                <span key={b.banco_id} className="mis-bancos-item">
                  <BancoInsignia bancoId={b.banco_id} tam="xs" /> {b.banco_id}
                </span>
              ))}
              <button className="mis-bancos-link" onClick={onEditarBancos}>Cambiar</button>
            </>
          ) : (
            <button className="mis-bancos-link" onClick={onEditarBancos}>
              🏦 Elegí tus bancos para ver tus descuentos de cada día
            </button>
          )}
        </div>
      </main>

      {escaneando && (
        <EscanearProducto onAgregar={onAgregarALista} onCerrar={() => setEscaneando(false)} />
      )}

      <footer className="home-footer">
        <p>Datos: <strong>precios online</strong> · se consultan al comparar</p>
        <p>{leyendaDatos(cacheStatus)}</p>
      </footer>
    </div>
  )
}
