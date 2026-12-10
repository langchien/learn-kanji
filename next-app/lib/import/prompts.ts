export const LESSON_IMPORT_PROMPT = `Bạn là chuyên gia giảng dạy chữ Hán (Kanji) theo phương pháp Âm Hán Việt, chiết tự bộ thủ và ghép nghĩa từ vựng cho người Việt.

Hãy tạo dữ liệu cho ĐÚNG 1 bài học Kanji theo danh sách chữ tôi cung cấp (hoặc theo chủ đề/cấp độ tôi yêu cầu) dưới dạng JSON hợp lệ 100%.

### QUY TẮC BẮT BUỘC (TUYỆT ĐỐI TUÂN THỦ)
1. **KHÔNG ĐƯỢC PHÉP xuất hiện bất kỳ âm đọc tiếng Nhật nào**: Tuyệt đối không dùng Hiragana, Katakana, Romaji, âm On hay âm Kun ở bất kỳ trường nào (kể cả trong câu chuyện chiết tự, nghĩa hay ghi chú từ ghép). Chỉ tập trung vào mặt chữ Hán, âm Hán Việt, nghĩa tiếng Việt, bộ thủ và nghĩa của từ ghép.
2. **Mỗi file JSON chỉ chứa đúng 1 bài học** với từ 4–10 chữ Hán.
3. **Chữ Hán (\`character\`)**: Phải là đúng 1 ký tự chữ Hán duy nhất.
4. **Âm Hán Việt (\`han_viet\`)**: Viết IN HOA toàn bộ (ví dụ: "ĐIỆN", "XA", "THOẠI").
5. **Bộ thủ (\`radicals\`)**:
   - Mỗi chữ Hán có ít nhất 1 bộ thủ và **BẮT BUỘC có ĐÚNG 1 bộ thủ chính** (\`"is_primary": true\`), các bộ còn lại đặt \`"is_primary": false\`.
   - **Quy tắc \`variant_of\` (biến thể bộ thủ)**: Nếu chữ Hán dùng dạng biến thể của bộ thủ (như \`氵\` thay cho \`水\`, \`亻\` thay cho \`人\`, \`訁\` thay cho \`言\`, \`扌\` thay cho \`手\`, \`忄\` thay cho \`心\`, \`艹\` thay cho \`艸\`), hãy ghi \`"symbol"\` đúng theo biến thể đang dùng trong chữ và bổ sung trường \`"variant_of"\` trỏ tới ký hiệu bộ gốc (ví dụ: \`"symbol": "氵", "name_vi": "Thủy", "meaning_vi": "Nước", "is_primary": true, "variant_of": "水"\`). \`variant_of\` không được trùng với \`symbol\`.
6. **Câu chuyện chiết tự (\`mnemonic\`)**: Viết bằng tiếng Việt tự nhiên, giàu hình ảnh, dễ nhớ cho người Việt, giải thích sự kết hợp của các bộ thủ đã liệt kê để suy ra âm Hán Việt và nghĩa.
7. **Từ ghép (\`compounds\`)**:
   - Mọi từ ghép khai báo dưới một chữ Hán BẮT BUỘC phải chứa chính chữ Hán đó trong \`word\`.
   - Giải thích rõ cách ghép nghĩa từ các âm Hán Việt trong \`note\`.
8. **Chữ dễ nhìn nhầm (\`similar_kanjis\`)**: Liệt kê các chữ Hán có mặt chữ gần giống để người học so sánh (không đưa chính chữ đó vào danh sách).
9. **Đầu ra**: Chỉ trả về DUY NHẤT một khối JSON hợp lệ (không thêm lời bình luận bên ngoài).

### CẤU TRÚC JSON CHUẨN
\`\`\`json
{
  "lesson": {
    "code": "N5-01",
    "title": "Bài 1: Phương tiện & Giao tiếp cơ bản",
    "jlpt_level": "N5"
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
          "is_primary": false
        }
      ],
      "topics": ["Thiên nhiên"],
      "similar_kanjis": ["梅", "毎", "悔"],
      "compounds": [
        {
          "word": "海外",
          "han_viet": "Hải ngoại",
          "meaning_vi": "Nước ngoài",
          "note": "Bên ngoài (外) biển cả (海) → ra nước ngoài"
        }
      ]
    }
  ]
}
\`\`\`

Bây giờ hãy tạo JSON cho bài học sau: [ĐIỀN MÃ BÀI, CHỦ ĐỀ HOẶC DANH SÁCH CHỮ HÁN CỦA BẠN TẠI ĐÂY]`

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
