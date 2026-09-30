import { Archive, ArrowUpRight, BadgeCheck, Blocks, BookOpen, ChevronRight, CircleHelp, Cloud, KeyRound, LockKeyhole, Radio, Search, ShieldCheck, Smartphone, Sparkles, UsersRound, Wifi } from "lucide-react";

const vaultUrl = "https://localhost:8443";

const itemTypes = [
  { title: "Logins", detail: "Usernames, passwords, URLs", icon: KeyRound, tone: "from-accent to-accent2" },
  { title: "Cards", detail: "Payment and identity cards", icon: BadgeCheck, tone: "from-cyan-400 to-blue-500" },
  { title: "Identities", detail: "Personal information", icon: UsersRound, tone: "from-emerald-400 to-teal-500" },
  { title: "Secure notes", detail: "Private text and recovery codes", icon: BookOpen, tone: "from-amber-400 to-orange-500" },
];

const securityFeatures = [
  ["Encrypted at rest", "Vaultwarden owns encryption and vault keys."],
  ["TOTP codes", "Store secrets and generate live six-digit codes."],
  ["Password history", "Previous passwords stay attached to each item."],
  ["Trash and recovery", "Soft-delete items before permanent cleanup."],
];

export default function VaultPage() {
  return (
    <div className="min-h-screen p-5 sm:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="relative mb-8 overflow-hidden rounded-[30px] border border-glass/70 bg-[#16181b] p-6 text-white shadow-[0_25px_80px_color-mix(in_oklab,var(--text)_28%,transparent)] sm:p-9">
          <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-accent/30 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
            <div>
              <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300"><Sparkles size={15} /> Private command center</p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Vault</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/65">One secure home for logins, cards, identities, and notes. Your actual encrypted vault stays inside Vaultwarden and remains compatible with official Bitwarden clients.</p>
            </div>
            <a href={vaultUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-[#16181b] shadow-lg shadow-black/20 transition hover:-translate-y-0.5"><LockKeyhole size={17} /> Open secure vault <ArrowUpRight size={16} /></a>
          </div>
        </header>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatusCard icon={<ShieldCheck size={18} />} label="Encryption" value="Vaultwarden protected" tone="text-emerald-600" />
          <StatusCard icon={<Wifi size={18} />} label="Live sync" value="WebSocket enabled" tone="text-cyan-600" />
          <StatusCard icon={<Smartphone size={18} />} label="Clients" value="Bitwarden compatible" tone="text-accent" />
        </div>

        <section className="mb-6 rounded-card border border-glass/70 bg-glass/50 p-5 shadow-sm backdrop-blur-xl sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Your collection</p><h2 className="mt-1 text-xl font-semibold">Four ways to keep things close</h2></div><div className="flex items-center gap-2 rounded-xl bg-glass/65 px-3 py-2 text-sm text-gray-400"><Search size={16} /><span>Search inside secure vault</span></div></div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{itemTypes.map((item) => { const Icon = item.icon; return <a href={vaultUrl} target="_blank" rel="noreferrer" key={item.title} className="group relative overflow-hidden rounded-[22px] border border-glass/75 bg-glass/55 p-4 transition hover:-translate-y-1 hover:bg-glass/80"><div className={`mb-8 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${item.tone} text-white shadow-lg`}><Icon size={20} /></div><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-xs text-gray-500">{item.detail}</p><ChevronRight className="absolute bottom-4 right-4 text-gray-300 transition group-hover:translate-x-1 group-hover:text-accent" size={17} /></a>; })}</div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-card border border-glass/70 bg-glass/50 p-5 shadow-sm backdrop-blur-xl sm:p-6"><div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Security layer</p><h2 className="mt-1 text-xl font-semibold">Built for sensitive things</h2></div><LockKeyhole className="text-accent" size={22} /></div><div className="grid gap-3 sm:grid-cols-2">{securityFeatures.map(([title, detail]) => <div key={title} className="rounded-card bg-surface-muted p-4"><p className="text-sm font-medium">{title}</p><p className="mt-1 text-xs leading-5 text-gray-500">{detail}</p></div>)}</div><div className="mt-5 rounded-card border border-amber-200/70 bg-amber-50/60 p-4 text-xs leading-5 text-amber-800"><strong>Two-step login:</strong> Vaultwarden supports account-level 2FA options such as authenticator apps, email, YubiKey, and WebAuthn/FIDO2 where enabled in the Vaultwarden web vault.</div></section>

          <section className="rounded-card border border-glass/70 bg-glass/50 p-5 shadow-sm backdrop-blur-xl sm:p-6"><div className="mb-5 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/10 text-accent"><Blocks size={19} /></div><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Connected clients</p><h2 className="mt-1 text-xl font-semibold">Take it everywhere</h2></div></div><div className="space-y-3">{[["Browser extension", "Official Bitwarden extension", KeyRound], ["Desktop and mobile", "Live sync across devices", Smartphone], ["Web vault", "Self-hosted at localhost:8443", Cloud]].map(([label, detail, Icon]) => <div key={String(label)} className="flex items-center gap-3 rounded-card bg-surface-muted p-3"><Icon className="text-accent" size={18} /><div className="flex-1"><p className="text-sm font-medium">{label as string}</p><p className="text-xs text-gray-500">{detail as string}</p></div><span className="h-2 w-2 rounded-full bg-emerald-500" /></div>)}</div><a href={vaultUrl} target="_blank" rel="noreferrer" className="mt-5 flex items-center justify-between rounded-card bg-accent px-4 py-3 text-sm font-medium text-on-accent shadow-lg shadow-accent/20">Manage vault settings <ArrowUpRight size={16} /></a></section>
        </div>

        <footer className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-500"><span className="flex items-center gap-2"><Archive size={14} /> Self-hosted storage</span><span className="flex items-center gap-2"><Radio size={14} /> Push and WebSocket sync</span><span className="flex items-center gap-2"><CircleHelp size={14} /> Vault data never enters dashboard Prisma</span></footer>
      </div>
    </div>
  );
}

function StatusCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: string }) { return <div className="flex items-center gap-3 rounded-card border border-glass/70 bg-glass/50 p-4 shadow-sm"><span className={tone}>{icon}</span><div><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div></div>; }
