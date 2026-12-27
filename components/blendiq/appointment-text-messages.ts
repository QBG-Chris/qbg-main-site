import { messageVariables, type MessageVariable } from "./appointment-text-variables";

export type MessagePart = string | { variable: MessageVariable };

export type AppointmentTextTypeId = "booked" | "approved" | "cancelled" | "updated";

export type AppointmentTextType = {
  id: AppointmentTextTypeId;
  title: string;
  description: string;
  template: readonly MessagePart[];
};

/** One SMS segment, matching the limit BlendIQ enforces in the app. */
export const smsCharacterLimit = 160;

/** The app's own defaults. Keep them the same as `AppointmentSmsType` in its appointment_sms.dart. */
export const appointmentTextTypes: readonly AppointmentTextType[] = [
  {
    id: "booked",
    title: "Appointment booked",
    description: "Sent when you book a client in the Appointment Book.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", ", { variable: "stylistFirstName" },
      " booked an appointment for you on ", { variable: "appointmentDate" },
      " at ", { variable: "appointmentTime" }, ". Contact your stylist with any questions.",
    ],
  },
  {
    id: "approved",
    title: "Booking approved",
    description: "Sent when you approve a request from your booking site.",
    template: [
      "Hi ", { variable: "clientFullName" }, ", your online booking request has been confirmed! See you on ",
      { variable: "appointmentDate" }, " at ", { variable: "appointmentTime" }, ".",
    ],
  },
  {
    id: "cancelled",
    title: "Appointment canceled",
    description: "Sent when you cancel an appointment. A recurring series has its own text.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", your appointment on ", { variable: "appointmentDate" },
      " at ", { variable: "appointmentTime" }, " has been canceled. Please contact your stylist to rebook.",
    ],
  },
  {
    id: "updated",
    title: "Appointment rescheduled",
    description: "Sent when you change the date or time of an appointment.",
    template: [
      "Hi ", { variable: "clientFirstName" }, ", your appointment has been rescheduled to ",
      { variable: "appointmentDate" }, " at ", { variable: "appointmentTime" }, ".",
    ],
  },
];

/** Fills each variable with its preview example or with the longest value it can take. */
export function fillMessage(parts: readonly MessagePart[], value: "example" | "longest") {
  return parts.map((part) => typeof part === "string" ? part : messageVariables[part.variable][value]).join("");
}

/** Worst-case length: what the longest client name, date, and time would produce. */
export function messageLength(parts: readonly MessagePart[]) {
  return fillMessage(parts, "longest").length;
}
