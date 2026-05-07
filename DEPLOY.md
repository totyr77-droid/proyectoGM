# Despliegue de Portal GM

Esta app necesita hosting Node, no solo hosting estatico, porque usa API y SQLite.

Opcion simple: Render

1. Subir este proyecto a un repositorio de GitHub.
2. Crear un nuevo Web Service en Render.
3. Conectar el repositorio.
4. Usar estos valores:
   - Runtime: Node
   - Build Command: dejar vacio
   - Start Command: `npm start`
   - Node: 22
5. Para conservar usuarios al reiniciar el servidor, agregar un Persistent Disk montado en `/opt/render/project/src/data`.

La web queda disponible en la URL publica que Render entregue.
