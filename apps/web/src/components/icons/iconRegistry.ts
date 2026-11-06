import {
  Activity, AlertTriangle, ArrowDown, ArrowDownLeft, ArrowDownToLine, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowRightLeft, ArrowUp,
  ArrowUpFromLine, Banknote, BarChart3, Bell, BellRing, Building2, Calculator, CalendarDays, Check, CheckCircle2,
  CircleDollarSign, CircleUser, Clock, Compass, Copy, CreditCard, DollarSign, Download, Dumbbell, Eye, EyeOff, FileText, Fingerprint, Folder,
  FolderOpen, Gift, GitFork, HandCoins, HeartPulse, HelpCircle, House, Image, IndianRupee, Info, KeyRound, Landmark, Languages,
  LayoutDashboard, LineChart, Link, List, ListChecks, Lock, LogIn, LogOut, Mail, MapPin, Menu, Minus, Moon, MoreHorizontal, Palette,
  Pencil, Phone, PiggyBank, Plane, Plus, QrCode, Radar, Receipt, RefreshCw, Scale, ScanLine, ScrollText, Search, Send, Settings, ShieldCheck,
  Smartphone, Star, Target, Trash2, TrendingUp, Trophy, Upload, User, Users, Wallet, WalletCards, X, XCircle,
  type LucideIcon,
} from "lucide-react";

