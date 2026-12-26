const keys = new WeakMap<object, number>();
let last = 0;

/** Something of its own for each app. */
export const readKey = (app: object) => {
  const known = keys.get(app);

  if (known !== undefined) {
    return known;
  }

  last += 1;
  keys.set(app, last);

  return last;
};
