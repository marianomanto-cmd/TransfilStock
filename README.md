# TransfilStock, demo

Un sistema de stock para un taller metalúrgico, armado para probarlo entero y mostrar cómo funcionaría: ingresos con remito o factura, entregas a cada orden de compra, conteos, valor del stock y costo de materiales de cada máquina.

**[Abrir la demo](https://transfilstock.vercel.app)**

## Qué tener en cuenta

- **Todos los datos son inventados**: artículos, precios, personas, clientes y proveedores.
- No hay usuarios ni contraseñas. Al entrar se elige un puesto (pañol y compras, taller e ingeniería, administración o dirección) y se ve lo que ese puesto puede ver y hacer.
- Cada visitante trabaja sobre su propia copia, guardada en su navegador. Se puede empezar de nuevo cuando se quiera.
- La lectura de remitos y facturas está simulada, y no hay conexión con ningún otro sistema.

Conviene empezar por **Qué probar**, en el menú: son quince pruebas cortas, repartidas por puesto.

## Cómo está hecho

Next.js y TypeScript, sin servidor ni base de datos. Los datos de arranque se generan en el navegador y cada cosa que hace el visitante se vuelve a pasar por el mismo motor al abrir.

| Carpeta | Qué hay |
| --- | --- |
| `lib/catalogo` | Las familias de artículos y las reglas para armar cada código |
| `lib/motor` | Las reglas del stock: operaciones, permisos, costo promedio, cierre de mes |
| `lib/demo` | Los datos inventados y el recorrido |
| `lib/estado` | Lo que guarda el navegador, la navegación y el trabajo sin señal |
| `pantallas`, `components` | La interfaz |
| `pruebas` | Las pruebas del motor, de los datos y del guardado |

Las reglas que el motor no deja romper:

- El stock no se edita: cada cambio es un movimiento nuevo, y lo que se corrige queda anotado.
- La misma carga no entra dos veces, aunque se mande de nuevo.
- La existencia de cada artículo es siempre la suma de sus movimientos, y su valor también.
- El costo de lo que llega sin factura es provisorio. Cuando la factura se cruza, la diferencia se reparte entre lo que queda en el estante y lo que ya se consumió en cada orden.

## Para correrlo

Hace falta Node 22 o más nuevo, y pnpm.

```bash
pnpm install
pnpm dev
```

`pnpm test` corre las pruebas, `pnpm tipos` revisa los tipos y `pnpm lint` el estilo del código. En Vercel, la versión nueva se publica solo si las pruebas pasan.

El lector de códigos QR es [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) (Apache 2.0), compilado por [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT).
