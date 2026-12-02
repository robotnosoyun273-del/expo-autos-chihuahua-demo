# 🚗 Demo — Expo Autos Chihuahua

Demo de prospección (nicho `lotes-autos`) generada desde `lotes-autos/plantilla/`.
**Abrir con doble clic:** `index.html` (sitio) y `admin.html` (panel). En Vercel el panel queda en `/admin`.

## Identidad real (fuente: página de Facebook "Expoautos Chihuahua", foto de perfil = tarjeta de presentación)
- **Logo:** recorte del logotipo oficial "EXPOAUTOS · VENTA DE AUTOS SEMINUEVOS" procesado con transparencia:
  `images/logo-horizontal.png` (fondo claro), `images/logo-horizontal-white.png` (fondo oscuro), `images/logo-icon.png` (favicon).
- **Tipografías:** logotipo en sans geométrica black → **Montserrat 800/900**; textos de la tarjeta → **Open Sans**.
- **Paleta muestreada del logo:** negro `#0B0B0B`, rojo óxido de la estructura del lote (foto de Google Maps) `#943E2F` (hover `#733025`), rojo óxido claro `#D97462` para resaltar sobre negro, blanco.

## Datos de contacto reales
| Campo | Valor | Fuente |
|---|---|---|
| Dirección | Blvd. Díaz Ordaz #102 esq. Av. Juárez, Zona Centro, Chihuahua | Facebook (la tarjeta dice #100) |
| WhatsApp / Cel. | (614) 178-0055 · `526141780055` | Enlace del cliente + tarjeta |
| Tel. | (614) 416-1603 | Tarjeta |
| Correo | expoautos1810@hotmail.com | Tarjeta |
| Descripción | "Venta de autos seminuevos, financiamiento a partir del 2014" | Facebook |

> Facebook muestra además el teléfono 614 178 0040; se dejó el 178-0055 porque es el WhatsApp que mandó el usuario.

## Inventario
- **Real:** Kia Soul 2019 blanco con 5 fotos del lote (publicación del 27/abr/2024). Precio y km estimados.
- **Representativo (13 unidades):** pickups, SUVs, sedanes y deportivos con fotos de Unsplash/Wikimedia, a reemplazar desde `/admin` con su inventario actual.
- Testimonios marcados como "Testimonio de ejemplo". Horarios supuestos.

## Ajustes CSS solo en este demo (la plantilla tiene el mismo bug)
- `.vd-top-grid` usa `minmax(0, …)` para que el modal no se desborde con 5+ fotos ni en móvil.
- `.vd-secondary-ctas` apila los botones cuando no caben.
- Colores pizarra fijos del CSS cambiados al negro de la marca.

## Créditos de fotografías
- Facebook de Expoautos Chihuahua: logo y fotos del Kia Soul.
- Unsplash (Licencia Unsplash): hero-1/2/3, tacoma, expedition, crv, rav4, camry, mustang, camaro, polo.
- Wikimedia Commons (CC BY-SA): f150-lariat, ram-1500-laramie, silverado-lt, ranger-xlt, grand-cherokee.
