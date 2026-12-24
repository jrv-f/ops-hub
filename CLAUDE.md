# Reglas para el agente de IA (ops-hub)

- Trabajar con ramas y Pull Requests; no commitear directo a `main`.
- Mantener `docs/SPEC.md` actualizado con cada cambio de comportamiento.
- Toda lógica de negocio vive en `src/lib/*.ts` como funciones puras, testeables con Vitest.
- No agregar I/O ni dependencias de DB dentro de `src/lib`.
- Tests deterministas offline; no llamar APIs externas ni LLMs en los tests de dominio.
- Antes de terminar: `npm run typecheck` y `npm run test` en verde.
- README en español: Problema → Arquitectura → Demo → Cómo correrlo → Tests.