// Semantic names the app uses. Code asks for a concept (<AppIcon name="wallet" />), never a specific library.
export const ICON_NAMES = [
  // General UI
  "home", "dashboard", "search", "settings", "user", "profile", "analytics", "chart", "security", "lock", "privacy", "notification",
  "alert", "success", "error", "warning", "calendar", "clock", "document", "folder", "download", "upload", "edit", "delete", "add",
  "remove", "close", "check", "arrow-left", "arrow-right", "arrow-up", "arrow-down", "menu", "more", "help", "info", "logout", "login",
  "refresh", "eye", "eye-off", "language", "theme", "appearance", "gift", "star", "trophy", "location", "mail", "key", "link", "copy",
  "image", "phone", "calculator", "activity", "list",
  // Money (generic concepts, never bank logos)
  "wallet", "bank", "bank-account", "credit-card", "debit-card", "money", "cash", "transfer", "payment", "send", "receive", "deposit",
  "withdraw", "bill", "invoice", "transaction", "receipt", "budget", "loan", "investment", "rupee", "dollar", "atm", "recharge",
  // India payments
  "upi", "qr-payment", "neft", "rtgs", "imps",
  // US payments
  "ach", "wire-transfer", "cheque",
  // App modules
  "health", "fitness", "habits", "tasks", "notes", "files", "identity", "vault", "family", "trips", "tracker", "expenses", "used-repos",
  "weight", "target", "scan", "cards", "journey",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

// Line style (Lucide): every name must have one. The default style is Cashew's Material icons (materialIcons.ts).
export const DEFAULT_ICONS: Record<IconName, LucideIcon> = {
  home: House, dashboard: LayoutDashboard, search: Search, settings: Settings, user: User, profile: CircleUser, analytics: BarChart3,
  chart: LineChart, security: ShieldCheck, lock: Lock, privacy: Fingerprint, notification: Bell, alert: BellRing, success: CheckCircle2,
  error: XCircle, warning: AlertTriangle, calendar: CalendarDays, clock: Clock, document: FileText, folder: Folder, download: Download,
  upload: Upload, edit: Pencil, delete: Trash2, add: Plus, remove: Minus, close: X, check: Check, "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight, "arrow-up": ArrowUp, "arrow-down": ArrowDown, menu: Menu, more: MoreHorizontal, help: HelpCircle, info: Info,
  logout: LogOut, login: LogIn, refresh: RefreshCw, eye: Eye, "eye-off": EyeOff, language: Languages, theme: Moon, appearance: Palette,
  gift: Gift, star: Star, trophy: Trophy, location: MapPin, mail: Mail, key: KeyRound, link: Link, copy: Copy, image: Image, phone: Phone,
  calculator: Calculator, activity: Activity, list: List,
  wallet: Wallet, bank: Landmark, "bank-account": Building2, "credit-card": CreditCard, "debit-card": CreditCard, money: CircleDollarSign,
  cash: Banknote, transfer: ArrowLeftRight, payment: HandCoins, send: Send, receive: ArrowDownLeft, deposit: ArrowDownToLine,
  withdraw: ArrowUpFromLine, bill: Receipt, invoice: FileText, transaction: ArrowRightLeft, receipt: Receipt, budget: PiggyBank,
  loan: HandCoins, investment: TrendingUp, rupee: IndianRupee, dollar: DollarSign, atm: Banknote, recharge: Smartphone,
  upi: IndianRupee, "qr-payment": QrCode, neft: ArrowRightLeft, rtgs: ArrowRightLeft, imps: ArrowRightLeft,
  ach: ArrowRightLeft, "wire-transfer": Send, cheque: ScrollText,
  health: HeartPulse, fitness: Dumbbell, habits: Target, tasks: ListChecks, notes: FileText, files: FolderOpen, identity: ShieldCheck,
  vault: Lock, family: Users, trips: Plane, tracker: Radar, expenses: Wallet, "used-repos": GitFork, weight: Scale, target: Target, scan: ScanLine, cards: WalletCards, journey: Compass,
};

// 3D style: file slugs under public/icons/3d/<slug>.webp (CC0, realvjy/3dicons). Names not listed fall back to the Cashew icons.
export const THREE_D_ICONS: Partial<Record<IconName, string>> = {
  settings: "setting", appearance: "color-palette", theme: "moon", wallet: "wallet", expenses: "wallet", money: "money", cash: "money-bag",
  budget: "money-bag", loan: "money-bag", dollar: "dollar", rupee: "rupee", "credit-card": "card", "debit-card": "card", chart: "chart",
  analytics: "chart", security: "sheild", lock: "lock", privacy: "lock", vault: "locker", success: "tick", check: "tick",
  calendar: "calender", clock: "clock", document: "file-text", invoice: "file-text", bill: "file-text", receipt: "file-text",
  folder: "folder", files: "folder", delete: "trash-can", edit: "pencil", add: "plus", search: "zoom", gift: "gift", fitness: "gym",
  health: "heart", trips: "travel", location: "map-pin", mail: "mail", star: "star", habits: "target", target: "target",
  tracker: "target", trophy: "trophy", calculator: "calculator", notes: "notebook", copy: "copy", link: "link", image: "picture",
  phone: "mobile", recharge: "mobile", help: "bulb", info: "bulb", key: "key", notification: "megaphone", alert: "megaphone",
};

// Rive style: artboards in public/icons/rive/icon-set.riv (MIT, nikkieke/rive_animated_icons). Names not listed fall back.
export type RiveArtboard = { artboard: string; stateMachine: string };
const sm1 = (artboard: string): RiveArtboard => ({ artboard, stateMachine: "State Machine 1" });
export const RIVE_ICONS: Partial<Record<IconName, RiveArtboard>> = {
  home: { artboard: "HOME", stateMachine: "HOME_interactivity" },
  search: { artboard: "SEARCH", stateMachine: "SEARCH_Interactivity" },
  settings: { artboard: "SETTINGS", stateMachine: "SETTINGS_Interactivity" },
  user: { artboard: "USER", stateMachine: "USER_Interactivity" },
  profile: { artboard: "USER", stateMachine: "USER_Interactivity" },
  notification: { artboard: "BELL", stateMachine: "BELL_Interactivity" },
  clock: { artboard: "TIMER", stateMachine: "TIMER_Interactivity" },
  more: { artboard: "Dots-CLICK", stateMachine: "State-machine" },
  mail: { artboard: "Mail-CLICK", stateMachine: "State-machine" },
  "arrow-right": { artboard: "Arrow-CLICK", stateMachine: "State-machine" },
  "arrow-up": { artboard: "arrow-up", stateMachine: "arrowUP" },
  "arrow-down": sm1("arrow-down"), add: sm1("add"), delete: sm1("archive-box"), "credit-card": sm1("card"), "debit-card": sm1("card"),
  check: sm1("check"), success: sm1("check"), close: sm1("cross"), remove: sm1("cross"), edit: sm1("edit"), security: sm1("shield"),
  analytics: sm1("graph"), chart: sm1("graph"), upload: sm1("upload"), refresh: sm1("arrow-path"), warning: sm1("warning"),
  alert: sm1("warning"), gift: sm1("gift"), location: sm1("location"), language: sm1("globe"), appearance: sm1("adjustments-horizontal"),
};
