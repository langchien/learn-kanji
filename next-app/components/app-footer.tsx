import { Separator } from "@/components/ui/separator"

export function AppFooter() {
  return (
    <footer className="mt-auto">
      <Separator />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-6 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          Dữ liệu nét viết chữ Hán từ{" "}
          <a
            href="http://kanjivg.tagaini.net/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            KanjiVG
          </a>{" "}
          (© Ulrich Apel), cấp phép theo{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            CC BY-SA 3.0
          </a>
          .
        </p>
        <p>Tập trung mặt chữ, âm Hán Việt, bộ thủ và chiết tự tiếng Việt.</p>
      </div>
    </footer>
  )
}
