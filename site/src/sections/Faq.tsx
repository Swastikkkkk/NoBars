import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Section } from "@/components/Section"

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
    <Section id="faq" eyebrow="" title="Questions.">
      <Accordion type="single" collapsible className="reveal max-w-3xl">
        {faqs.map(([q, a]) => (
          <AccordionItem key={q} value={q} className="border-line">
            <AccordionTrigger className="py-5 text-left text-[17px] font-medium hover:no-underline">{q}</AccordionTrigger>
            <AccordionContent className="pb-5 text-[15px] leading-relaxed text-white/55">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Section>
  )
}
