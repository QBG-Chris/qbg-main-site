import AppointmentTextEditor from "./appointment-text-editor";
import ReminderTiming from "./reminder-timing";

export default function AppointmentTexts() {
  return (
    <section id="appointment-texts" aria-labelledby="appointment-texts-title" className="scroll-mt-18 bg-secondary py-16 sm:py-20 lg:py-28 dark:border-y dark:border-border dark:bg-card">
      <div className="qbg-container grid items-center gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:gap-x-24">
        <div data-reveal>
          <h2 id="appointment-texts-title" className="blendiq-heading">Texts that sound like you</h2>
          <p className="mt-5 max-w-lg text-lg leading-8 text-pretty text-muted-foreground">
            Write each text once, in your own words. BlendIQ fills in the name, date and time, and sends it when you book,
            approve, move or cancel. Go ahead and change this one.
          </p>
          <div className="mt-9 max-w-lg">
            <ReminderTiming />
          </div>
          <p className="mt-9 text-lg font-bold">Texts are unlimited with Pro.</p>
        </div>

        <div data-reveal className="min-w-0 [--reveal-delay:120ms]">
          <AppointmentTextEditor />
        </div>
      </div>
    </section>
  );
}
