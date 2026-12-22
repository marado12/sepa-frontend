/**
 * Política de privacidad (22/12). Texto corto y simple, basado en lo que la app hace
 * de verdad (ver la nota en docs/DECISIONES.md del backend). Si cambia lo que se
 * guarda o a quién se manda, actualizar este texto y la fecha.
 *
 * Se abre desde el pie del inicio o con el link directo .../#privacidad
 */

// Cambiar por el mail de contacto real antes de compartir la app.
const MAIL_CONTACTO = '[PONER TU MAIL ACÁ]'
const ACTUALIZADA = '22 de diciembre de 2026'

export default function PrivacidadScreen({ onBack }) {
  return (
    <div className="basket-screen privacidad-screen">
      <div className="basket-topbar">
        <button className="back-btn" onClick={onBack}>← Volver</button>
        <h2 className="basket-title">Privacidad</h2>
        <span />
      </div>

      <div className="privacidad-texto">
        <p>
          El Supercomparador compara precios de supermercados cerca tuyo. No tiene cuentas
          ni registro: no te pedimos nombre, mail ni teléfono. Acá te contamos qué datos usa
          y para qué.
        </p>

        <h3>Tu ubicación</h3>
        <p>
          La pedimos solo cuando tocás comparar, y solo para encontrar los súper que tenés
          cerca. Se manda a nuestro servidor para hacer la búsqueda y no la guardamos.
          Si no la querés compartir, el navegador te deja decir que no.
        </p>

        <h3>Tu lista y tus bancos</h3>
        <p>
          La lista, las últimas listas que comparaste y los bancos que elegís quedan guardados
          en tu celular o compu (en el navegador), no en nuestro servidor. Cuando comparás,
          la lista y los bancos se mandan al servidor para hacer la cuenta, y no se guardan.
        </p>

        <h3>El escáner</h3>
        <p>
          Usa la cámara solo mientras está abierto, y la imagen se procesa en tu celular.
          Al servidor llega únicamente el número del código de barras, para buscar el producto.
        </p>

        <h3>Lo que buscás</h3>
        <p>
          Lo que escribís en el buscador y los códigos que escaneás llegan al servidor para
          buscar el producto. Para traer los precios, el servidor consulta los sitios de las
          cadenas con el nombre del producto, nunca con datos tuyos. El servidor anota cada
          pedido en un registro técnico (con la dirección IP y lo buscado), que el proveedor
          guarda por un tiempo limitado y usamos solo para arreglar errores y frenar abusos.
        </p>

        <h3>Estadísticas de uso</h3>
        <p>
          Para saber cuánta gente usa la app y qué funciones sirven, usamos PostHog, con
          servidores en la Unión Europea. Es anónimo: no usa cookies, no graba la pantalla y
          no sabe quién sos. Guarda en tu navegador un número al azar y registra cosas como
          qué pantallas abrís, qué buscás (recortado y sin números largos) y si comparaste.
          Nunca le mandamos tu ubicación ni tu lista. PostHog ve tu IP, y de ahí saca la
          ciudad aproximada. Si tu navegador tiene activado "No rastrear", no se manda nada.
        </p>

        <h3>Logos</h3>
        <p>
          Los logos de bancos y súper se piden al servicio de íconos de Google, así que Google
          ve tu IP cuando se cargan.
        </p>

        <h3>Compartir</h3>
        <p>
          Si compartís un resultado, el link lleva tu lista adentro: la ve quien lo reciba.
        </p>

        <h3>Quién más interviene</h3>
        <p>
          La app está en Vercel (el sitio) y Render (el servidor, en Estados Unidos). Los dos
          guardan registros técnicos de las visitas, como cualquier sitio web. No vendemos ni
          compartimos tus datos con nadie más, y no mostramos publicidad.
        </p>

        <h3>Cómo borrar tus datos</h3>
        <p>
          Lo que queda en tu celular se borra borrando los datos del sitio en la configuración
          del navegador. Eso también borra el número al azar de las estadísticas. Tus bancos
          también se pueden borrar desde la app.
        </p>

        <h3>Contacto</h3>
        <p>
          Para cualquier pregunta, o para pedir que veamos o borremos un dato tuyo, escribinos
          a {MAIL_CONTACTO}. En Argentina, la Agencia de Acceso a la Información Pública es el
          organismo que controla la Ley 25.326 de Protección de Datos Personales y recibe
          reclamos si no te respondemos.
        </p>

        <p className="privacidad-fecha">Actualizada el {ACTUALIZADA}.</p>
      </div>
    </div>
  )
}
