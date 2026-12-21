# BandUp contribution rules

- Kaneo owns task status, dependencies and acceptance criteria. Check the latest comments and blockers before starting. To Do alone does not mean ready. Keep design evidence in Git and progress in Kaneo.
- Read the [v2 design](docs/superpowers/specs/2026-12-19-bandup-v2-vstep-design.md), [architecture](docs/architecture/target.md), relevant [ADRs](docs/adr/README.md) and nested instructions. Proposed decisions need owner review before implementation.
- Use one branch and one PR per Kaneo task. Use English branch names such as `docs/band-4-adr-agents-rules`, atomic English commit messages and English PR titles and bodies. Include the task ID, scope, checks run, limitations and decisions awaiting review.
- Push task branches only to the owner's fork (`origin`, namdang-fdp/bandup). Never push to the upstream organization. Do not merge, push main or create tags unless explicitly requested by the owner.
- Add tests for changed behavior. Run relevant checks and report failures honestly. For docs check links, referenced paths and the staged diff. Update architecture and tests together when changing a boundary.
- Keep credentials, personal data and unlicensed fixtures out of Git and logs. Use SOPS for deployment secrets. Do not run historical deployment scripts.
- Keep backend-legacy/ read-only after the move. Preserve IELTS behavior with fixtures. Follow [backend rules](backend/AGENTS.md) for the new Spring application.
