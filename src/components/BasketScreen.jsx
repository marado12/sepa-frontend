import { useState, useEffect, useRef, useCallback } from 'react'
import { CantidadPackSelector, PrecioNormalizado } from "./PrecioNormalizado";
import "./precio-normalizado.css";
import CacheBanner from './CacheBanner'
import { API } from '../useCacheStatus'
import EscanerCodigo from './EscanerCodigo'
import { copiaEjemplo } from '../miLista'
import { CadenaInsignia } from './Insignias'

const UNIDADES = ['unidad', 'kg', 'gramos', 'litro', 'ml', 'pack']

const ITEM_VACIO = {
  nombre: '',
  cantidad: 1,
  unidad: 'unidad',
  categoria: 'Otro',
  marcas_aceptadas: [],
  ean: '',
}

// 22/12: un producto puntual ya trae su tamaño en el nombre ("Tomate Perita Arcor 400 Gr").
// Antes se tomaba esa unidad del nombre y quedaba "2 gramos", que el backend lee como
// 2 g pedidos. Para un producto puntual se piden envases: la unidad es "unidad".
const UNIDAD_PRODUCTO_PUNTUAL = 'unidad'

// Un producto ya cargado que es puntual (tiene código de barras o trae el tamaño en el
// nombre) y quedó en kg/gramos/litro/ml es el caso viejo de "2 gramos": al abrirlo para
// editar se pasa a unidades.
const UNIDADES_CONTENIDO = ['kg', 'gramos', 'litro', 'ml']
const TAMANIO_EN_NOMBRE = /\d\s*(kg|kilos?|g|gr|grs|gramos?|ml|cc|l|lt|lts|litros?)\b/i
const esPuntual = (item) => !!item.ean || TAMANIO_EN_NOMBRE.test(item.nombre || '')
function corregirUnidadPuntual(item) {
  const puntual = esPuntual(item)
  return puntual && UNIDADES_CONTENIDO.includes(item.unidad)
    ? { ...item, unidad: UNIDAD_PRODUCTO_PUNTUAL }
    : item
}

// 22/12 (segunda vuelta): caché en memoria de lo ya buscado. Mientras llega la respuesta de
// un texto nuevo ("fideos t"), se muestran al instante las sugerencias de un texto anterior
// ("fideos") que contengan todas las palabras escritas.
const cacheSugerencias = new Map()

const normalizarTexto = (t) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()

function sugerenciasLocales(q) {
  const qn = normalizarTexto(q)
  if (cacheSugerencias.has(qn)) return cacheSugerencias.get(qn)
  const palabras = qn.split(' ').filter(p => p.length > 1)
  let mejor = null
  for (const clave of cacheSugerencias.keys()) {
    if (qn.startsWith(clave) && (!mejor || clave.length > mejor.length)) mejor = clave
  }
  if (!mejor) return null
  return cacheSugerencias.get(mejor).filter(s => {
    const nombre = normalizarTexto(`${s.nombre} ${s.marca || ''}`)
    return palabras.every(p => nombre.includes(p))
  })
}

// Despierta el backend (Render se duerme) apenas se abre el alta o la edición.
let backendDespierto = false
function despertarBackend() {
  if (backendDespierto) return
  backendDespierto = true
  fetch(`${API}/`).catch(() => { backendDespierto = false })
}

function useProductSearch(query) {
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)
  const debounceRef = useRef(null)
  const reintentoRef = useRef(null)
  const pedidoRef = useRef(0)

  useEffect(() => {
    const q = query.trim()
    clearTimeout(debounceRef.current)
    clearTimeout(reintentoRef.current)
    if (q.length < 3) {
      pedidoRef.current += 1
      setSuggestions([])
      setSearching(false)
      return
    }
    setSuggestions(sugerenciasLocales(q) ?? [])
    const qn = normalizarTexto(q)

    const pedir = async (pedido, reintento) => {
      // Las sugerencias vienen de las tiendas online; si el usuario siguió escribiendo,
      // una respuesta vieja no pisa a la nueva.
      setSearching(true)
      try {
        const res = await fetch(`${API}/api/buscar-productos?q=${encodeURIComponent(q)}&limite=10`)
        const data = await res.json()
        if (pedido !== pedidoRef.current) return
        const lista = (data.sugerencias || []).map(s =>
          typeof s === 'string' ? { nombre: s, variantes: null } : s
        )
        if (data.completo !== false) cacheSugerencias.set(qn, lista)
        setSuggestions(lista)
        // Algún súper no llegó a tiempo: el backend lo sigue buscando. Una vuelta más.
        if (data.completo === false && !reintento) {
          reintentoRef.current = setTimeout(() => pedir(pedido, true), 1500)
          return
        }
        setSearching(false)
      } catch {
        if (pedido === pedidoRef.current) setSearching(false)
      }
    }

    if (cacheSugerencias.has(qn)) {
      pedidoRef.current += 1
      setSearching(false)
      return
    }
    setSearching(true)
    debounceRef.current = setTimeout(() => pedir(++pedidoRef.current, false), 200)

    return () => { clearTimeout(debounceRef.current); clearTimeout(reintentoRef.current) }
  }, [query])

  return { suggestions, searching }
}

