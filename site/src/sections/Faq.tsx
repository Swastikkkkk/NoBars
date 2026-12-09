import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Section } from "@/components/Section"

const faqs = [
  ["What's the easiest way to install it?", "Plug your phone into a computer, open Claude Code and paste the prompt from the Install section. Claude works out your phone and computer, runs the right installer and only asks you for taps on the phone. On Android you can also just open the APK on the phone."],
  ["Will it work on Android?", "Yes. The Android app meshes with iPhones over Bluetooth LE, with the same encryption: chat, live location, SOS and voice calls, with iPhones and other Android phones. Video calls are iPhone to iPhone, because Bluetooth can't carry video."],
  ["Is it on the App Store?", "Not yet. Right now you install it yourself: one prompt to Claude, the one-line installers, Sideloadly or Xcode. An App Store release is the goal once it's been tested properly on real crowds."],
  ["Does it really need no internet?", "Yes. Phones talk directly over Bluetooth and peer-to-peer Wi-Fi. No cell towers, no Wi-Fi router, no servers. Turn on airplane mode, then switch Bluetooth and Wi-Fi back on, and it still works."],
  ["How far does it reach?", "Roughly 10 to 30 metres per phone over Bluetooth, more over peer-to-peer Wi-Fi, depending on walls and crowds. Each extra phone in between extends the reach, up to 10 hops."],
  ["Do I need to keep the app open?", "No. With the app closed or the phone locked, NoBars keeps relaying chat and SOS over Bluetooth LE and notifies you, and a call keeps going if you lock the phone mid-call. Open the app for the full-speed Wi-Fi mesh."],
  ["Can I call someone far away through the mesh?", "Yes, on iPhone and Android. If your buddy is out of direct range, the call rings through the phones in between and the voice travels as compressed audio. Expect a little delay per hop. Video needs two iPhones in Wi-Fi range."],
  ["Is it private?", "Your group code never leaves your phone. Every message, location and SOS is encrypted with a key made from it and signed by the phone that sent it, so outsiders can't read anything and nobody can post under your name. Nothing goes through a server, because there isn't one. Use a long code for anything private, or leave it blank to join the open mesh."],
  ["Does it drain my battery?", "Less than streaming video. Bluetooth and Wi-Fi radios stay active while the app is open, and SOS uses GPS, so expect more drain than usual during long sessions."],
  ["Does it cost anything?", "No. It's free, and the code is public on GitHub."],
]

export function Faq() {
  return (
    <Section id="faq" eyebrow="FAQ" title="Honest answers.">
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
