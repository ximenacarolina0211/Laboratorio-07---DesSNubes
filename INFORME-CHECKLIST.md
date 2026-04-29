# Checklist del laboratorio

## Segun GLAB-S07-JFARFAN-2026-01.docx

- [x] Aplicacion con login.
- [x] CRUD de productos.
- [x] Balanceo de carga con Nginx.
- [x] Tres servidores backend.

## Segun Laboratorio_Balanceador_de_Carga.md

- [x] Parte A: Nginx local con 3 backends.
- [x] Backends accesibles como puertos 8081, 8082 y 8083 usando Docker Compose.
- [x] Balanceador publicado en puerto 80.
- [x] Endpoint de health check: `/api/health`.
- [x] Algoritmo Round Robin por defecto.
- [x] Ejemplos listos para Least Connections, IP Hash, Weighted Round Robin y health checks pasivos en `nginx/algoritmos-ejemplos.conf`.
- [ ] Parte B AWS: requiere consola AWS, VPC, EC2, Target Group y ALB.
- [ ] Ejercicios AWS de path routing y Auto Scaling: requieren cuenta AWS activa.

## Comandos sugeridos para evidencias locales

```bash
npm run compose:up
curl http://localhost:8081/api/health
curl http://localhost:8082/api/health
curl http://localhost:8083/api/health
for i in {1..9}; do curl -s http://localhost/api/health; echo; done
```

## Conclusiones sugeridas

1. El balanceador permite distribuir peticiones entre varios backends y mejora la disponibilidad del sistema.
2. Round Robin reparte de forma simple, mientras que Least Connections e IP Hash sirven para escenarios con cargas o sesiones diferentes.
3. En una aplicacion real conviene usar sesiones compartidas o stateless para que el balanceo no rompa el login.
