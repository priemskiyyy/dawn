import { isPromiseLike } from "src/utils/common/isPromiseLike";

const raise = (error: unknown): never => {
  throw error;
};

/** `then` for what may be over already. Only what takes time is waited for, so the rest is done when this comes back. */
export const afterwards = <Answer, Result>(
  work: () => Answer | PromiseLike<Answer>,
  next: (answer: Answer) => Result | Promise<Result>,
  fail: (error: unknown) => Result | Promise<Result> = raise,
): Result | Promise<Result> => {
  let answer: Answer | PromiseLike<Answer>;

  try {
    answer = work();
  } catch (error) {
    return fail(error);
  }

  if (isPromiseLike(answer)) {
    return Promise.resolve(answer).then(next, fail);
  }

  return next(answer);
};
