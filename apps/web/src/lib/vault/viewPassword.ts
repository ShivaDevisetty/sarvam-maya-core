// The view password's rules, shared by Settings › Security (components/settings/ViewPasswordCard.tsx) and the server
// (lib/vault/secrets.ts setViewPassword). No "@/" imports: viewPassword.check.ts runs this under plain ts-node.
export const VIEW_PASSWORD_MIN = 8;

// What's wrong with the form so far, in the words the card shows; null where a field is fine or still empty.
// `changing` is true once a view password is set: then the current one is asked for and the new one must differ.
export function viewPasswordProblems(form: { current: string; next: string; confirm: string }, changing: boolean) {
  const next = !form.next
    ? null
    : form.next.length < VIEW_PASSWORD_MIN
      ? `Use at least ${VIEW_PASSWORD_MIN} characters.`
      : changing && form.next === form.current
        ? "Choose a different view password."
        : null;
  const confirm = form.confirm && form.confirm !== form.next ? "The new view passwords don't match." : null;
  const ready = !!form.next && !!form.confirm && !next && !confirm && (!changing || !!form.current);
  return { next, confirm, ready };
}
