# BAND-95: Kế hoạch

Thiết kế: [spec](../specs/2026-12-25-band-95-placement-design.md).

- [ ] `practice`: V6, mode `PLACEMENT`, `PlacementController`, `PlacementService`, `PlacementPaper`, điểm `VSTEP_PLACEMENT_V1`. Test `PlacementTest`
- [ ] `analytics`: V3, `ReportedScore`, `start` trong `ProgressResponse`, loại bài đầu vào khỏi số liệu luyện tập. Test `StartingPointTest`
- [ ] `BaselineSchemaTest`, Bruno 320 đến 323, `openapi.json`, `schema.d.ts`, `database.md`, `db/*.sql`, ADR-004
- [ ] Đề nháp `docs/samples/band-95`, thêm vào `samples.test.ts`
- [ ] Frontend `practice`: lượt làm bài, chọn đề, đường về từ màn làm bài
- [ ] Frontend `analytics`: nhập điểm cũ, điểm xuất phát trên `/progress`; route `/placement`; chữ vi và en
- [ ] `mvnw verify`, lint, check-types, test, build, smoke, trình duyệt thật (vi, en, bàn phím, 390 px)
