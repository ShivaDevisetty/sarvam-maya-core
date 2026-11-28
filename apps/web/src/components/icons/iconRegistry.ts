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

// Line style (Lucide): every name must have one. The Rounded style draws from roundedIcons.ts.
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
