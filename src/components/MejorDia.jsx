import { useState } from 'react'
import { CadenaInsignia } from './Insignias'

const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

function fmt(n) {
  return '$' + Math.round(n).toLocaleString('es-AR')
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
 */
export default function MejorDia({ mejorDia, tieneBancos, onElegirBancos, abiertoAlInicio = false }) {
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
        <div className="mejor-dia-caja">
          <p className="mejor-dia-titulo">
            {mejorDia.mejor.en_dias === 0 || !(mejorDia.ahorro_vs_hoy > 0)
              ? <>Hoy ya es el mejor día: <strong>{mejorDia.mejor.cadena}</strong>, {fmt(mejorDia.mejor.total_final)}.</>
              : <>Te conviene ir el <strong>{nombreDia(mejorDia.mejor)}</strong> a <strong>{mejorDia.mejor.cadena}</strong>:
                  {' '}{fmt(mejorDia.mejor.total_final)}, {fmt(mejorDia.ahorro_vs_hoy)} menos que hoy.</>}
          </p>
          <ul className="mejor-dia-lista">
            {mejorDia.dias.map(f => (
              <li key={f.en_dias}
                  className={`mejor-dia-fila${f.en_dias === mejorDia.mejor.en_dias ? ' mejor-dia-fila-top' : ''}`}>
                <span className="mejor-dia-nombre">{nombreDia(f)}</span>
                {f.cadena ? (
                  <>
                    <span className="mejor-dia-cadena"><CadenaInsignia cadena={f.cadena} tam="xs" /> {f.cadena}</span>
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

/**
 * 22/12 (4ta vuelta): con "Cualquier día" el backend compara el día que más conviene
 * (`dia_elegido`). Este aviso va arriba de los resultados para que se lea primero.
 */
export function DiaElegido({ results, tieneBancos, onElegirBancos }) {
  if (!results?.cualquier_dia) return null
  const e = results.dia_elegido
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
        Hoy ya es el mejor día: <strong>{e.cadena}</strong>, {fmt(e.total_final)}.
      </div>
    )
  }
  return (
    <div className="dia-elegido">
      Te conviene ir el <strong>{nombreDia(e)}</strong>: en <strong>{e.cadena}</strong> tu lista
      sale {fmt(e.total_final)}, {fmt(e.ahorro_vs_hoy)} menos que hoy. Los resultados de abajo son para ese día.
    </div>
  )
}
