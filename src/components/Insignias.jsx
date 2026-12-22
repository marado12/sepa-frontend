import { useState } from 'react'

/**
 * 22/12: insignias propias para súper y bancos.
 *
 * Súper (22/12, 5ta vuelta, decisión de Santiago): logo oficial, el ícono del sitio
 * de cada cadena, igual que los bancos. Si no carga, siglas sobre el color de la marca.
 *
 * Bancos (22/12, 4ta vuelta, decisión de Santiago): miniatura oficial de cada banco,
 * que es el ícono (favicon) de su propio sitio, pedido por dominio al servicio de
 * íconos de Google. No se guarda ninguna imagen en el repo. Si no carga, queda la
 * insignia con siglas. Son marcas de terceros: si la app se hace pública, revisar.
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
  'Banco Hipotecario': { sigla: 'HIPO',  fondo: '#F26F21', texto: '#fff' },
  'Banco Comafi':      { sigla: 'CMF',   fondo: '#006F5F', texto: '#fff' },
  'Tarjeta Cencosud':  { sigla: 'CENC',  fondo: '#0055A5', texto: '#fff' },
  'Brubank':           { sigla: 'BRU',   fondo: '#6C4BF4', texto: '#fff' },
}

// Sitio oficial de cada banco o billetera (su favicon es la miniatura). Revisado a mano
// el 22/12: ICBC, Credicoop y Personal Pay no publican ícono (Google da un globo
// genérico): usan el de su app (LOGOS_LOCALES). Para sumar uno, probá antes
// https://www.google.com/s2/favicons?domain=<dominio>&sz=64 en el navegador.
export const DOMINIOS_BANCOS = {
  'Banco Nación':      'bna.com.ar',
  'Banco Provincia':   'bancoprovincia.com.ar',
  'Banco Galicia':     'galicia.ar',
  'Banco Macro':       'macro.com.ar',
  'BBVA':              'bbva.com.ar',
  'Banco Santander':   'santander.com.ar',
  'Banco Supervielle': 'www.supervielle.com.ar',
  'Mercado Pago':      'mercadopago.com.ar',
  'Ualá':              'uala.com.ar',
  'Naranja X':         'naranjax.com',
  'Banco Ciudad':      'bancociudad.com.ar',
  'Banco Patagonia':   'www.bancopatagonia.com.ar',
  'Carrefour Banco':   'carrefourbanco.com.ar',
  'MODO':              'modo.com.ar',
  'Banco Comafi':      'www.comafi.com.ar',
}

// 22/12 (5ta vuelta): los que no publican ícono en su sitio usan el ícono oficial de su
// app (App Store), guardado en public/logos/bancos a 96 px. Le ganan al de dominio.
// Tarjeta Cencosud sigue con siglas.
export const LOGOS_LOCALES = {
  'ICBC':              '/logos/bancos/icbc.png',
  'Banco Credicoop':   '/logos/bancos/credicoop.png',
  'Personal Pay':      '/logos/bancos/personal-pay.png',
  'Banco Hipotecario': '/logos/bancos/hipotecario.png',
  'Brubank':           '/logos/bancos/brubank.png',
}

const urlLogo = dominio => `https://www.google.com/s2/favicons?domain=${dominio}&sz=64`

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
// Sitio de cada cadena (el mismo que usa la fuente de precios). Revisado el 22/12: las
// siete devuelven su ícono.
export const DOMINIOS_CADENAS = {
  'Jumbo':      'www.jumbo.com.ar',
  'Disco':      'www.disco.com.ar',
  'Vea':        'www.vea.com.ar',
  'Coto':       'www.coto.com.ar',
  'Día':        'diaonline.supermercadosdia.com.ar',
  'Carrefour':  'www.carrefour.com.ar',
  'Chango Más': 'www.masonline.com.ar',
}

export function CadenaInsignia({ cadena, tam = 'sm' }) {
  const [fallo, setFallo] = useState(false)
  const dominio = DOMINIOS_CADENAS[cadena]
  if (!dominio || fallo) return <Insignia nombre={cadena} tabla={CADENAS} tam={tam} />
  return (
    <img
      className={`banco-logo banco-logo--${tam}`}
      src={urlLogo(dominio)}
      alt=""
      title={cadena}
      referrerPolicy="no-referrer"
      onError={() => setFallo(true)}
    />
  )
}

/** Logo de un banco o billetera, por su id de /api/bancos. Sin logo, la insignia con siglas. */
export function BancoInsignia({ bancoId, tam = 'lg' }) {
  const [fallo, setFallo] = useState(false)
  const local = LOGOS_LOCALES[bancoId]
  const dominio = DOMINIOS_BANCOS[bancoId]
  if ((!local && !dominio) || fallo) return <Insignia nombre={bancoId} tabla={BANCOS} tam={tam} />
  return (
    <img
      className={`banco-logo banco-logo--${tam}`}
      src={local || urlLogo(dominio)}
      alt=""
      title={bancoId}
      referrerPolicy="no-referrer"
      onError={() => setFallo(true)}
    />
  )
}
