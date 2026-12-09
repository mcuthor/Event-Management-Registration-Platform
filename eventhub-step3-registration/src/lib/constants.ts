export const EVENT_CATEGORIES = [
  "Technology",
  "Workshop",
  "Conference",
  "Hackathon",
  "Seminar",
  "Cultural",
  "Sports",
  "Networking",
  "Other",
] as const;

export const FIELD_TYPES = [
  "TEXT",
  "TEXTAREA",
  "EMAIL",
  "PHONE",
  "NUMBER",
  "DROPDOWN",
  "RADIO",
  "CHECKBOX",
  "DATE",
] as const;
export type FieldTypeName = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldTypeName, string> = {
  TEXT: "Short text",
  TEXTAREA: "Long text",
  EMAIL: "Email",
  PHONE: "Phone",
  NUMBER: "Number",
  DROPDOWN: "Dropdown",
  RADIO: "Radio buttons",
  CHECKBOX: "Checkboxes",
  DATE: "Date",
};

export const CHOICE_TYPES: string[] = ["DROPDOWN", "RADIO", "CHECKBOX"];
