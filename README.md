# Balanceador Lab

Sistema Node.js + Express con login, CRUD de productos y Nginx balanceando 3 backends.

## Ejecutar sin Docker

```bash
npm start
```

Abre `http://localhost:3000`.

## Ejecutar con Nginx y 3 backends

```bash
npm run compose:up
```

Abre `http://localhost`.

Tambien puedes probar cada backend directo:

- `http://localhost:8081/api/health`
- `http://localhost:8082/api/health`
- `http://localhost:8083/api/health`

Credenciales:

- Correo: `admin@example.com`
- Contrasena: `admin123`

Nginx usa round-robin entre `backend1`, `backend2` y `backend3`. La sesion viaja en una cookie firmada compartida por los 3 backends, asi que puedes iniciar sesion aunque cada peticion caiga en un servidor diferente. Puedes revisar el backend que atiende la peticion en la etiqueta del panel o en el header `X-Backend-Server`.

## Pruebas para capturas

```bash
curl http://localhost:8081/api/health
curl http://localhost:8082/api/health
curl http://localhost:8083/api/health
for i in {1..9}; do curl -s http://localhost/api/health; echo; done
```

Si el puerto 80 esta ocupado, cambia temporalmente `80:80` por `8080:80` en `docker-compose.yml` y abre `http://localhost:8080`.
