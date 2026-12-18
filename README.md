# Rising Battle — Cliente BTC Competitive Edition

Versión 2.1.3 para Windows x64. Salas casuales, amigos, chat, duelos FT y ranked provisional.

El motor BTC 0.1.38.1 está incluido y permanece fijo. Instala tus propios datos desde una ISO competitiva y una memory compatible. Los paquetes no distribuyen datos de disco, memory, perfiles, credenciales ni registros personales.

Ajustes → Diagnósticos explica qué información técnica se envía para investigar los desyncs y muestra el estado del envío. Se capturan jugadores verificados por el servicio, personajes activos, número de traje, escenario y acciones/habilidades observadas. El envío filtra el contenido: no sube los TXT completos, chats, ISO ni memory. Solo el administrador autorizado puede leer los informes; retención de 14 días.

Ranked FT2 / 360 segundos / 2 personajes. Ambos clientes 2.1 pueden acordar continuar tras un desync coincidente, con el último marcador confirmado por ambos. Al completar el FT reanudado, el ganador obtiene Elo normal y +10 de juego limpio separado. El perdedor no pierde Elo y recibe +6 puntos de ranked, sin sumar el bono separado antiguo de +3. La reanudación necesita el servicio 2.1 activo.

Las nuevas versiones del Loader se descargan y verifican en segundo plano. Desde la 2.1.2, cuando la descarga está lista y dispone de una huella SHA-256 válida, el Launcher anuncia diez segundos y se actualiza y reinicia automáticamente al quedar libre. Espera mientras haya juego abierto, sala, búsqueda/set ranked u operaciones pendientes. La edición de administrador se actualiza por separado. No actualiza el motor automáticamente. Los launchers anteriores necesitan instalar esta versión una vez mediante su interfaz de actualización anterior.

Nueva temporada ranked activada el 18 de diciembre de 2026: clasificación nueva, 1000 puntos iniciales y estadísticas, abandonos y penalizaciones anteriores a cero. La temporada anterior queda archivada; se conservan perfiles y amigos. Las desconexiones nuevas se rigen por las reglas habituales.

Start permite saltar las intros y queda bloqueado en combate entre jugadores; contra CPU mantiene pausa. La selección conserva Personalizado 1/2/3 y bloquea Normal.

Consulta RELEASE-NOTES.md para cambios y límites de validación. Los metadatos y la última acción registrada no prueban por sí solos la causa de un desync.

Construcción pública: instala requirements-build.txt y ejecuta python -m PyInstaller --noconfirm --distpath dist-web --workpath build-web "build_gui/Competitive Web Client.spec".

La edición privada de administrador añade Reportes y una ventana integrada para el panel remoto protegido por Cloudflare Access. No incorpora secretos. Se distribuye por separado y no se reemplaza mediante el actualizador público.

En duelos de sala, ambos luchadores pueden continuar tras un desync coincidente con el último marcador confirmado. El aviso aparece en la sala y permite aceptar o cancelar; se mantiene la sala y su chat. Necesita ambos clientes 2.1.3 y el receptor actualizado. No concede puntos ni bonos de ranked.
