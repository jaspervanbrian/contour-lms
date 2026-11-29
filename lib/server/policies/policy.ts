type Cond<Args extends unknown[], TReturn = boolean> =
  | TReturn
  | ((...args: Args) => TReturn);

export interface PolicyActionResult {
  permission: boolean;
  invariant: Error | undefined;
  actionable: boolean;
}

export type PolicyActionFn<Args extends unknown[] = []> = (
  ...args: Args
) => PolicyActionResult;

export class PolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class PermissionDenied extends PolicyError {
  readonly kind = "permission" as const;

  constructor(message = "You do not have permission to perform this action.") {
    super(message);
  }
}

export class InvariantFailed extends PolicyError {
  readonly kind = "invariant" as const;

  constructor(readonly cause: Error) {
    super(cause.message);
  }
}

/**
 * Fluent builder for a policy action that separates authorization
 * (`allow` -> 403 PermissionDenied) from domain state invariants
 * (`require` -> 409 InvariantFailed).
 */
export function Action<Args extends unknown[] = []>() {
  let permission: Cond<Args, boolean> = false;
  const invariants: Array<Cond<Args, Error | undefined>> = [];

  return {
    allow(cond: Cond<Args, boolean>) {
      permission = cond;
      return this;
    },
    require(cond: Cond<Args, Error | undefined>) {
      invariants.push(cond);
      return this;
    },
    build(): PolicyActionFn<Args> {
      const perm = permission;
      const checks = [...invariants];

      return (...args: Args): PolicyActionResult => {
        const allowed =
          typeof perm === "function"
            ? (perm as (...a: Args) => boolean)(...args)
            : perm;

        if (!allowed) {
          return {
            actionable: false,
            permission: false,
            invariant: undefined,
          };
        }

        for (const check of checks) {
          const failed =
            typeof check === "function"
              ? (check as (...a: Args) => Error | undefined)(...args)
              : check;
          if (failed) {
            return {
              actionable: false,
              permission: true,
              invariant: failed,
            };
          }
        }

        return {
          actionable: true,
          permission: true,
          invariant: undefined,
        };
      };
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ActionMap = Record<string, PolicyActionFn<any[]>>;

export abstract class Policy<
  TRecord,
  TUser,
  TRoles extends Record<string, boolean>,
  TActions extends ActionMap,
> {
  abstract get roles(): TRoles;
  abstract get actions(): TActions;

  constructor(private readonly ctx: { record?: TRecord; user?: TUser } = {}) {}

  protected get record(): TRecord | undefined {
    return this.ctx.record;
  }

  protected get recordOrThrow(): TRecord {
    if (this.ctx.record === undefined) {
      throw new Error("Policy record was not provided.");
    }
    return this.ctx.record;
  }

  protected get user(): TUser | undefined {
    return this.ctx.user;
  }

  check<A extends keyof TActions>(
    name: A,
    ...args: Parameters<TActions[A]>
  ): boolean {
    return this.actions[name](...args).actionable;
  }

  assert<A extends keyof TActions>(
    name: A,
    ...args: Parameters<TActions[A]>
  ): void {
    const { permission, invariant } = this.actions[name](...args);

    if (!permission) throw new PermissionDenied();
    if (invariant) throw new InvariantFailed(invariant);
  }

  is(role: keyof TRoles): boolean {
    return Boolean(this.roles[role]);
  }

  not(role: keyof TRoles): boolean {
    return !this.is(role);
  }
}
