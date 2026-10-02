// There must always be at least one working admin. Any action that would disable, delete or lock out an account
// asks this first: true when at least one admin is left after removing `removed` of `adminsNow`.
export function leavesAnAdmin(adminsNow: number, removed: number) {
  return adminsNow - removed >= 1;
}
