import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

const faqs = [
  ["Does it really need no internet?", "Yes. Phones talk directly over Bluetooth and Wi-Fi. No towers, no routers, no servers."],
  ["Does it work on Android?", "Yes. iPhones and Android phones share one mesh, with chat, location, SOS and calls."],
  ["How far does it reach?", "About 10 to 30 m per phone. Every NoBars phone in between extends it, even strangers', up to 10 hops."],
  ["Can strangers read my messages?", "No. Phones outside your group carry your messages sealed. Only phones with your group code can open them. Calls only travel through your own group."],
  ["Is it private?", "Everything is encrypted with your group code and signed by each phone. Nothing touches a server."],
  ["Does it cost anything?", "No. It's free."],
]

export function Faq() {
  return (
    <section id="faq" className="bg-panel py-20 md:py-28">
      <div className="wrap grid items-start gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-16">
        <div className="section-heading md:sticky md:top-28">
          <h2 className="title">Questions.</h2>
          <p className="lede mt-4">Short answers. The rest is in the source.</p>
        </div>
        <Accordion type="single" collapsible className="reveal border-t border-line">
          {faqs.map(([q, a]) => (
            <AccordionItem key={q} value={q} className="border-b border-line last:border-b">
              <AccordionTrigger className="py-6 text-left text-lg font-medium hover:no-underline md:text-xl">{q}</AccordionTrigger>
              <AccordionContent className="pb-6 text-[16px] leading-relaxed text-dim md:text-[17px]">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}
