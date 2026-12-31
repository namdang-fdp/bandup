# Từ điển cho từ đã lưu (BAND-147)

Dựng bảng `vocabulary.dictionary_word` từ ba nguồn mở. [Spec](../../docs/superpowers/specs/2026-12-31-band-147-dictionary-design.md).

**Không đưa dữ liệu vào repo này**, kể cả một phần. File nguồn và file dựng ra nằm ở repo riêng `bandup-content`. Test chỉ dùng mẫu tự viết.

| Nguồn | Tải | Ngày tải | Giấy phép |
|---|---|---|---|
| Wiktionary tiếng Việt, bản trích của kaikki.org | https://kaikki.org/viwiktionary/Ti%E1%BA%BFng%20Anh/kaikki.org-dictionary-Ti%E1%BA%BFngAnh.jsonl (chỉ các từ tiếng Anh, 110 MB, dựng lại theo thời gian) | 31/12/2026, bản ngày 19/12/2026 | CC BY-SA 4.0 và GFDL |
| ipa-dict `en_UK` | https://github.com/open-dict-data/ipa-dict/blob/972cd67dd5f96bc5660e28070cde26e3928abcd7/data/en_UK.txt | 31/12/2026 | MIT, xem [LICENSES.txt](LICENSES.txt) |
| Britfone 3.0.1 | https://github.com/JoseLlarena/Britfone/blob/1062be14adc96c358f2087ac5449d72130c7a6f4/britfone.main.3.0.1.csv | 31/12/2026 | MIT, xem [LICENSES.txt](LICENSES.txt) |

## Dựng

```bash
python3 build.py --wiktionary kaikki.org-dictionary-TiếngAnh.jsonl --ipa-dict en_UK.txt --britfone britfone.main.3.0.1.csv --out dictionary.jsonl.gz
```

Không cần cài gì thêm. Cùng nguồn thì ra cùng file, từng byte. Quy tắc bỏ nghĩa, nối từ gốc và viết lại phiên âm nằm trong `build.py`, mỗi quy tắc có test.

## Nạp

**Chỉ nạp vào production khi owner đã xem 100 từ thật và đồng ý.**

`load.py` gọi `psql`. Đặt lệnh mở `psql` sau dấu `--`; không có thì dùng `psql` với các biến `PG*`:

```bash
python3 load.py dictionary.jsonl.gz -- docker exec -i <container> psql -U <user> -d <database>
```

Tất cả trong một transaction: lỗi giữa chừng thì bảng như cũ, người đang đọc không phải chờ. Sau khi nạp, bảng có đúng những từ của file.

Tắt từ điển: `DELETE FROM vocabulary.dictionary_word;`. Từ chỉ còn nghĩa từ thẻ công khai, thẻ đã tạo thì ở lại.

## Test

```bash
python3 -m unittest discover tools/dictionary
```

Muốn chạy cả phần nạp thật, cho nó một database trống dùng xong bỏ: đặt `DICTIONARY_TEST_PSQL="docker exec -i <container> psql -U postgres"`.
