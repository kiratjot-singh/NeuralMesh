// Forgiving search: ignores case, accents, punctuation and word order, and allows one typo per word.
const clean = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const oneEditApart = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    a.slice(i + 1) === b.slice(i + 1) ||                                          // wrong letter
    a.slice(i) === b.slice(i + 1) ||                                              // missing letter
    a.slice(i + 1) === b.slice(i) ||                                              // extra letter
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) // swapped letters
  );
};

export const fuzzyMatch = (query: string, text: string) => {
  const haystack = clean(text);
  const words = haystack.split(" ");
  return clean(query)
    .split(" ")
    .every(q => haystack.includes(q) || (q.length >= 4 && words.some(w => oneEditApart(q, w))));
};
