export const SCHOOL_CLASSES = [
  { value: "Class 1", label: "1st Class" },
  { value: "Class 2", label: "2nd Class" },
  { value: "Class 3", label: "3rd Class" },
  { value: "Class 4", label: "4th Class" },
  { value: "Class 5", label: "5th Class" },
  { value: "Class 6", label: "6th Class" },
  { value: "Class 7", label: "7th Class" },
  { value: "Class 8", label: "8th Class" },
  { value: "Class 9", label: "9th Class" },
  { value: "Class 10", label: "10th Class" },
  { value: "Class 11", label: "11th Class" },
  { value: "Class 12", label: "12th Class" },
] as const;

export const ALL_CLASS_VALUES: string[] = SCHOOL_CLASSES.map((c) => c.value);

const LABEL_BY_VALUE = new Map<string, string>(
  SCHOOL_CLASSES.map((c) => [c.value, c.label])
);

export function formatClassLabel(value?: string | null): string {
  if (!value) return "";
  return LABEL_BY_VALUE.get(value) ?? value;
}
