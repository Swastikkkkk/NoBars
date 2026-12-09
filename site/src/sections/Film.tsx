import { MacbookFilm } from "@/components/MacbookFilm"
import { asset } from "@/lib/site"

/** The launch film, right under the hero, on a MacBook that opens as you scroll. */
export function Film() {
  return (
    <section id="film" className="relative mx-auto max-w-[1240px] scroll-mt-16 px-5 pb-16 pt-4">
      <MacbookFilm src={asset("film-wide.mp4")} poster={asset("film-wide-poster.jpg")} />
    </section>
  )
}
