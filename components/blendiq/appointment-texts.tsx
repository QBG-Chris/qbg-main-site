import AppointmentTextEditor from "./appointment-text-editor";

export default function AppointmentTexts() {
  return (
    <div className="grid grid-cols-1 items-center gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] xl:gap-x-20">
      <div>
        <h3 className="blendiq-demo-heading">Texts that sound like you</h3>
        <p className="mt-4 max-w-lg text-lg leading-8 text-pretty text-muted-foreground">
          Write each text once, in your own words. BlendIQ fills in the name, date and time, and sends it when you book,
          approve, move or cancel. Go ahead and change this one.
        </p>
        <p className="mt-6 text-lg font-bold">Texts are unlimited with Pro.</p>
      </div>
      <AppointmentTextEditor />
    </div>
  );
}
