/// Made-up data for the design prototype, matching the web app's demo data. Nothing here reaches a server.
library;

class Money {
  const Money(this.amount, {this.currency = r'$'});
  final double amount;
  final String currency;
}

const netWorth = (
  netWorth: 65700.23,
  assets: 85490.55,
  liabilities: 19790.32,
  investments: 68250.00,
  cash: 17240.55,
  change: 17400.00,
);

class WalletCard {
  const WalletCard(this.name, this.last4, this.balance, this.colorValue);
  final String name;

  /// The account's real last four digits, when its source supplies them (the sample does); the site sends none, so
  /// live cards have null and show a neutral label instead.
  final String? last4;
  final double balance;
  final int colorValue;
}

class Wallet {
  const Wallet(this.title, this.label, this.cards, this.leatherValue);
  final String title, label;
  final List<WalletCard> cards;
  final int leatherValue;
  double get total => cards.fold(0, (sum, c) => sum + c.balance);
}

const wallets = [
  Wallet('Credit cards', 'Total balance owed', [
    WalletCard('Sapphire Preferred', '4821', 1840.12, 0xFF2563EB),
    WalletCard('Freedom Unlimited', '0094', 615.40, 0xFFEA580C),
  ], 0xFF1B1F27),
  Wallet('Debit & bank', 'Total bank balance', [
    WalletCard('PayPal', '7711', 420.00, 0xFFF4F4F1),
    WalletCard('Everyday Checking', '3305', 9870.55, 0xFF30A46C),
    WalletCard('HDFC Savings', '1128', 4210.00, 0xFF0F766E),
  ], 0xFF1E3326),
  Wallet('Everything else', 'Total other balance', [
    WalletCard('Toyota Financial', '6620', 14200.00, 0xFF0E7C66),
    WalletCard('Fidelity 401(k)', '2290', 41250.00, 0xFF1D4ED8),
    WalletCard('Robinhood', '8007', 27000.00, 0xFF14B8A6),
  ], 0xFF3A2418),
];

const moneySplit = [
  ('Bank accounts', 20.0),
  ('Investments', 61.0),
  ('Cash', 12.0),
  ('Other', 7.0),
];

class Spend {
  const Spend(this.category, this.amount);
  final String category;
  final double amount;
}

const spendMonth = (
  spent: 1499.40,
  income: 4200.00,
  saved: 2700.60,
  rate: .64,
  vsAverage: -.16,
);
/// A spending category, Sarvix's way: a picture from assets/categories (data/category_icons.dart) or an emoji
/// ("emoji:🍕"), and a colour. Editable in the prototype (Spending › Categories), in memory only.
class Category {
  Category(this.name, this.icon, this.colour);
  String name, icon;
  int colour;
}

List<Category> sampleCategories() => [
  Category('Rent', 'rent', 0xFF42A5F5),
  Category('Groceries', 'groceries', 0xFF66BB6A),
  Category('Restaurants', 'cutlery', 0xFFFFA726),
  Category('Electronics', 'laptop', 0xFF26C6DA),
  Category('Fitness', 'weight', 0xFFEF5350),
  Category('Other', 'box', 0xFF78909C),
];

const spendByCategory = [
  Spend('Rent', 1200.00),
  Spend('Groceries', 112.40),
  Spend('Restaurants', 88.30),
  Spend('Electronics', 50.96),
  Spend('Fitness', 24.99),
  Spend('Other', 22.75),
];
const sixMonths = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
const incomeByMonth = [0.0, 0.0, 0.0, 4200.0, 4200.0, 4200.0];
const spendingByMonth = [0.0, 0.0, 0.0, 1640.0, 2210.0, 1499.4];
const budgets = [
  ('Rent', 1.0),
  ('Groceries', .25),
  ('Restaurants', .35),
  ('Fuel', 0.0),
  ('Subscriptions', .27),
];

enum Due { overdue, today, later }

class Task {
  Task(
    this.title,
    this.list,
    this.due, {
    this.important = false,
    this.done = false,
  });
  final String title, list;
  final Due due;
  bool important, done; // the sample's stars and ticks change in memory only
}

List<Task> sampleTasks() => [
  Task('Fix leaking kitchen tap', 'Home', Due.overdue),
  Task('Call Amma', 'Tasks', Due.today, important: true),
  Task('Renew car insurance', 'Home', Due.today, important: true),
  Task('Prepare slides for quarterly review', 'Work', Due.later),
  Task('Buy protein powder', 'Groceries', Due.later),
  Task('Eggs, spinach, Greek yogurt', 'Groceries', Due.later),
];

const reminders = (today: 2, next: 'Call Amma');
