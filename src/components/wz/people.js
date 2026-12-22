// How many people wrote this. APA author strings are "Surname, I.-I., Surname, I."; each
// person is one ", initials" run. `people` overrides it where APA itself cuts the list.
const INITIALS = /,\s(?:[A-ZÄÖÜ]\.[\s-]?)+/g;
export const people = (p) => p.people ?? (p.authors.match(INITIALS) || []).length;