const formatoPesos = (n) => `$${Math.round(n).toLocaleString('es-AR')}`
const sufijoKg = (s) => ((s.unidad_medida || '').toLowerCase() === 'kg' ? '/kg' : '')

function FotoProducto({ src }) {
  const [rota, setRota] = useState(false)
  if (!src || rota) return <span className="sug-foto sug-foto--vacia" aria-hidden="true">🛒</span>
  return (
    <img className="sug-foto" src={src} alt="" loading="lazy" referrerPolicy="no-referrer"
         onError={() => setRota(true)} />
  )
}

function FilaSugerencia({ s }) {
  const precios = s.precios ? Object.entries(s.precios) : []
  const visibles = precios.slice(0, 3)
  const resto = precios.length - visibles.length
  return (
    <>
      <FotoProducto src={s.imagen} />
      <span className="sug-cuerpo">
        <span className="sug-nombre">{s.nombre}</span>
        {s.marca && <span className="sug-marca">{s.marca}</span>}
        {visibles.length > 0 ? (
          <span className="sug-supers">
            {visibles.map(([cadena, precio], i) => (
              <span key={cadena} className={`sug-super${i === 0 ? ' sug-super--barato' : ''}`}>
                <CadenaInsignia cadena={cadena} tam="xs" /> {formatoPesos(precio)}
              </span>
            ))}
            {resto > 0 && <span className="sug-super sug-super--mas">+{resto}</span>}
          </span>
        ) : (s.variantes > 1 && <span className="sug-marca">{s.variantes} variantes</span>)}
      </span>
      {s.precio_desde != null && (
        <span className="sug-precio">
          <span className="sug-precio-desde">desde</span>
          <strong>{formatoPesos(s.precio_desde)}{sufijoKg(s)}</strong>
        </span>
      )}
    </>
  )
}

