import { BookOpenIcon } from 'lucide-react'

import type { ParsedKanjiVgSvg } from '@/lib/kanjivg/svg-parser'
import type { ResolvedPrintGroup } from '@/lib/learn/print-data'
import type { LearnKanjiDetail } from '@/lib/learn/types'
import { cn } from '@/lib/utils'

export interface KanjiPrintSheetsProps {
  resolved: ResolvedPrintGroup
  strokeMap: Record<string, ParsedKanjiVgSvg | null>
}

interface KanjiStrokeDiagramProps {
  character: string
  svgData: ParsedKanjiVgSvg | null
}

function KanjiStrokeDiagram({ character, svgData }: KanjiStrokeDiagramProps) {
  return (
    <div className="flex flex-col rounded-xl border border-border bg-muted/60 p-2">
      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
        {svgData ? (
          <svg
            viewBox="0 0 109 109"
            className="size-full"
            role="img"
            aria-label={`Thứ tự nét viết chữ ${character}`}
          >
            <g stroke="#d4d4d8" strokeWidth="0.6" strokeDasharray="2 2" fill="none">
              <line x1="54.5" y1="0" x2="54.5" y2="109" />
              <line x1="0" y1="54.5" x2="109" y2="54.5" />
            </g>

            <g
              fill="none"
              stroke="#111827"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {svgData.paths.map((stroke) => (
                <path key={stroke.id} d={stroke.d} />
              ))}
            </g>

            {svgData.numbers.length > 0 && (
              <g fill="#0f766e" fontSize="8" fontWeight="700">
                {svgData.numbers.map((num) => (
                  <text key={num.id} transform={num.transform}>
                    {num.label}
                  </text>
                ))}
              </g>
            )}
          </svg>
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 p-2 text-center">
            <span className="text-6xl leading-none font-normal text-foreground">{character}</span>
            <span className="text-[11px] text-muted-foreground">Chưa có dữ liệu nét viết</span>
          </div>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between px-0.5 text-[11px] text-muted-foreground">
        <span>Thứ tự nét</span>
        <span className="rounded border border-border bg-background px-1.5 py-0.5 font-semibold text-foreground tabular-nums">
          {svgData ? `Nét: ${svgData.paths.length}` : 'Chưa có'}
        </span>
      </div>
    </div>
  )
}

interface KanjiSinglePageProps {
  kanji: LearnKanjiDetail
  index: number
  total: number
  resolved: ResolvedPrintGroup
  svgData: ParsedKanjiVgSvg | null
}

function KanjiSinglePage({ kanji, index, total, resolved, svgData }: KanjiSinglePageProps) {
  return (
    <article
      className={cn(
        'mx-auto w-full max-w-[210mm] rounded-xl border border-border bg-background p-6 text-foreground shadow-sm sm:p-7 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none',
        index > 0 && 'mt-6 print:mt-0 print:break-before-page'
      )}
    >
      {/* a. Header trang */}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold tracking-wide text-foreground uppercase">
            {resolved.badgeLabel}
          </span>
          <span className="truncate text-xs font-semibold text-foreground">
            {resolved.groupTitle}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {kanji.jlptLevel && (
            <span className="rounded border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground">
              {kanji.jlptLevel}
            </span>
          )}
          {kanji.lessons.map((lesson) => (
            <span
              key={lesson.id}
              className="rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground"
            >
              {lesson.code}
            </span>
          ))}
          <span
            className={cn(
              'rounded border px-2 py-0.5 text-[11px] font-semibold',
              kanji.isLearned
                ? 'border-primary/30 bg-success-subtle text-success-foreground'
                : 'border-border bg-muted text-muted-foreground'
            )}
          >
            {kanji.isLearned ? 'Đã học' : 'Chưa học'}
          </span>
          <span className="ml-1 text-[11px] font-medium text-muted-foreground tabular-nums">
            Chữ {index + 1}/{total} · Trang {index + 1}/{total}
          </span>
        </div>
      </header>

      {/* b. Thông tin chính & sơ đồ nét KanjiVG tĩnh */}
      <section className="mb-4 grid break-inside-avoid grid-cols-[152px_minmax(0,1fr)] items-start gap-5">
        <KanjiStrokeDiagram character={kanji.character} svgData={svgData} />

        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center gap-4">
            <div className="flex size-20 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-5xl font-semibold text-foreground">
              {kanji.character}
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-2xl leading-tight font-bold tracking-wider text-foreground uppercase">
                {kanji.hanViet}
              </h1>
              <p className="text-base font-medium text-foreground">{kanji.meaningVi}</p>
            </div>
          </div>

          {kanji.topics.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Chủ đề:</span>
              {kanji.topics.map((topic) => (
                <span
                  key={topic.id}
                  className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground"
                >
                  {topic.name}
                </span>
              ))}
            </div>
          )}

          {kanji.lessons.length > 0 && (
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-muted-foreground">Thuộc bài học: </span>
              {kanji.lessons
                .map((lesson) => (lesson.code ? `${lesson.code} (${lesson.title})` : lesson.title))
                .join(' · ')}
            </div>
          )}
        </div>
      </section>

      {/* c. Phân tích cấu tạo & Chiết tự */}
      <section className="mb-4 break-inside-avoid rounded-xl border border-border p-3.5">
        <h2 className="text-sm font-bold text-foreground">Phân tích cấu tạo &amp; Chiết tự</h2>

        {kanji.radicals.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {kanji.radicals.map((rad) => (
              <div
                key={rad.radicalId}
                className="flex break-inside-avoid items-center gap-2.5 rounded-lg border border-border bg-muted/60 px-2.5 py-1.5"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-xl font-medium text-foreground">
                  {rad.symbol}
                </span>
                <div className="flex flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-foreground">
                      {rad.nameVi} — {rad.meaningVi}
                    </span>
                    {rad.isPrimary && (
                      <span className="rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">
                        Bộ thủ chính
                      </span>
                    )}
                  </div>
                  {rad.variantOf && (
                    <span className="text-[11px] text-muted-foreground">
                      (biến thể của {rad.variantOf.symbol} · {rad.variantOf.nameVi})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Chưa có thông tin bộ thủ.</p>
        )}

        <div className="mt-3 rounded-lg border border-border bg-muted p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            <BookOpenIcon className="size-3.5" />
            <span>Câu chuyện chiết tự</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-foreground">
            {kanji.mnemonic || 'Chưa có câu chuyện chiết tự.'}
          </p>
        </div>
      </section>

      {/* d. Chữ dễ nhìn nhầm */}
      <section className="mb-4">
        <div className="mb-2 flex break-after-avoid items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">Chữ dễ nhìn nhầm</h2>
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
            {kanji.similarKanjis.length} chữ
          </span>
        </div>

        {kanji.similarKanjis.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Chưa có chữ dễ nhìn nhầm nào được ghi nhận cho chữ này.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {kanji.similarKanjis.map((sim) => (
              <div
                key={sim.character}
                className={cn(
                  'flex break-inside-avoid flex-col gap-1 rounded-lg border p-2.5',
                  sim.existsInDb
                    ? 'border-border bg-background'
                    : 'border-dashed border-border bg-muted/60'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-lg font-normal text-muted-foreground">
                      {kanji.character}
                    </span>
                    <span className="text-xs text-muted-foreground">/</span>
                    <span className="text-2xl font-semibold text-foreground">{sim.character}</span>
                  </div>
                  <span
                    className={cn(
                      'rounded border px-1.5 py-0.5 text-[10px] font-medium',
                      sim.existsInDb
                        ? 'border-border bg-muted text-foreground'
                        : 'border-border bg-background text-muted-foreground'
                    )}
                  >
                    {sim.existsInDb ? 'Trong kho' : 'Chưa có trong kho'}
                  </span>
                </div>

                {sim.existsInDb ? (
                  <div className="flex flex-col">
                    <span className="text-xs font-bold tracking-wide text-foreground uppercase">
                      {sim.hanViet}
                    </span>
                    <span className="text-xs text-muted-foreground">{sim.meaningVi}</span>
                  </div>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    Chữ này chưa được import vào kho cá nhân.
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* e. Từ ghép chứa chữ Hán */}
      <section>
        <div className="mb-2 flex break-after-avoid items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">Từ ghép chứa chữ {kanji.character}</h2>
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
            {kanji.compounds.length} từ ghép
          </span>
        </div>

        {kanji.compounds.length === 0 ? (
          <p className="text-xs text-muted-foreground">Chưa có từ ghép liên kết với chữ này.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {kanji.compounds.map((compound) => (
              <div
                key={compound.id}
                className="flex break-inside-avoid flex-col gap-1 rounded-lg border border-border bg-muted/50 p-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                  <span className="text-lg font-semibold tracking-wide text-foreground">
                    {compound.word}
                  </span>
                  <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-foreground uppercase">
                    {compound.hanViet}
                  </span>
                </div>
                <span className="text-xs font-medium text-foreground">{compound.meaningVi}</span>
                {compound.note && (
                  <p className="text-[11px] leading-snug text-muted-foreground">{compound.note}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </article>
  )
}

export function KanjiPrintSheets({ resolved, strokeMap }: KanjiPrintSheetsProps) {
  const total = resolved.kanjis.length

  return (
    <div className="min-h-screen bg-muted px-3 py-6 text-foreground print:min-h-0 print:bg-background! print:p-0">
      {resolved.kanjis.map((kanji, index) => (
        <KanjiSinglePage
          key={kanji.id}
          kanji={kanji}
          index={index}
          total={total}
          resolved={resolved}
          svgData={strokeMap[kanji.character] ?? null}
        />
      ))}
    </div>
  )
}
