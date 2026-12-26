/** Always the same numbers for the same seed, from 0 up to 1. */
export const createRandom = (seed: number) => {
  // Lehmer's, which stays exact without any bit operation. Zero would stay zero for ever.
  let state = (Math.abs(Math.trunc(seed)) % 2_147_483_646) + 1;

  return () => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};