function MarcasInput({ value, onChange }) {
  const inputRef = useRef(null)

  const addMarca = (raw) => {
    const val = raw.trim()
    if (val && !value.includes(val)) onChange([...value, val])
  }

  const removeMarca = (i) => onChange(value.filter((_, j) => j !== i))

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addMarca(e.target.value)
      e.target.value = ''
    } else if (e.key === 'Backspace' && e.target.value === '' && value.length > 0) {
      removeMarca(value.length - 1)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div className="chips-input" onClick={() => inputRef.current?.focus()}>
        {value.map((m, i) => (
          <span key={i} className="chip">
            {m}
            <button type="button" onClick={() => removeMarca(i)}>×</button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          placeholder={value.length === 0 ? 'Ej: La Serenísima — Enter para agregar' : 'Agregar otra…'}
          onKeyDown={handleKeyDown}
          onBlur={(e) => {
            if (e.target.value.trim()) {
              addMarca(e.target.value)
              e.target.value = ''
            }
          }}
        />
      </div>
      {value.length > 0 && (
        <p className="hint-warning">
          Se priorizan estas marcas. Si un súper no tiene ninguna, puede mostrar otra.
        </p>
      )}
    </div>
  )
}

/**
 * Input de nombre con sugerencias. Reutilizable para agregar y para editar.
 * 22/12: la primera opción es siempre lo escrito tal cual ("Cualquier leche"): sin
 * elegir un producto, se compara la más barata de cada súper. Flechas para moverse,
 * Enter para elegir o confirmar, Escape para cerrar.
 */
function ProductoAutocompleteInput({
  value, onChange, onSelectSuggestion, onEnter, onEscape,
  autoFocus = false, placeholder = 'Ej: leche, yerba Playadito, arroz 1 kg',
}) {
  const [showSugg, setShowSugg] = useState(false)
  const [activo, setActivo] = useState(-1)
  // Al abrir la edición de un producto no se busca ni se abre la lista hasta que escriba.
  const [tocado, setTocado] = useState(false)
  const wrapperRef = useRef(null)
  const { suggestions, searching } = useProductSearch(tocado ? value : '')

  const texto = value.trim()
  const opciones = texto.length >= 2
    ? [{ generica: true, nombre: texto }, ...suggestions.filter(s => s.nombre.trim().toLowerCase() !== texto.toLowerCase())]
    : []

  useEffect(() => { setActivo(-1) }, [suggestions, value])
  useEffect(() => { despertarBackend() }, [])

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSugg(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSelect = (opcion) => {
    onSelectSuggestion(opcion.generica ? { nombre: opcion.nombre, generica: true } : opcion)
    setShowSugg(false)
  }

  const handleKeyDown = (e) => {
    const abierta = showSugg && opciones.length > 0
    if (e.key === 'ArrowDown' && opciones.length > 0) {
      e.preventDefault()
      setTocado(true)
      setShowSugg(true)
      setActivo(i => (i + 1) % opciones.length)
    } else if (e.key === 'ArrowUp' && abierta) {
      e.preventDefault()
      setActivo(i => (i <= 0 ? opciones.length - 1 : i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (abierta && activo >= 0) handleSelect(opciones[activo])
      else { setShowSugg(false); onEnter?.() }
    } else if (e.key === 'Escape') {
      if (abierta) { e.preventDefault(); setShowSugg(false) }
      else onEscape?.()
    }
  }

  return (
    <div className="autocomplete-wrapper" ref={wrapperRef}>
      <input
        className="add-input"
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="done"
        onChange={e => {
          onChange(e.target.value)
          setTocado(true)
          setShowSugg(true)
        }}
        onFocus={() => tocado && setShowSugg(true)}
        onKeyDown={handleKeyDown}
      />
      {showSugg && opciones.length > 0 && (
        <ul className="autocomplete-list" role="listbox">
          {opciones.map((s, i) => (
            <li
              key={s.generica ? '__generica' : `${s.nombre}-${i}`}
              role="option"
              aria-selected={i === activo}
              className={`autocomplete-item sug-fila${s.generica ? ' sug-fila--generica' : ''}${i === activo ? ' autocomplete-item--activo' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); handleSelect(s) }}
              onMouseEnter={() => setActivo(i)}
            >
              {s.generica ? (
                <>
                  <span className="sug-foto sug-foto--generica" aria-hidden="true">🔍</span>
                  <span className="sug-cuerpo">
                    <span className="sug-nombre">Cualquier <strong>{s.nombre}</strong></span>
                    <span className="sug-marca">La más barata de cada súper, de cualquier marca</span>
                  </span>
                </>
              ) : <FilaSugerencia s={s} />}
            </li>
          ))}
          {searching && suggestions.length === 0 && [0, 1, 2].map(k => (
            <li key={`esqueleto-${k}`} className="sug-fila sug-fila--esqueleto" aria-hidden="true">
              <span className="sug-foto esqueleto" />
              <span className="sug-cuerpo">
                <span className="esqueleto esqueleto-linea" />
                <span className="esqueleto esqueleto-linea esqueleto-linea--corta" />
              </span>
            </li>
          ))}
          {searching && suggestions.length > 0 && (
            <li className="sug-pie" aria-live="polite">Buscando en más súper…</li>
          )}
        </ul>
      )}
    </div>
  )
}

// Una sugerencia elegida: el producto puntual (con su marca y su código de barras,
// como el escáner) o la opción genérica, que deja lo escrito tal cual.
function aplicarSugerencia(p, s) {
  if (s.generica) return { ...p, nombre: s.nombre, ean: '' }
  return {
    ...p,
    nombre: s.nombre,
    ean: s.ean || '',
    marcas_aceptadas: s.marca && !(p.marcas_aceptadas || []).length ? [s.marca] : (p.marcas_aceptadas || []),
    unidad: UNIDAD_PRODUCTO_PUNTUAL,
  }
}

/**
 * 22/12: el mismo formulario para agregar y para editar un producto (antes el de editar
 * era otro, sin rótulos, sin escáner y sin el candado de la unidad).
 */
function FormularioProducto({
  className, item, setItem, bloqueada, setBloqueada, eligio, setEligio,
  onSubmit, onCancel, submitLabel, onEscanear, avisoEscaner,
}) {
  return (
    <div className={className}>
      <label className="add-label">Producto</label>
      <button className="btn-secondary btn-escanear" type="button" onClick={onEscanear}>
        📷 Escanear código de barras
      </button>
      {avisoEscaner && <p className="escaner-aviso">{avisoEscaner}</p>}
      <ProductoAutocompleteInput
        value={item.nombre}
        autoFocus
        onChange={nombre => {
          // Si cambia el nombre a mano, ya no es el producto escaneado ni el elegido.
          setItem(p => ({ ...p, nombre, ean: '' }))
          setBloqueada(false)
          setEligio(false)
        }}
        onSelectSuggestion={s => {
          setItem(p => aplicarSugerencia(p, s))
          setEligio(!s.generica)
          setBloqueada(!s.generica)
        }}
        onEnter={onSubmit}
        onEscape={onCancel}
      />
      {item.nombre.trim().length >= 2 && !eligio && (
        <p className="hint">
          Si no elegís un producto, comparo la más barata de «{item.nombre.trim()}» en cada súper.
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <label className="add-label">
          Marca <span className="hint">(opcional — dejá vacío para la más barata de cualquier marca)</span>
        </label>
        <MarcasInput
          value={item.marcas_aceptadas || []}
          onChange={(val) => setItem(p => ({ ...p, marcas_aceptadas: val }))}
        />
      </div>

      <label className="add-label">
        Cantidad <span className="hint">(opcional — si no la cambiás, es 1)</span>
      </label>
      <div className="add-row">
        <input
          type="number"
          className="add-input add-input-sm"
          placeholder="Cant."
          min={0.5}
          step={0.5}
          value={item.cantidad}
          onChange={e => setItem(p => ({ ...p, cantidad: +e.target.value }))}
          onKeyDown={e => { if (e.key === 'Enter') onSubmit() }}
        />
        <select
          className={`add-input add-input-unidad${bloqueada ? ' input-locked' : ''}`}
          value={item.unidad}
          onChange={e => setItem(p => ({ ...p, unidad: e.target.value }))}
          disabled={bloqueada}
          title={bloqueada ? 'Es un producto puntual: se cuentan unidades (el tamaño ya está en el nombre). Tocá ✎ para cambiarla.' : ''}
        >
          {UNIDADES.map(u => <option key={u}>{u}</option>)}
        </select>
        {bloqueada && (
          <button
            className="btn-unlock"
            type="button"
            title="Editar unidad manualmente"
            onClick={() => setBloqueada(false)}
          >✎</button>
        )}
      </div>

      <div className="add-actions">
        <button className="btn-primary" onClick={onSubmit}>{submitLabel}</button>
        <button className="btn-secondary" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  )
}

export default function BasketScreen({ cacheStatus, canasta, esEjemplo = false, historial = [], onBack, onSave }) {
  // 22/12: la lista llega armada (la del usuario o el ejemplo de 3); ya no se pide al backend.
  const [items, setItems] = useState(() => [...(canasta || [])])
  // Mientras sea el ejemplo, se ofrece empezar de cero.
  const [mostrarAvisoEjemplo, setMostrarAvisoEjemplo] = useState(esEjemplo)
  const [newItem, setNewItem] = useState(ITEM_VACIO)
  const [showAdd, setShowAdd] = useState(false)
  const [showHistorial, setShowHistorial] = useState(false)
  const [nombreCanasta, setNombreCanasta] = useState('')
  const [unidadBloqueada, setUnidadBloqueada] = useState(false)
  // 22/12: escáner de código de barras
  // false, 'alta' o 'edit': a qué formulario va el producto escaneado
  const [escaneando, setEscaneando] = useState(false)
  const [avisoEscaner, setAvisoEscaner] = useState(null)

  const alDetectar = useCallback(async (codigo, modo) => {
    setEscaneando(false)
    setAvisoEscaner('Buscando el producto…')
    try {
      const r = await fetch(`${API}/api/producto-por-ean?ean=${encodeURIComponent(codigo)}`)
      if (!r.ok) {
        setAvisoEscaner('No encontré ese código en los supermercados. Escribí el nombre del producto.')
        return
      }
      const d = await r.json()
      const aplicar = p => ({
        ...p,
        nombre: d.nombre,
        ean: d.ean,
        marcas_aceptadas: d.marca ? [d.marca] : p.marcas_aceptadas,
        unidad: UNIDAD_PRODUCTO_PUNTUAL,
      })
      if (modo === 'edit') {
        setEditItem(aplicar)
        setEditBloqueada(true)
        setEditEligio(true)
      } else {
        setNewItem(aplicar)
        setUnidadBloqueada(true)
        setEligioProducto(true)
      }
      setAvisoEscaner(null)
    } catch {
      setAvisoEscaner('No pude buscar el código. Probá de nuevo o escribí el nombre.')
    }
  }, [])

  // 22/12: si eligió un producto puntual de las sugerencias. Sin elegir, lo escrito
  // ("leche") se compara como genérico: la más barata de cada súper.
  const [eligioProducto, setEligioProducto] = useState(false)

  const [editingIdx, setEditingIdx] = useState(null)
  const [editItem, setEditItem] = useState(null)
  const [editBloqueada, setEditBloqueada] = useState(false)
  const [editEligio, setEditEligio] = useState(false)

  // 22/12: se edita tocando el producto. Si había otro abierto, se guarda antes.
  const startEdit = (item) => {
    if (editingIdx !== null && editItem?.nombre.trim()) saveEdit()
    const corregido = corregirUnidadPuntual({ ...item })
    const puntual = esPuntual(corregido)
    setEditingIdx(item._idx)
    setEditItem(corregido)
    setEditEligio(puntual)
    setEditBloqueada(puntual && corregido.unidad === UNIDAD_PRODUCTO_PUNTUAL)
    setAvisoEscaner(null)
  }

  const cancelEdit = () => {
    setEditingIdx(null)
    setEditItem(null)
  }

  const saveEdit = () => {
    if (!editItem.nombre.trim()) return
    const nombre = editItem.nombre.trim()
    setItems(prev => prev.map((item, idx) =>
      idx === editingIdx ? {
        ...editItem,
        nombre,
        palabras_clave: [nombre.toLowerCase()],
      } : item
    ))
    setEditingIdx(null)
    setEditItem(null)
  }

  const updateQty = (i, delta) => {
    setItems(prev => prev.map((item, idx) =>
      idx === i ? { ...item, cantidad: Math.max(0.5, +(item.cantidad + delta).toFixed(1)) } : item
    ))
  }

  const removeItem = (i) => setItems(prev => prev.filter((_, idx) => idx !== i))
  const clearAll = () => { setItems([]); setMostrarAvisoEjemplo(false); setShowAdd(true) }

  const cerrarAlta = () => {
    setNewItem(ITEM_VACIO)
    setUnidadBloqueada(false)
    setEligioProducto(false)
    setAvisoEscaner(null)
    setShowAdd(false)
  }

  const addItem = () => {
    const nombre = newItem.nombre.trim()
    if (!nombre) return
    setItems(prev => [...prev, {
      ...newItem,
      nombre,
      palabras_clave: [nombre.toLowerCase()],
      cantidad_texto: '',
    }])
    cerrarAlta()
  }

  const resetDefault = () => setItems(copiaEjemplo())

  const cargarDesdeHistorial = (entry) => {
    setItems([...entry.items])
    setNombreCanasta(entry.nombre)
    setShowHistorial(false)
  }

  const handleSave = () => {
    onSave(items, nombreCanasta.trim() || undefined)
  }

  // 22/12 (roadmap 2.4): sin categorías en la interfaz. Los productos nuevos caían
  // todos en "Otro". El campo `categoria` sigue en los datos; solo no se muestra.
  const itemsConIdx = items.map((item, idx) => ({ ...item, _idx: idx }))

  return (
    <div className="basket-screen">
      <div className="basket-topbar">
        <button className="back-btn" onClick={onBack}>← Volver</button>
        <h2 className="basket-title">{esEjemplo ? 'Crear lista de supermercado' : 'Mi lista de supermercado'}</h2>
        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
          <button className="back-btn" onClick={clearAll} title="Borrar todos los productos">🗑</button>
          <button className="back-btn" onClick={resetDefault} title="Restablecer lista de ejemplo">↺</button>
        </div>
      </div>

      <CacheBanner estado={cacheStatus} />

      {historial.length > 0 && (
        <div className="basket-historial-bar">
          <button className="btn-historial" onClick={() => setShowHistorial(v => !v)}>
            📋 Canastas guardadas ({historial.length})
          </button>
          {showHistorial && (
            <ul className="historial-list">
              {historial.map(entry => (
                <li key={entry.id} className="historial-item" onClick={() => cargarDesdeHistorial(entry)}>
                  <span className="historial-nombre">{entry.nombre}</span>
                  <span className="historial-meta">
                    {entry.items.length} productos · {new Date(entry.fecha).toLocaleDateString('es-AR')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mostrarAvisoEjemplo && items.length > 0 && (
        <div className="lista-ejemplo-aviso">
          <span>Esta es una lista de ejemplo. Podés cambiarla o empezar de cero.</span>
          <button className="btn-secondary" onClick={clearAll}>Empezar de cero</button>
        </div>
      )}

      <div className="basket-summary">
        <span>{items.length === 0
          ? 'Tu lista está vacía: agregá productos con el buscador o escaneando el código'
          : `${items.length} ${items.length === 1 ? 'producto' : 'productos'}`}</span>
      </div>

      <div className="basket-list">
        {itemsConIdx.map(item => (
              <div key={item._idx} className="basket-item">
                {editingIdx === item._idx ? (
                  <FormularioProducto
                    className="basket-item-edit"
                    item={editItem}
                    setItem={setEditItem}
                    bloqueada={editBloqueada}
                    setBloqueada={setEditBloqueada}
                    eligio={editEligio}
                    setEligio={setEditEligio}
                    onSubmit={saveEdit}
                    onCancel={cancelEdit}
                    submitLabel="Listo"
                    onEscanear={() => { setAvisoEscaner(null); setEscaneando('edit') }}
                    avisoEscaner={avisoEscaner}
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      className="basket-item-info basket-item-info--editable"
                      onClick={() => startEdit(item)}
                      title="Tocá para cambiar el producto, la marca o la unidad"
                    >
                      <span className="basket-item-name">
                        {item.nombre}
                        <span className="basket-item-lapiz" aria-hidden="true">✎</span>
                      </span>
                      {item.marcas_aceptadas?.length > 0 ? (
                        <span className="basket-item-marcas">
                          {item.marcas_aceptadas.join(' · ')}
                        </span>
                      ) : (
                        <span className="basket-item-unit">la más barata de cualquier marca</span>
                      )}
                      <span className="basket-item-unit">{item.unidad}</span>
                    </button>
                    <div className="basket-item-controls">
                      <button className="qty-btn" onClick={() => updateQty(item._idx, -1)} aria-label="Uno menos">−</button>
                      <span className="qty-value">{item.cantidad}</span>
                      <button className="qty-btn" onClick={() => updateQty(item._idx, 1)} aria-label="Uno más">+</button>
                      <button className="remove-btn" onClick={() => removeItem(item._idx)} aria-label="Quitar">✕</button>
                    </div>
                  </>
                )}
              </div>
        ))}
      </div>

      {showAdd ? (
        <FormularioProducto
          className="add-item-form"
          item={newItem}
          setItem={setNewItem}
          bloqueada={unidadBloqueada}
          setBloqueada={setUnidadBloqueada}
          eligio={eligioProducto}
          setEligio={setEligioProducto}
          onSubmit={addItem}
          onCancel={cerrarAlta}
          submitLabel="Agregar"
          onEscanear={() => { setAvisoEscaner(null); setEscaneando('alta') }}
          avisoEscaner={avisoEscaner}
        />
      ) : (
        <button className="btn-add-item" onClick={() => setShowAdd(true)}>
          + Agregar producto
        </button>
      )}

      {escaneando && (
        <EscanerCodigo
          onDetectado={codigo => alDetectar(codigo, escaneando)}
          onCerrar={() => setEscaneando(false)}
        />
      )}

      <div className="basket-footer">
        <input
          className="add-input basket-nombre-input"
          placeholder="Nombre para guardar (ej: Casa, Trabajo…)"
          value={nombreCanasta}
          onChange={e => setNombreCanasta(e.target.value)}
        />
        <button className="btn-primary btn-save" onClick={handleSave} disabled={items.length === 0}>
          Guardar lista
        </button>
      </div>
    </div>
  )
}
