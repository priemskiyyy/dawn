import { Anchor } from "@priemskiyyy/anchor";
import type { SessionAdapter, SessionAnswer } from "@priemskiyyy/anchor";
import type { SiloValue } from "@priemskiyyy/silo";
import type { User } from "src/types/User";

const answer = (user: User | undefined): SessionAnswer<User> => {
  if (user === undefined) {
    return { status: "signed-out" };
  }

  return {
    status: "signed-in",
    principal: { authority: "this phone", subject: user.id, tenant: null },
    user,
    context: null,
    guest: false,
    impersonated: false,
  };
};

/** Who is signed in. Here the phone alone decides it, where an app of yours has a provider. */
export const createAnchor = (user: SiloValue<User | undefined>) => {
  const adapter: SessionAdapter<User, SiloValue<User | undefined>> = {
    name: "phone",
    native: user,
    tokens: {},
    open: (observer) => ({
      read: async () => {
        // Unlike `hydrated`, it rejects when the disk does not answer.
        await user.reload();

        return answer(user.get());
      },
      end: () => {
        user.remove();

        return {
          local: "completed",
          remote: "not-applicable",
          navigation: null,
        };
      },
      dispose: user.subscribe(() => {
        observer.session(answer(user.get()));
      }),
    }),
  };

  return new Anchor({ adapter });
};
