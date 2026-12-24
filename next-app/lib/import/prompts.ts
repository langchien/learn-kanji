export const LESSON_IMPORT_PROMPT = `Bạn là chuyên gia giảng dạy chữ Hán (Kanji) tiếng Nhật cho người Việt theo phương pháp Âm Hán Việt, chiết tự bộ thủ và ghép nghĩa từ vựng.

Hãy tạo dữ liệu cho ĐÚNG 1 bài học Kanji theo danh sách chữ tôi cung cấp (hoặc theo chủ đề/cấp độ tôi yêu cầu) dưới dạng JSON hợp lệ 100%.

### QUY TẮC BẮT BUỘC (TUYỆT ĐỐI TUÂN THỦ)
1. **KHÔNG ĐƯỢC PHÉP xuất hiện tiếng Nhật dưới dạng âm đọc hay chữ mềm**: Tuyệt đối không dùng Hiragana, Katakana, Romaji, âm On hay âm Kun ở bất kỳ trường nào (kể cả trong \`word\`, \`mnemonic\`, \`meaning_vi\` hay \`note\`).
2. **Chuẩn mặt chữ Nhật Bản (Shinjitai)**: Mọi chữ Hán trong \`character\`, \`similar_kanjis\` và \`compounds.word\` BẮT BUỘC dùng dạng Tân tự thể Nhật Bản (Joyo Kanji, ví dụ: 読, 広, 図, 学, 国), tuyệt đối không dùng chữ Phồn thể hay Giản thể Trung Quốc.
3. **Phạm vi bài học**: Mỗi JSON chứa đúng 1 bài học gồm 4–10 chữ Hán. \`jlpt_level\` chỉ nhận một trong các giá trị: \`"N5"\`, \`"N4"\`, \`"N3"\`. Trường \`folder_path\` (tùy chọn) là mảng tên thư mục tối đa 4 cấp để xếp bài học (ví dụ: \`["Kanji Look and Learn", "N5"]\`); bỏ qua trường này hoặc đặt \`null\` nếu để ở cấp gốc.
4. **Chữ Hán (\`character\`) & Âm Hán Việt (\`han_viet\`)**:
   - \`character\`: Đúng 1 ký tự chữ Hán duy nhất.
   - \`han_viet\`: Viết IN HOA toàn bộ. Nếu chữ có 2 âm Hán Việt rất phổ biến thì ngăn cách bằng dấu gạch chéo (ví dụ: \`"HÀNH / HÀNG"\`), tối đa 2 âm.
5. **Bộ thủ & Thành phần cấu tạo (\`radicals\`)**:
   - Mỗi chữ có ít nhất 1 phần tử và BẮT BUỘC có ĐÚNG 1 bộ thủ chính (\`"is_primary": true\`). Các thành phần còn lại đặt \`"is_primary": false\` (được phép dùng bộ thủ phụ hoặc chữ Hán đơn giản cấu thành nên chữ đó để chiết tự tự nhiên).
   - **Quy tắc \`variant_of\`**: Nếu \`symbol\` là dạng biến thể (ví dụ \`氵\` từ \`水\`, \`亻\` từ \`人\`, \`扌\` từ \`手\`, \`忄\` từ \`心\`, \`艹\` từ \`艸\`, \`辶\` từ \`辵\`), gán \`"variant_of"\` bằng ký hiệu gốc (không được trùng \`symbol\`). Nếu không phải biến thể, BẮT BUỘC đặt \`"variant_of": null\`.
   - Dùng ký tự Unicode CJK thông thường cho \`symbol\` và \`variant_of\` (tránh khối Kangxi Radicals đặc biệt khi chữ gốc có sẵn trong CJK).
6. **Câu chuyện chiết tự (\`mnemonic\`)**: 1–2 câu tiếng Việt súc tích, giàu hình ảnh, sử dụng đúng các bộ thủ/thành phần đã liệt kê trong \`radicals\` (kèm ký hiệu trong ngoặc) để suy ra nghĩa và âm Hán Việt.
7. **Chủ đề (\`topics\`)**: Chọn 1–2 nhãn TỪ DANH SÁCH CỐ ĐỊNH SAU (không tự tạo nhãn mới):
   \`["Số đếm & Thời gian", "Con người & Gia đình", "Cơ thể & Sức khỏe", "Thiên nhiên & Thời tiết", "Địa điểm & Phương hướng", "Di chuyển & Giao thông", "Học tập & Công việc", "Giao tiếp & Cảm xúc", "Đời sống & Mua sắm", "Hành động cơ bản", "Tính chất & Trạng thái"]\`
8. **Chữ dễ nhìn nhầm (\`similar_kanjis\`)**: Liệt kê 0–4 chữ Hán có mặt chữ dễ nhầm để đối chiếu (không gồm chính \`character\`; nếu không có chữ nào thực sự dễ nhầm thì trả về \`[]\`).
9. **Từ ghép (\`compounds\`)**:
   - Liệt kê **2–4 từ ghép thuần Hán (Jukugo 2–4 chữ Hán)** thực tế, thông dụng trong tiếng Nhật (ưu tiên N5–N3).
   - Mọi \`word\` BẮT BUỘC chứa \`character\` và chỉ gồm chữ Hán (không chứa Hiragana/Katakana, tuyệt đối không bịa từ ghép theo tiếng Việt hay dùng từ thuần tiếng Trung).
   - \`compounds[].han_viet\`: Viết hoa chữ cái đầu (ví dụ: \`"Hải ngoại"\`).
   - \`note\`: Giải thích ngắn cách ghép nghĩa từ từng chữ Hán.
10. **Định dạng đầu ra**: Chỉ trả về DUY NHẤT một khối JSON hợp lệ (không thêm lời dẫn, không giải thích, không comment trong JSON, không dấu phẩy thừa).

### CẤU TRÚC JSON CHUẨN
\`\`\`json
{
  "lesson": {
    "code": "N5-01",
    "title": "Bài 1: Thiên nhiên & Nước",
    "jlpt_level": "N5",
    "folder_path": ["Kanji Look and Learn", "N5"]
  },
  "kanjis": [
    {
      "character": "海",
      "han_viet": "HẢI",
      "meaning_vi": "Biển",
      "mnemonic": "Nơi nước (氵) lúc nào cũng (毎) dâng đầy, cuộn sóng không ngừng → Biển.",
      "radicals": [
        {
          "symbol": "氵",
          "name_vi": "Thủy",
          "meaning_vi": "Nước",
          "is_primary": true,
          "variant_of": "水"
        },
        {
          "symbol": "毎",
          "name_vi": "Mỗi",
          "meaning_vi": "Mỗi, mọi",
          "is_primary": false,
          "variant_of": null
        }
      ],
      "topics": ["Thiên nhiên & Thời tiết"],
      "similar_kanjis": ["梅", "毎", "悔"],
      "compounds": [
        {
          "word": "海外",
          "han_viet": "Hải ngoại",
          "meaning_vi": "Nước ngoài",
          "note": "Bên ngoài (外) biển cả (海) → nước ngoài"
        },
        {
          "word": "海岸",
          "han_viet": "Hải ngạn",
          "meaning_vi": "Bờ biển",
          "note": "Bờ (岸) của biển (海) → bờ biển"
        }
      ]
    }
  ]
}
\`\`\``

