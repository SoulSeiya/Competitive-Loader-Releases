# Rising Battle 2.1.3 — Continuar el FT desde la sala

- Los duelos de sala pueden reanudarse tras un desync coincidente de ambos luchadores. El aviso aparece automáticamente y los botones también quedan en la sala.
- Ambos deben aceptar en 120 segundos. La conexión del combate se renueva y se vuelve a selección con el marcador confirmado; la sala, sus miembros y el chat permanecen abiertos.
- Admite FT1 a FT5. Si rechazan, caduca o faltan pruebas coincidentes, el duelo queda sin ganador y la sala sigue disponible. La pelea interrumpida no suma una victoria.
- Esta continuación casual no aplica puntos ni bonos de ranked. La reanudación ranked conserva sus reglas anteriores.
- Requiere que ambos luchadores usen 2.1.3 y que el servicio de salas admita la función. No activa un sistema nuevo de brackets ni espectador.
- Motor fijo 0.1.38.1 y CSS aprobado conservados. La temporada y los puntos existentes no se reinician.

Validación: pruebas locales del servicio con SQLite, del cliente, del marcador nativo y de enlace con el motor fijo. La confirmación en una partida real entre dos PCs queda pendiente.

---

# Rising Battle 2.1.2 — Nueva temporada y actualización automática

- **Nueva temporada ranked:** comienza en 1000 puntos, con estadísticas a cero y sin abandonos ni penalizaciones heredados. Activada en el servicio el 18 de diciembre de 2026. La temporada anterior queda archivada; se conservan perfiles y amigos. No elimina las penalizaciones por abandonos futuros.
- **Actualización automática del Launcher:** descarga y verifica la nueva versión en segundo plano. Si dispone de la huella SHA-256, anuncia diez segundos y la instala al quedar libre, reiniciando el cliente. Espera si hay juego, sala, búsqueda ranked, set u operación pendiente. El motor BTC no se actualiza. La edición Admin usa su paquete separado.
- **Qué se envía:** un informe técnico filtrado con jugadores, personajes, trajes, escenario, acciones/habilidades registradas, versiones, huellas de datos y estado de red. No se suben los archivos TXT completos, chats, ISO ni memory. Solo el administrador autorizado puede consultar los reportes y se conservan 14 días en el servicio. Si falla la conexión, el cliente reintenta en segundo plano.
- **Se mantiene la continuación ranked tras desync:** ambos deben aceptar, conserva el marcador confirmado y vuelve a selección mediante una conexión nueva. Al completar el FT reanudado, el ganador recibe Elo normal y +10 de juego limpio separado; el perdedor no pierde Elo y recibe +6 puntos ranked. Se aplica una sola vez y no cubre abandonos. No se incorpora a los duelos casuales.
- Se conservan FT2 / 360 segundos / 2 personajes, motor BTC fijo 0.1.38.1, datos modificados y CSS aprobado. Start sigue permitiendo saltar las intros y queda bloqueado en combate entre jugadores; contra CPU mantiene la pausa. Personalizado 1/2/3 continúa disponible y Normal bloqueado.

**Para quienes usan una versión anterior:** deben instalar esta actualización una vez mediante su actualizador actual. La instalación automática se aplica desde la 2.1.2; los clientes antiguos conservan su actualizador hasta instalarla.

**Validación:** 184 pruebas Python ejecutadas, 172 correctas y 12 omitidas en el entorno local; pruebas locales del servicio con SQLite y arranque del EXE en Windows. La interfaz se comprobó sin errores visuales y con el CSS aprobado idéntico. La temporada está activada y su clasificación vacía se comprobó en el servicio real. Aún falta probar la actualización completa entre dos versiones publicadas y una partida real entre dos PCs con esta versión. Los metadatos cercanos a un desync ayudan a acotar el fallo, pero no prueban su causa.

Las notas siguientes describen versiones anteriores: sus opciones y reglas quedan sustituidas donde la 2.1.2 indique un cambio.

---

# Rising Battle 2.1.1 — Puntos al completar una ranked reanudada

- Al completar el FT reanudado después de un desync confirmado por ambos, el perdedor no pierde Elo y recibe +6 puntos de ranked. Sustituye la pérdida normal y el bono separado de +3 de 2.1.0.
- El ganador conserva sus puntos Elo normales y el bono separado de +10 de juego limpio.
- Se aplica una sola vez. Los abandonos y las desconexiones sin resultado confirmado no conceden esta protección; una ranked normal conserva su cálculo anterior.
- La pantalla de continuación consulta la regla activa del servidor para explicar correctamente el resultado.
- No modifica resultados anteriores, reinicia puntos ni cambia las reglas FT2 / 360 s / 2 personajes. Motor BTC fijo 0.1.38.1, datos BTC y CSS conservados.

Prueba de regresión: falla con 2.1.0 (988 en vez de 1006 al perder una revancha completada partiendo de 1000) y pasa con el ajuste. La prueba de servicio usa SQLite local; falta validación en una nueva ranked humana entre dos PCs.

Requiere activar el ajuste en el servicio. No incluye ISO, memory, perfiles, credenciales ni registros personales.

---

# Rising Battle 2.1.0 — Diagnósticos y continuidad ranked

- El informe automático de desync reúne jugadores, personajes activos, número de traje, escenario inicial/actual y habilidades observadas cerca de la primera divergencia. Solo envía datos técnicos filtrados; no los TXT completos, ISO, memory ni perfiles. Puedes desactivarlo en Ajustes.
- Si ambos equipos confirman el mismo desync, pueden aceptar continuar la ranked con el último marcador confirmado por ambos. La pelea interrumpida no suma una victoria. Se abre una conexión nueva y se vuelve a seleccionar personajes. No restaura una pelea a mitad de un ataque.
- Al completar el FT reanudado se aplica Elo normal una sola vez y un bono separado de juego limpio: +10 al ganador y +3 al perdedor. Este bono no sube Elo. No se concede por salir, rechazar, agotar el plazo ni abandonar.
- Ambos deben usar esta versión. Hay 120 segundos para aceptar y un máximo de tres reanudaciones; los casos sin prueba coincidente quedan sin puntos. Los clientes anteriores conservan su comportamiento sin reanudación.
- Las próximas versiones del Loader se descargan y verifican en segundo plano. El botón principal muestra «Actualizar Loader»; la instalación y el reinicio requieren pulsarlo con el juego cerrado y sin ranked activa. El motor no se actualiza automáticamente.
- Conserva el motor BTC 0.1.38.1, los datos modificados, conjuntos personalizados, pausa contra CPU e intros saltables. Reglas ranked: FT2 / 360 s / 2 personajes.

Los datos cercanos al desync orientan la investigación: no demuestran que la última habilidad, el personaje o el mapa lo hayan causado.

Validación: pruebas automatizadas del registro, simulaciones de dos clientes contra SQLite y comprobación del render Windows. La continuación tras desync y el bono requieren todavía prueba humana en dos PCs; no se presentan como verificados en una partida real nueva.

No incluye ISO, memory, cuentas, credenciales ni registros de jugadores. No reinicia la clasificación ni añade torneos o espectador.
