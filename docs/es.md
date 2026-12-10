# Fil Bleu Tours

Próximas salidas de tranvía y autobús en Tours (Fil Bleu)

Siga en Gladys las paradas de la red **Fil Bleu** (Tours, Francia): minutos hasta el próximo tranvía o autobús, en un panel, en sus escenas o por voz. Los datos son los datos abiertos públicos del Syndicat des mobilités de Touraine (horarios GTFS y flujo en tiempo real): sin cuenta ni clave de API. La integración funciona por Internet (nube) y solo para la red Fil Bleu.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Fil Bleu Tours** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

- **Paradas**: los nombres de las paradas a seguir, separados por comas (por ejemplo `Jean Jaurès, Gare de Tours`). Los acentos y las mayúsculas no importan; se prefiere un nombre exacto, si no, la parada cuyo nombre contiene el texto. Se crea un dispositivo por parada, con todos sus andenes y direcciones.
- **Líneas** (opcional): conservar solo algunas líneas, por ejemplo `A, 5`. Vacío significa todas las líneas.
- **Umbral de aviso**: minutos antes de la llegada a partir de los cuales se dispara el activador _Salida inminente_ (5 por defecto).

Guarde y use **Probar la conexión**: enumera las paradas encontradas y las que no coinciden con nada. Los horarios (unos 9 MB) se descargan en el primer arranque y se conservan un día en los datos de la integración.

## Uso

Cada parada es un dispositivo con tres valores, actualizados cada minuto:

- **Próxima salida en** y **Siguiente salida en**: minutos (se guarda el historial). Sin salidas próximas conservan su último valor.
- **Próxima salida**: texto como `A → Vaucanson (3 min)` o `No departure`.

## Escenas y paneles

- **Activador «Salida inminente»**: se dispara una vez por vehículo cuando está a _umbral de aviso_ minutos o menos de una parada seguida. Filtros: parada y línea. Variables: `station`, `line`, `destination`, `minutes`.
- **Acción «Obtener las próximas salidas»**: lee las salidas de una parada (opcionalmente limitadas a algunas líneas) y devuelve `found`, `next_minutes`, `next_line`, `next_destination`, `following_minutes` (`-1` si no hay) y `summary`, para las acciones siguientes de la escena, por ejemplo un mensaje de voz.
- **Widget «Próximas salidas»**: una tarjeta de panel con los próximos vehículos de sus paradas y una insignia de minutos (roja a 2 min o menos, naranja hasta 5), y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-fil-bleu-tours/issues).
