export interface Option {
  value: string;
  label: string;
}

/** Records as the choices of a list. */
export const buildOptions = (items: { id: string; name: string }[]): Option[] =>
  items.map(({ id, name }) => ({ value: id, label: name }));
