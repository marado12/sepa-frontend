/**
 * 22/12: insignias propias para súper y bancos.
 *
 * NO son los logos oficiales: son siglas sobre el color de cada marca, dibujadas
 * acá. Los logos de terceros tienen derechos de marca y usarlos necesita permiso
 * de cada empresa; una sigla con un color identifica sin copiar el logo.
 */

export const CADENAS = {
  'Jumbo':      { sigla: 'JUMBO', fondo: '#00843D', texto: '#fff' },
  'Disco':      { sigla: 'DISCO', fondo: '#E30613', texto: '#fff' },
  'Vea':        { sigla: 'VEA',   fondo: '#F7A800', texto: '#1a1a1a' },
  'Coto':       { sigla: 'COTO',  fondo: '#E8001B', texto: '#fff' },
  'Día':        { sigla: 'DÍA',   fondo: '#E3000F', texto: '#fff' },
  'Carrefour':  { sigla: 'CRF',   fondo: '#004B98', texto: '#fff' },
  'Chango Más': { sigla: 'CHANGO', fondo: '#FF6B00', texto: '#fff' },
}

export const BANCOS = {
  'Banco Nación':      { sigla: 'BNA',   fondo: '#003087', texto: '#fff' },
  'Banco Provincia':   { sigla: 'BPBA',  fondo: '#0071BC', texto: '#fff' },
  'Banco Galicia':     { sigla: 'GAL',   fondo: '#E35205', texto: '#fff' },
  'Banco Macro':       { sigla: 'MACRO', fondo: '#002F6C', texto: '#fff' },
  'BBVA':              { sigla: 'BBVA',  fondo: '#004481', texto: '#fff' },
  'Banco Santander':   { sigla: 'SANT',  fondo: '#EC0000', texto: '#fff' },
  'Banco Supervielle': { sigla: 'SUPV',  fondo: '#6B2D8B', texto: '#fff' },
  'Mercado Pago':      { sigla: 'MP',    fondo: '#00B1EA', texto: '#fff' },
  'Ualá':              { sigla: 'UALÁ',  fondo: '#3C3CFF', texto: '#fff' },
  'Personal Pay':      { sigla: 'PAY',   fondo: '#00C2A8', texto: '#fff' },
  'Naranja X':         { sigla: 'NX',    fondo: '#FF6200', texto: '#fff' },
  // 22/12: bancos sumados al catálogo (siglas propias, no logos)
  'ICBC':              { sigla: 'ICBC',  fondo: '#C4161C', texto: '#fff' },
  'Banco Ciudad':      { sigla: 'CDAD',  fondo: '#00A3E0', texto: '#fff' },
  'Banco Credicoop':   { sigla: 'CRED',  fondo: '#00843D', texto: '#fff' },
  'Banco Patagonia':   { sigla: 'PATA',  fondo: '#1D3C78', texto: '#fff' },
  'Carrefour Banco':   { sigla: 'CRF$',  fondo: '#004B98', texto: '#fff' },
  'MODO':              { sigla: 'MODO',  fondo: '#00855F', texto: '#fff' },
}

function siglaDe(nombre) {
  return (nombre || '?').replace(/^Banco\s+/i, '').slice(0, 4).toUpperCase()
}

function Insignia({ nombre, tabla, tam = 'sm', className = '' }) {
  const d = tabla[nombre] || { sigla: siglaDe(nombre), fondo: '#888', texto: '#fff' }
  return (
    <span
      className={`insignia insignia--${tam} ${className}`}
      style={{ background: d.fondo, color: d.texto }}
      title={nombre}
      aria-hidden="true"
    >
      {d.sigla}
    </span>
  )
}

/** Insignia de un supermercado. `tam`: 'xs' | 'sm' | 'lg'. */
export function CadenaInsignia({ cadena, tam = 'sm' }) {
  return <Insignia nombre={cadena} tabla={CADENAS} tam={tam} />
}

/** Insignia de un banco o billetera, por su id de /api/bancos. */
export function BancoInsignia({ bancoId, tam = 'lg' }) {
  return <Insignia nombre={bancoId} tabla={BANCOS} tam={tam} />
}
