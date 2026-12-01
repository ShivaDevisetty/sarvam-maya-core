import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authOptions, isAuthorizedUser, isMember } from "@/lib/auth";
import { MEMBER_HOME, memberCanOpen, PATH_HEADER } from "@/lib/admins";
import { NONCE_HEADER } from "@/lib/csp";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/Sidebar";
import { AccountProvider } from "@/components/mobile/AccountChip";
import { CategoryLookProvider } from "@/components/icons/CategoryLookProvider";
import { toCategoryLook } from "@/lib/categoryLook";
import { MotionProvider } from "@/components/MotionProvider";
import { Suspense } from "react";
import { CommandPalette } from "@/components/palette/CommandPalette";
import { SearchTarget } from "@/components/palette/SearchTarget";
import { SupportDrawer } from "@/components/support/SupportDrawer";
import { QuickAddFab } from "@/components/ui/QuickAddFab";
import { SessionKeepAlive } from "@/components/SessionKeepAlive";
import { RememberMeGate } from "@/components/RememberMeGate";
import { InstallPrompt } from "@/components/InstallPrompt";
import { AppSplash } from "@/components/brand/AppSplash";
import { paletteBootScript } from "@/theme/applyPalette";
import { PaletteSync } from "@/theme/PaletteSync";
import { toNavLayout } from "@/components/sidebar/navLayout";
import { DisplayProvider } from "@/components/DisplayProvider";
import { StartPageProvider } from "@/components/StartPage";
import { TopBar } from "@/components/TopBar";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { toDisplayPrefs } from "@/lib/display";
import { dayOf, reminderDay } from "@/lib/txReminder";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  const userId = (session.user as any).id;
  const role = (session.user as any).role;
  // Admins and invited members (the sidebar keeps a member on their pages); anything else, like an old token, signs in again.
  if (!isAuthorizedUser(role)) redirect("/login");
  // A member opening any other page goes to their own before it renders (the path comes from src/middleware.ts). On
  // links within the app this layout doesn't run again; the sidebar does the same there.
  if (isMember(role) && !memberCanOpen((await headers()).get(PATH_HEADER) ?? "")) redirect(MEMBER_HOME);

  // Name and photo come from the database, not the sign-in token, so a change in Settings shows straight away.
  const { theme, accentColor, name, profilePhotoUrl, buddyOutfit, preferences, currency, dateFormat, timeFormat, lastOpenedOn } = (await prisma.user.findUnique({ where: { id: userId }, select: { theme: true, accentColor: true, name: true, profilePhotoUrl: true, buddyOutfit: true, preferences: true, currency: true, dateFormat: true, timeFormat: true, lastOpenedOn: true } })) ?? { theme: "system", accentColor: null, name: session.user.name ?? null, profilePhotoUrl: null, buddyOutfit: null, preferences: null, currency: "INR", dateFormat: "DD/MM/YYYY", timeFormat: "24h", lastOpenedOn: null };
  // The day this account last opened the app, for the "if not opened today" transaction reminder (lib/txReminder.ts):
  // written at most once a day, with raw SQL so it doesn't move the account's updatedAt, and a failure never stops the page.
  const today = reminderDay(new Date());
  if (dayOf(lastOpenedOn) !== today) await prisma.$executeRaw`UPDATE "users" SET "lastOpenedOn" = ${today}::date WHERE "id" = ${userId}`.catch(() => undefined);
  // This account's sidebar groups (Settings > Preferences > Sidebar); null = the app's own.
  const navLayout = toNavLayout((preferences as { sidebar?: unknown } | null)?.sidebar);
  // How every page shows numbers, dates and motion (Settings > Preferences and Appearance; lib/display.ts).
  const display = { ...toDisplayPrefs((preferences as { display?: unknown } | null)?.display), currency, dateFormat, timeFormat };
  // How category pictures look (Settings > Appearance > Category icons; lib/categoryLook.ts): the shape is CSS on the frame.
  const categoryLook = toCategoryLook((preferences as { categoryIcons?: unknown } | null)?.categoryIcons);

  return (
    <CategoryLookProvider initial={categoryLook}>
      <MotionProvider animations={display.animations}>
        <DisplayProvider value={display}>
          <CurrencyProvider defaultCurrency={currency || "INR"}>
          {/* Paint this account's saved colours before the sidebar renders (another laptop's cache may differ). */}
          <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: paletteBootScript({ theme, accent: accentColor }) }} />
          <PaletteSync theme={theme} accent={accentColor} />
          {/* The startup screen: inside the app only, on a cold start and right after signing in (components/brand/AppSplash.tsx). */}
          <AppSplash />
          {/* Laptops: Sarvix's frame (ADR 0024), the top bar across the top, the round rail at the left and the page's own
              rounded panel, on a grey ground. Phones: the page and the bottom bar. */}
          <AccountProvider value={{ name, avatarUrl: profilePhotoUrl }}>
          <div data-app-frame data-cat-shape={categoryLook.shape ?? undefined} className="md:min-h-dvh md:bg-surface-strong/50">
            <TopBar role={role} name={name} avatarUrl={profilePhotoUrl} navLayout={navLayout} />
            <div className="flex">
              <Sidebar role={role} userName={name} avatarUrl={profilePhotoUrl} buddyOutfit={buddyOutfit} navLayout={navLayout} />
              {/* On phones the page stops above the navigation bar (80px plus the home-indicator area). */}
              <main className="min-w-0 flex-1 overflow-x-clip pb-[calc(80px+env(safe-area-inset-bottom))] md:flex md:min-h-[calc(100dvh-76px)] md:flex-col md:py-4 md:pl-5 md:pr-4">
                {/* Where this account starts, for links like the crash page's (the role comes from the server). */}
                <StartPageProvider value={isMember(role) ? { href: MEMBER_HOME, label: "Spending" } : { href: "/dashboard", label: "Home" }}>
                  <div data-app-panel className="min-w-0 md:flex-1 md:overflow-clip md:rounded-card md:bg-[var(--bg)]">{children}</div>
                </StartPageProvider>
              </main>
            </div>
            <CommandPalette role={role} />
            <Suspense fallback={null}><SearchTarget /></Suspense>
            <SessionKeepAlive />
            <RememberMeGate />
            <InstallPrompt />
            {isMember(role) && <SupportDrawer />}
            <QuickAddFab role={role} />
          </div>
          </AccountProvider>
          </CurrencyProvider>
        </DisplayProvider>
      </MotionProvider>
    </CategoryLookProvider>
  );
}
