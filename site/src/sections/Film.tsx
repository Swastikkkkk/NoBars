import { MacbookFilm } from "@/components/MacbookFilm"
import { asset } from "@/lib/site"

/** The launch film, right under the hero, on a MacBook that opens as you scroll. */
export function Film() {
  return (
    <section id="film" className="relative mx-auto max-w-[1240px] scroll-mt-16 px-5 pb-16 pt-10">
      <div className="mb-12 text-center">
        <p className="text-[13px] font-medium uppercase tracking-[0.2em] text-white/40">The launch film</p>
        <h2 className="mt-3 text-[32px] font-semibold leading-[1.05] sm:text-[48px]"><span className="text-metal">Sixty thousand people. One tower.</span></h2>
      </div>
      <MacbookFilm src={asset("film-wide.mp4")} poster={asset("film-wide-poster.jpg")} />
    </section>
  )
}
