import { useState, useCallback, useEffect } from 'react'
import HomeScreen from './components/HomeScreen'
import ResultsScreen from './components/ResultsScreen'
import BasketScreen from './components/BasketScreen'
import BancosScreen from './components/BancosScreen'
import { useCacheStatus, API } from './useCacheStatus'
import './index.css'
import { leerMisBancos, guardarMisBancos, CUALQUIER_DIA } from './misBancos'
import { leerMiLista, guardarMiLista, copiaEjemplo } from './miLista'
import { registrar } from './metricas'
import PrivacidadScreen from './components/PrivacidadScreen'

const STORAGE_KEY = 'sepa_canasta_historial'
const MAX_HISTORIAL = 5

// ── Helpers localStorage ──────────────────────────────────────────────────────

function leerHistorial() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function guardarEnHistorial(canasta, nombre) {
  const historial = leerHistorial()
  const nueva = {
    id: Date.now(),
    nombre: nombre || `Canasta ${new Date().toLocaleDateString('es-AR')}`,
    fecha: new Date().toISOString(),
    items: canasta,
  }
  const idx = historial.findIndex(h => h.nombre === nueva.nombre)
  if (idx !== -1) {
    historial[idx] = nueva
  } else {
    historial.unshift(nueva)
  }
  const recortado = historial.slice(0, MAX_HISTORIAL)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recortado))
  return recortado
}

// ── Hash sharing helpers ──────────────────────────────────────────────────────

/**
 * Intenta leer una canasta desde el hash de la URL.
 * Formato: #canasta=<base64(JSON)>
 * Retorna el array de items o null si no hay nada válido.
 */
function leerCanastaDesdHash() {
  try {
    const hash = window.location.hash // e.g. "#canasta=eyJpdGVtcy..."
    if (!hash.startsWith('#canasta=')) return null
    const encoded = hash.slice('#canasta='.length)
    if (!encoded) return null
    const json = atob(decodeURIComponent(encoded))
    const items = JSON.parse(json)
    if (!Array.isArray(items) || items.length === 0) return null
    return items
  } catch {
    return null
  }
}

// ── Métricas de PostHog (la configuración está en metricas.js) ───────────────────────────────────────────────────────

/**
 * Lo que se manda en `comparacion_completada`, derivado de `fichas`.
 *
 * `ahorro_maximo` se eliminó: era `peor − mejor` del ranking, o sea la diferencia
 * entre dos canastas de cobertura distinta — exactamente el número que el Bloque A
 * paso 3 vino a matar.
 *
 * `n_cadenas` se renombró a `n_fichas` porque cambiaba de población sin cambiar de
 * nombre: era `ranking.length` (cadenas CON precio) y pasaría a ser `fichas.length`
 * (cadenas CONSULTADAS, vacías incluidas). Mismo evento y misma propiedad con dos
 * definiciones distintas mezcladas en una sola serie. `contrato` permite cortarla.
 */
function metricasComparacion(data) {
  const fichas = data?.fichas ?? []
  const sinNinguna = data?.sin_ninguna_cadena ?? []
  // `fichas` ya viene ordenado por cobertura desc: el primero es el de más cobertura.
  const mejorCobertura = fichas[0]
  return {
    contrato: 'fichas_v1',
    n_fichas: fichas.length,
    n_cadenas_con_precio: fichas.filter(f => f.n_disponibles > 0).length,
    cobertura_max: mejorCobertura?.n_disponibles ?? 0,
    // n_comparables por construcción: la canasta pedida menos lo que no tiene nadie.
    n_comparables: Math.max((data?.n_pedidos ?? 0) - sinNinguna.length, 0),
    n_pedidos: data?.n_pedidos ?? 0,
    n_sin_ninguna_cadena: sinNinguna.length,
    delta_pct_mejor_cobertura: mejorCobertura?.delta_pct_sin_promo ?? null,
    elapsed_s: data?.elapsed_s,
  }
}

// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  // 22/12: el link directo .../#privacidad abre la política de privacidad
  const [screen, setScreen] = useState(() =>
    window.location.hash === '#privacidad' ? 'privacidad' : 'home'
  ) // home | loading | bancos | results | basket | privacidad
  const [location, setLocation] = useState(null)
  const [radioKm, setRadioKm] = useState(3)
  // 22/12: null = todavía no armó su lista (se usa el ejemplo de 3 productos)
  const [canasta, setCanasta] = useState(leerMiLista)
  const [diaSeleccionado, setDiaSeleccionado] = useState(null) // null = día actual
  const [results, setResults] = useState(null)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState(null)
  // Datos crudos del /api/comparar antes de aplicar promos (para la pantalla de bancos)
  const [pendingCompareData, setPendingCompareData] = useState(null)
  // 22/12: bancos guardados en este navegador. Si hay, la comparación los usa
  // directo y la pantalla de bancos queda solo para cambiarlos.
  const [misBancos, setMisBancos] = useState(leerMisBancos)
  // A dónde vuelve la pantalla de bancos cuando se abre desde el inicio para editarlos.
  const [bancosDesdeInicio, setBancosDesdeInicio] = useState(false)

  // Estado del caché SEPA. Vive acá y baja por props para que haya un solo
  // poller contra /api/status, sin importar en qué pantalla esté el usuario.
  const cacheStatus = useCacheStatus()

  // Métricas: qué pantallas se abren (la de "cargando" no cuenta).
  useEffect(() => {
    if (screen !== 'loading') registrar('pantalla', { nombre: screen })
  }, [screen])

  // ── Leer canasta compartida desde hash al montar ──────────────────────────
  useEffect(() => {
    const itemsDesdeHash = leerCanastaDesdHash()
    if (itemsDesdeHash) {
      setCanasta(itemsDesdeHash)
      // Limpiar el hash de la URL sin recargar ni agregar entrada al historial
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])


  // ── Paso 1: comparar sin promos y guardar resultado intermedio ───────────
  const handleCompare = useCallback(async (loc) => {
    // Con la lista vacía el backend usaría su canasta de 20 productos: mejor avisar.
    if (canasta && canasta.length === 0) {
      setError('Tu lista está vacía. Agregá productos para comparar.')
      return
    }
    setLocation(loc)
    setScreen('loading')
    setError(null)

    registrar('comparacion_iniciada', {
      radio_km: radioKm,
      tiene_canasta_custom: !!canasta,
      dia_seleccionado: diaSeleccionado,
      tipo_ubicacion: 'gps',
    })

    const msgs = [
      'Consultando las webs de los supermercados...',
      'Si hace un rato que nadie usa la app, puede tardar un minuto más en arrancar...',
      'Buscando cada producto de tu canasta...',
      'Calculando la mejor opción para vos...',
    ]
    let mi = 0
    setLoadingMsg(msgs[mi])
    const interval = setInterval(() => {
      mi = Math.min(mi + 1, msgs.length - 1)
      setLoadingMsg(msgs[mi])
    }, 4000)

    try {
      const body = {
        radio_km: radioKm,
        canasta: canasta || copiaEjemplo(),
        // Con bancos guardados van directo; si no, se eligen en la siguiente pantalla
        promos: [],
        bancos_seleccionados: misBancos,
        // 22/12 (4ta vuelta): "cualquier día" → el backend elige el día que más conviene
        ...(diaSeleccionado === CUALQUIER_DIA ? { cualquier_dia: true }
          : diaSeleccionado !== null ? { dia: diaSeleccionado } : {}),
      }
      // Solo se compara cerca de la ubicación del usuario (ya no hay selector de provincia)
      body.lat = loc.lat
      body.lon = loc.lon

      const res = await fetch(`${API}/api/comparar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      clearInterval(interval)

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `Error ${res.status}`)
      }

      const data = await res.json()
      // Se guarda el pedido sin bancos: si después los cambia, se re-compara con los nuevos.
      setPendingCompareData({ data, body: { ...body, bancos_seleccionados: [] } })
      if (misBancos.length > 0) {
        registrar('comparacion_completada', {
          ...metricasComparacion(data),
          con_bancos: misBancos.length,
          bancos_guardados: true,
        })
        setResults(data)
        setScreen('results')
      } else {
        setBancosDesdeInicio(false)
        setScreen('bancos')
      }
    } catch (e) {
      clearInterval(interval)
      registrar('comparacion_error', {
        mensaje: e.message,
        tipo_ubicacion: 'gps',
      })
      setError(e.message)
      setScreen('home')
    }
  }, [API, radioKm, canasta, diaSeleccionado, misBancos])

  // ── Paso 2a: el usuario eligió bancos → re-comparar con promos ───────────
  const handleAplicarBancos = useCallback(async (bancosSeleccionados, recordar = true) => {
    // Métricas: cuántos bancos y cuáles (solo el id del banco, nada de la persona).
    registrar('bancos_elegidos', {
      n_bancos: bancosSeleccionados.length,
      bancos: bancosSeleccionados.map(b => b.banco_id),
      desde_inicio: bancosDesdeInicio,
    })
    if (recordar) {
      guardarMisBancos(bancosSeleccionados)
      setMisBancos(bancosSeleccionados)
    }
    // Abierta desde el inicio solo para editar: guardar y volver.
    if (bancosDesdeInicio || !pendingCompareData) { setScreen('home'); return }
    const { body } = pendingCompareData

    setScreen('loading')
    setLoadingMsg('Aplicando reintegros bancarios...')

    try {
      const bodyConBancos = {
        ...body,
        bancos_seleccionados: bancosSeleccionados,
        promos: [],
      }
      const res = await fetch(`${API}/api/comparar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyConBancos),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || `Error ${res.status}`)
      }

      const data = await res.json()
      registrar('comparacion_completada', {
        ...metricasComparacion(data),
        con_bancos: bancosSeleccionados.length,
      })
      setResults(data)
      setScreen('results')
    } catch (e) {
      registrar('comparacion_error', { mensaje: e.message, paso: 'bancos' })
      setError(e.message)
      setScreen('home')
    }
  }, [API, pendingCompareData, bancosDesdeInicio])

  // ── Paso 2b: el usuario omite bancos → usar resultado sin promos ─────────
  const handleOmitirBancos = useCallback(() => {
    if (bancosDesdeInicio || !pendingCompareData) { setScreen('home'); return }
    // Con bancos guardados, el resultado ya los trae: "volver" es volver a ese resultado.
    if (misBancos.length > 0 && results) { setScreen('results'); return }
    const { data } = pendingCompareData
    registrar('comparacion_completada', {
      ...metricasComparacion(data),
      con_bancos: 0,
      sin_promos: true,
    })
    setResults(data)
    setScreen('results')
  }, [pendingCompareData, bancosDesdeInicio, misBancos, results])

  // Al guardar desde BasketScreen: actualiza estado + persiste en historial
  const handleSaveCanasta = useCallback((items, nombre) => {
    registrar('lista_guardada', { n_productos: items.length })
    setCanasta(items)
    guardarMiLista(items)
    guardarEnHistorial(items, nombre)
    setScreen('home')
  }, [setCanasta])

  // 22/12: producto escaneado desde el inicio. Sin lista propia, arranca una lista nueva
  // con ese producto (no se mezcla con el ejemplo). Si ya estaba (mismo código), suma uno.
  const handleAgregarALista = useCallback((item) => {
    setCanasta(prev => {
      const base = prev || []
      const i = item.ean ? base.findIndex(p => p.ean === item.ean) : -1
      const nueva = i >= 0
        ? base.map((p, idx) => idx === i ? { ...p, cantidad: (p.cantidad || 1) + 1 } : p)
        : [...base, item]
      guardarMiLista(nueva)
      return nueva
    })
    registrar('escaneo_agregado')
  }, [])

  if (screen === 'privacidad') {
    return (
      <PrivacidadScreen
        onBack={() => {
          if (window.location.hash === '#privacidad') {
            history.replaceState(null, '', window.location.pathname + window.location.search)
          }
          setScreen('home')
        }}
      />
    )
  }

  if (screen === 'basket') {
    return (
      <BasketScreen
        cacheStatus={cacheStatus}
        canasta={canasta || copiaEjemplo()}
        esEjemplo={!canasta}
        historial={leerHistorial()}
        onBack={() => setScreen('home')}
        onSave={handleSaveCanasta}
      />
    )
  }

  if (screen === 'bancos') {
    // Extraer las cadenas encontradas para filtrar bancos relevantes.
    // El filtro por n_disponibles > 0 NO es opcional: `fichas` trae todas las
    // cadenas consultadas, incluidas las que no tienen ningún producto. Sin
    // filtrar, BancosScreen recibe cadenas vacías y ensancha la lista de promos
    // en silencio (las usa como query param en /api/promos).
    const cadenasEncontradas = bancosDesdeInicio ? [] : pendingCompareData?.data?.fichas
      ?.filter(f => f.n_disponibles > 0)
      .map(f => f.cadena) || []
    return (
      <BancosScreen
        cadenas={cadenasEncontradas}
        diaSeleccionado={diaSeleccionado}
        iniciales={misBancos}
        soloEditar={bancosDesdeInicio}
        onAplicar={handleAplicarBancos}
        onOmitir={handleOmitirBancos}
        onBorrar={() => { guardarMisBancos([]); setMisBancos([]); setScreen('home') }}
      />
    )
  }

  if (screen === 'results' && results) {
    return (
      <ResultsScreen
        results={results}
        location={location}
        radioKm={radioKm}
        onBack={() => setScreen('home')}
        onEditBasket={() => setScreen('basket')}
        tieneLista={!!canasta}
        onRecompare={() => { setBancosDesdeInicio(false); setScreen('bancos') }}
        tieneBancos={misBancos.length > 0}
      />
    )
  }

  if (screen === 'loading') {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <div className="loading-spinner" />
          <p className="loading-msg">{loadingMsg}</p>
          <p className="loading-hint">Precios de las webs de cada supermercado, consultados ahora. En el local pueden variar.</p>
        </div>
      </div>
    )
  }

  return (
    <HomeScreen
      cacheStatus={cacheStatus}
      radioKm={radioKm}
      onRadioChange={setRadioKm}
      onCompare={handleCompare}
      onEditBasket={() => setScreen('basket')}
      tieneLista={!!canasta}
      cantidadLista={canasta?.length || 0}
      onAgregarALista={handleAgregarALista}
      onPrivacidad={() => setScreen('privacidad')}
      error={error}
      diaSeleccionado={diaSeleccionado}
      onDiaChange={setDiaSeleccionado}
      misBancos={misBancos}
      onEditarBancos={() => { setBancosDesdeInicio(true); setScreen('bancos') }}
    />
  )
}