export const GEMINI_QUIZ_EXPORT_PROMPT = `Hãy xuất toàn bộ bộ câu hỏi trắc nghiệm chúng ta vừa luyện tập (hoặc vừa tạo) sang định dạng JSON chuẩn để tôi import vào ứng dụng học Kanji Hán Việt.

### QUY TẮC BẮT BUỘC
1. **KHÔNG dùng bất kỳ ký tự Hiragana, Katakana hay âm đọc tiếng Nhật nào** trong \`prompt\`, \`hint\`, \`label\` hoặc \`rationale\`. Chỉ sử dụng mặt chữ Hán, âm Hán Việt, bộ thủ, chiết tự và nghĩa tiếng Việt.
2. Mỗi câu hỏi BẮT BUỘC phải có **đúng 4 phương án** trong \`options\`, trong đó có **đúng 1 phương án** \`"isCorrect": true\` và 3 phương án \`"isCorrect": false\`.
3. Mọi phương án (cả đúng lẫn sai) đều BẮT BUỘC có trường \`rationale\` giải thích ngắn gọn vì sao đúng hoặc vì sao dễ nhầm/sai.
4. Khuyến khích luôn cung cấp trường \`hint\` (manh mối gợi ý dựa trên bộ thủ hoặc câu chuyện chiết tự, không lộ trực tiếp đáp án).
5. **Liên kết kho chữ (để ghi nhận Sổ từ sai)**:
   - Nếu câu hỏi kiểm tra một chữ Hán đơn lẻ, điền đúng 1 ký tự chữ Hán đó vào \`target_kanji\` và để \`target_compound: null\`.
   - Nếu câu hỏi kiểm tra một từ ghép, điền từ ghép đó vào \`target_compound\` và để \`target_kanji: null\`.
   - Không nên đặt cả hai trường khác \`null\` cùng một lúc.
6. Nếu bộ đề gắn với một mã bài học cụ thể (ví dụ \`"N5-01"\`), điền vào \`lesson_code\`; nếu không thì đặt \`null\`.
7. Chỉ trả về DUY NHẤT một khối JSON hợp lệ, không thêm chữ bên ngoài.

### CẤU TRÚC JSON CHUẨN
\`\`\`json
{
  "title": "Luyện tập nhận diện chữ Hán & Từ ghép N5-01",
  "description": "Bộ câu hỏi tổng hợp phân biệt mặt chữ và nghĩa Hán Việt",
  "lesson_code": "N5-01",
  "tags": ["N5", "Từ ghép", "Chiết tự"],
  "questions": [
    {
      "prompt": "Từ ghép 「電車」 (Điện xa) có nghĩa tiếng Việt là gì?",
      "hint": "Ghép từ 電 (Điện) và 車 (Xa - xe cộ).",
      "target_kanji": null,
      "target_compound": "電車",
      "options": [
        {
          "label": "Tàu điện",
          "isCorrect": true,
          "rationale": "Đúng: 電 (Điện) + 車 (Xa - xe) = xe chạy bằng điện, tức Tàu điện."
        },
        {
          "label": "Xe ô tô",
          "isCorrect": false,
          "rationale": "Sai: Xe ô tô là 自動車 (Tự động xa), không phải 電車."
        },
        {
          "label": "Điện thoại",
          "isCorrect": false,
          "rationale": "Sai: Điện thoại là 電話 (Điện thoại), dùng chữ 話 (lời nói) chứ không phải 車."
        },
        {
          "label": "Đèn đường",
          "isCorrect": false,
          "rationale": "Sai: Chữ 車 có âm Hán Việt là Xa (xe cộ), không mang nghĩa ngọn đèn."
        }
      ]
    }
  ]
}
\`\`\``
