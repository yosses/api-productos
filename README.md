# API de productos

API REST en Node.js (Express) que gestiona productos usando tres bases de datos, cada una con un rol distinto, y que corre en contenedores Docker.

## Tecnologías

- Node.js y Express
- PostgreSQL: guarda los productos (fuente de verdad)
- MongoDB: registra eventos de la aplicación
- Redis: caché (patrón cache-aside) y canal de mensajes (pub/sub)
- Docker y Docker Compose
- Jest y Supertest para pruebas
- GitHub Actions para integración continua

## Cómo ejecutarla

Requisitos: Docker Desktop.

```bash
docker compose up --build
```

La API queda disponible en `http://localhost:3000`.

## Endpoints

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/health` | Estado de la API |
| POST | `/productos` | Crea un producto |
| GET | `/productos/all` | Lista todos los productos |
| GET | `/productos/:id` | Obtiene un producto (usa caché en Redis) |
| PUT | `/productos/:id` | Actualiza un producto e invalida el caché |
| DELETE | `/productos/:id` | Borra un producto y su caché |
| GET | `/eventos` | Lista los eventos guardados en MongoDB |

Ejemplo de cuerpo para crear un producto:

```json
{ "nombre": "Taladro", "precio": 29990 }
```

## Cómo funciona el caché

`GET /productos/:id` busca primero en Redis. Si el producto no está, lo lee de PostgreSQL y guarda una copia en Redis por 60 segundos. Al actualizar o borrar un producto se elimina esa copia.

## Pruebas

```bash
npm install
npm test
```

El pipeline de CI ejecuta las pruebas y construye la imagen de Docker en cada push.