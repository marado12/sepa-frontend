import { useState } from 'react'
import { CadenaInsignia } from './Insignias'

const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

function fmt(n) {
  return '$' + Math.round(n).toLocaleString('es-AR')
}

// 22/12 (5ta vuelta): un día puede ser "Vea + Día" (compra repartida).
function cadenasDe(f) {
  return f.cadenas?.length ? f.cadenas : (f.cadena ? [f.cadena] : [])
}

function dondeTexto(f) {
  const c = cadenasDe(f)
  return c.length > 1 ? c.slice(0, -1).join(', ') + ' y ' + c[c.length - 1] : c[0]
}

/** Qué comprar en cada súper cuando conviene repartir, y cuánto saldría en uno solo. */
function Reparto({ fila }) {
  if (!fila?.partes || fila.partes.length < 2) return null
  return (
    <div className="mejor-dia-reparto">
      {fila.partes.map(p => (
        <p key={p.cadena}>
          <CadenaInsignia cadena={p.cadena} tam="xs" /> <strong>{p.cadena}</strong>
          {' '}({fmt(p.total_final)}{p.reintegro > 0 && p.mejor_promo ? ` con ${p.mejor_promo}` : ''}):
          {' '}{p.productos.join(', ')}
        </p>
      ))}
      {fila.un_super && (
        <p className="mejor-dia-nota">
          Todo en {fila.un_super.cadena} saldría {fmt(fila.un_super.total_final)}
          {' '}({fmt(fila.un_super.total_final - fila.total_final)} más).
        </p>
      )}
    </div>
  )
}

function nombreDia(f) {
  if (f.en_dias === 0) return 'Hoy'
  if (f.en_dias === 1) return 'Mañana'
  return `${NOMBRES[f.dia]} ${f.fecha}`
}

/**
 * 22/12: "Buscar el mejor día de la semana".
 *
 * El backend ya lo calcula en la misma consulta (`mejor_dia`), con los precios de
 * hoy y las promos de cada uno de los próximos 7 días. Acá queda detrás de un
 * botón para no sumar ruido a la pantalla de resultados.
 *
 * 22/12 (5ta vuelta): cada día es la compra más barata posible mirando todos los
 * súper, en uno solo o repartida en dos (el backend reparte solo si ahorra $1.000 o más).
 */
export default function MejorDia({ mejorDia, tieneBancos, onElegirBancos, abiertoAlInicio = false, diaElegido = false }) {
  const [abierto, setAbierto] = useState(abiertoAlInicio)

  return (
    <div className="mejor-dia">
      {!abierto ? (
        <button className="btn-secondary mejor-dia-btn" onClick={() => setAbierto(true)}>
          📅 Buscar el mejor día de la semana
        </button>
      ) : !tieneBancos ? (
        <div className="mejor-dia-caja">
          <p>Para buscar el mejor día necesito saber con qué bancos pagás.</p>
          <button className="btn-secondary" onClick={onElegirBancos}>Elegir mis bancos</button>
        </div>
      ) : !mejorDia ? (
        <div className="mejor-dia-caja">
          <p>
            No encontré un día mejor: o tus bancos no tienen promos esta semana en estos
            súper, o ningún súper tiene todos los productos de tu lista para comparar.
          </p>
        </div>
      ) : (
        <div className={`mejor-dia-caja${diaElegido ? ' mejor-dia-caja-elegido' : ''}`}>
          <p className="mejor-dia-titulo">
            {mejorDia.mejor.en_dias === 0 || !(mejorDia.ahorro_vs_hoy > 0)
              ? <>Hoy ya es el mejor día: <strong>{dondeTexto(mejorDia.mejor)}</strong>, {fmt(mejorDia.mejor.total_final)}.</>
              : <>Te conviene ir el <strong>{nombreDia(mejorDia.mejor)}</strong> a <strong>{dondeTexto(mejorDia.mejor)}</strong>:
                  {' '}{fmt(mejorDia.mejor.total_final)}, {fmt(mejorDia.ahorro_vs_hoy)} menos que hoy.
                  {diaElegido && <> Los resultados de abajo son para ese día.</>}</>}
          </p>
          <Reparto fila={mejorDia.mejor} />
          <ul className="mejor-dia-lista">
            {mejorDia.dias.map(f => (
              <li key={f.en_dias}
                  className={`mejor-dia-fila${f.en_dias === mejorDia.mejor.en_dias ? ' mejor-dia-fila-top' : ''}`}>
                <span className="mejor-dia-nombre">{nombreDia(f)}</span>
                {f.cadena ? (
                  <>
                    <span className="mejor-dia-cadena">
                      {cadenasDe(f).map(c => <CadenaInsignia key={c} cadena={c} tam="xs" />)} {f.cadena}
                    </span>
                    <span className="mejor-dia-total">
                      {fmt(f.total_final)}
                      {f.reintegro > 0 && <span className="mejor-dia-promo"> con {f.mejor_promo}</span>}
                    </span>
                  </>
                ) : <span className="mejor-dia-cadena">{f.cerrado ? `Cerrado (${f.cerrado})` : 'Sin datos'}</span>}
              </li>
            ))}
          </ul>
          <p className="mejor-dia-nota">
            Mira todos los súper cerca tuyo, en uno solo o repartiendo la compra en dos.
            Con los precios de hoy. Las promos pueden cambiar.
            {mejorDia.dias.some(f => f.sin_promos_cargadas) && (
              <> Desde el {mejorDia.dias.find(f => f.sin_promos_cargadas).fecha} todavía no tenemos
                las promos de los bancos cargadas, así que esos días van sin descuento.</>
            )}
          </p>
        </div>
      )}
    </div>
  )
}

/** Con "Cualquier día" y un día elegido, todo va en una sola tarjeta (la de MejorDia). */
export function diaUnificado(results, tieneBancos) {
  return !!(results?.cualquier_dia && results.dia_elegido && results.mejor_dia && tieneBancos)
}

/**
 * 22/12 (4ta vuelta): con "Cualquier día" el backend compara el día que más conviene
 * (`dia_elegido`). Este aviso va arriba de los resultados para que se lea primero.
 */
export function DiaElegido({ results, tieneBancos, onElegirBancos }) {
  if (!results?.cualquier_dia) return null
  const e = results.dia_elegido
  // 22/12 (6ta vuelta): si hay día elegido, la tarjeta de MejorDia ya dice lo mismo
  // (y más). Mostrar las dos repetía título y reparto. Ver `diaUnificado`.
  if (diaUnificado(results, tieneBancos)) return null
  if (!e) {
    return (
      <div className="dia-elegido">
        {tieneBancos
          ? <>Con tus bancos esta semana da lo mismo el día, así que comparamos hoy.</>
          : <>Para saber qué día te conviene necesito tus bancos.{' '}
              <button className="mis-bancos-link" onClick={onElegirBancos}>Elegir mis bancos</button></>}
      </div>
    )
  }
  if (e.en_dias === 0 || !(e.ahorro_vs_hoy > 0)) {
    return (
      <div className="dia-elegido">
        Hoy ya es el mejor día: <strong>{dondeTexto(e)}</strong>, {fmt(e.total_final)}.
        <Reparto fila={e} />
      </div>
    )
  }
  return (
    <div className="dia-elegido">
      Te conviene ir el <strong>{nombreDia(e)}</strong>: en <strong>{dondeTexto(e)}</strong> tu lista
      sale {fmt(e.total_final)}, {fmt(e.ahorro_vs_hoy)} menos que hoy. Los resultados de abajo son para ese día.
      <Reparto fila={e} />
    </div>
  )
}
