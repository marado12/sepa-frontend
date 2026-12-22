import { useEffect, useRef, useState } from 'react'

/**
 * 22/12: escáner de código de barras con la cámara trasera.
 *
 * Usa @zxing/browser (y no el BarcodeDetector nativo) porque Safari en iPhone no
 * tiene BarcodeDetector. La librería se carga recién al abrir el escáner, así no
 * pesa en la primera carga de la app.
 *
 * Llama a `onDetectado(codigo)` una sola vez y apaga la cámara.
 */
export default function EscanerCodigo({ onDetectado, onCerrar }) {
  const videoRef = useRef(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let controles = null
    let cancelado = false

    ;(async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        const { DecodeHintType, BarcodeFormat } = await import('@zxing/library')
        const hints = new Map()
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
        ])
        const lector = new BrowserMultiFormatReader(hints)
        if (cancelado) return
        controles = await lector.decodeFromConstraints(
          { video: { facingMode: 'environment' } },
          videoRef.current,
          (resultado, _err, ctrl) => {
            if (resultado && !cancelado) {
              cancelado = true
              ctrl.stop()
              onDetectado(resultado.getText())
            }
          },
        )
        if (cancelado) controles.stop()
      } catch (e) {
        if (cancelado) return
        setError(
          e?.name === 'NotAllowedError'
            ? 'Necesito permiso para usar la cámara. Revisá los permisos del navegador.'
            : 'No pude abrir la cámara en este dispositivo.'
        )
      }
    })()

    return () => {
      cancelado = true
      if (controles) controles.stop()
    }
  }, [onDetectado])

  return (
    <div className="escaner-overlay" role="dialog" aria-label="Escanear código de barras">
      <div className="escaner-caja">
        {error ? (
          <p className="escaner-error">{error}</p>
        ) : (
          <>
            <video ref={videoRef} className="escaner-video" muted playsInline />
            <p className="escaner-ayuda">Apuntá al código de barras del producto</p>
          </>
        )}
        <button className="btn-secondary" type="button" onClick={onCerrar}>Cerrar</button>
      </div>
    </div>
  )
}
