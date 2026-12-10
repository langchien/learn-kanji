import type { DbQuizQuestionType } from "./types"

export const ALL_DB_QUESTION_TYPES: DbQuizQuestionType[] = [
  "KANJI_TO_HANVIET",
  "MEANING_TO_KANJI",
  "COMPOUND_TO_MEANING",
  "FILL_BLANK_COMPOUND",
  "IDENTIFY_RADICAL",
  "MATCHING_PAIRS",
]

export const DB_QUESTION_TYPE_OPTIONS: Array<{
  id: DbQuizQuestionType
  title: string
  description: string
}> = [
  {
    id: "KANJI_TO_HANVIET",
    title: "Chữ Hán → Âm Hán Việt & Nghĩa",
    description:
      "Nhìn mặt chữ Hán và chọn đúng cặp âm Hán Việt cùng nghĩa tiếng Việt.",
  },
  {
    id: "MEANING_TO_KANJI",
    title: "Âm Hán Việt & Nghĩa → Chữ Hán (Bẫy chữ giống)",
    description:
      "Ưu tiên chữ dễ nhìn nhầm, cùng bộ thủ và cùng bài học làm phương án nhiễu.",
  },
  {
    id: "COMPOUND_TO_MEANING",
    title: "Từ ghép → Nghĩa tiếng Việt",
    description:
      "Nhận diện nghĩa tiếng Việt của từ ghép kèm gợi ý âm Hán Việt.",
  },
  {
    id: "FILL_BLANK_COMPOUND",
    title: "Điền chữ khuyết vào từ ghép",
    description:
      "Cho nghĩa tiếng Việt và từ ghép khuyết 1 chữ Hán, chọn chữ còn thiếu để hoàn thành từ.",
  },
  {
    id: "IDENTIFY_RADICAL",
    title: "Soi bộ thủ",
    description:
      "Chọn đúng bộ thủ chính cấu thành nên chữ Hán (biến thể và bộ gốc không đặt cùng đáp án).",
  },
  {
    id: "MATCHING_PAIRS",
    title: "Nối cặp nhanh 4×4",
    description:
      "Click nối 4 chữ Hán hoặc từ ghép ở cột trái với đúng âm Hán Việt & nghĩa ở cột phải.",
  },
]
