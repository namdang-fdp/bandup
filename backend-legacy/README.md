# backend-legacy

Read-only copy of the v1 Spring Boot backend (Spring Boot 3.5, Java 21), kept only to compare behavior while modules are ported to `../backend/`.

- Not built by CI or `compose.yml`, and nothing in `backend/` may reference it.
- Do not edit it. It is deleted only after the owner approves the parity table, see [ADR-012](../docs/adr/012-port.md).
- The v1 endpoints are listed in [legacy-endpoints](../docs/audit/legacy-endpoints.md).
