import { useCallback, useState } from 'react'
import EscanerCodigo from './EscanerCodigo'
import { API } from '../useCacheStatus'
import { CadenaInsignia } from './Insignias'
import { iconoProducto } from '../iconoProducto'
import { registrar } from '../metricas'

/**
 * 22/12: "Escanear un producto" desde el inicio.
 *
 * Antes el escáner estaba dentro del alta de la lista y molestaba. Ahora se escanea
 * un producto suelto, se ve su precio online en cada súper y, si querés, se agrega
 * a la lista. Los precios son los de las webs de las cadenas (no de una sucursal).
 */
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR')

export default function EscanearProducto({ onAgregar, onCerrar }) {
  // escaneando | buscando | resultado | error
  const [estado, setEstado] = useState('escaneando')
  const [producto, setProducto] = useState(null)
  const [error, setError] = useState(null)
  const [agregado, setAgregado] = useState(false)

  const alDetectar = useCallback(async (codigo) => {
    setEstado('buscando')
    try {
      const r = await fetch(`${API}/api/producto-por-ean?ean=${encodeURIComponent(codigo)}`)
      if (!r.ok) {
        registrar('escaneo', { resultado: 'no_encontrado' })
        setError('No encontré ese código en los supermercados online.')
        setEstado('error')
        return
      }
      const p = await r.json()
      registrar('escaneo', { resultado: 'encontrado', n_super: (p.precios || []).length })
      setProducto(p)
      setAgregado(false)
      setEstado('resultado')
    } catch {
      registrar('escaneo', { resultado: 'error_red' })
      setError('No pude buscar el código. Revisá la conexión y probá de nuevo.')
      setEstado('error')
    }
  }, [])

  const otraVez = () => { setError(null); setProducto(null); setEstado('escaneando') }

  const agregar = () => {
    onAgregar({
      nombre: producto.nombre,
      cantidad: 1,
      unidad: 'unidad',
      categoria: 'Otro',
      marcas_aceptadas: producto.marca ? [producto.marca] : [],
      ean: producto.ean,
      palabras_clave: [producto.nombre.toLowerCase()],
      cantidad_texto: '',
    })
    setAgregado(true)
  }

  if (estado === 'escaneando') {
    return <EscanerCodigo onDetectado={alDetectar} onCerrar={onCerrar} />
  }

  const precios = producto?.precios || []
  const masBarato = precios[0]?.precio

  return (
    <div className="escaner-overlay" role="dialog" aria-label="Producto escaneado">
      <div className="producto-escaneado">
        {estado === 'buscando' && <p className="producto-escaneado-msg">Buscando el producto…</p>}

        {estado === 'error' && (
          <>
            <p className="producto-escaneado-msg">{error}</p>
            <button className="btn-primary" onClick={otraVez}>📷 Escanear de nuevo</button>
          </>
        )}

        {estado === 'resultado' && producto && (
          <>
            <div className="producto-escaneado-cabecera">
              <span className="producto-escaneado-icono" aria-hidden="true">{iconoProducto(producto.nombre)}</span>
              <div>
                <p className="producto-escaneado-nombre">{producto.nombre}</p>
                {producto.marca && <p className="producto-escaneado-marca">{producto.marca}</p>}
              </div>
            </div>

            {precios.length > 0 ? (
              <ul className="producto-escaneado-precios">
                {precios.map(p => (
                  <li key={p.cadena} className={p.precio === masBarato ? 'es-mas-barato' : ''}>
                    <CadenaInsignia cadena={p.cadena} tam="sm" />
                    <span className="pe-cadena">{p.cadena}</span>
                    <span className="pe-precio">
                      {p.precio_lista && <s className="pe-lista">{pesos(p.precio_lista)}</s>}
                      {pesos(p.precio)}{p.unidad_medida === 'kg' ? '/kg' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="producto-escaneado-msg">
                Está en {(producto.cadenas || []).join(', ')}, pero no pude leer los precios.
              </p>
            )}
            <p className="producto-escaneado-nota">Precios de las webs de cada súper. En el local pueden variar.</p>

            {agregado ? (
              <p className="producto-escaneado-ok">✓ Agregado a tu lista</p>
            ) : (
              <button className="btn-primary" onClick={agregar}>+ Agregar a mi lista</button>
            )}
            <button className="btn-secondary" onClick={otraVez}>📷 Escanear otro</button>
          </>
        )}

        <button className="btn-ghost producto-escaneado-cerrar" onClick={onCerrar}>Cerrar</button>
      </div>
    </div>
  )
}
