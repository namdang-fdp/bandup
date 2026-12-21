# aws-infrastructure (archived)

This directory is kept for history only. It holds the Terraform and Lambda
code of the original AWS deployment of BandUp v1.

- It is **not used** by BandUp v2.
- It is **not maintained** and must **not be run**: the Lambda builds depend on
  `ai-services/src`, which is going away, and several functions are known to be
  broken (see `docs/audit/ai-and-infra.md`).

BandUp v2 deploys to a self-hosted VPS instead (see `docs/`).
