/// Account model aligning with the unified Prisma schema (ExpenseAccount).
library;

class ExpenseAccount {
  final String id;
  final String name;
  final String kind; // DEBIT, CREDIT, CASH, SAVINGS, INVESTMENT, LOAN
  final String currency;
  final double balance;
  final String? icon;
  final String? color;
  final bool archived;

  const ExpenseAccount({
    required this.id,
    required this.name,
    required this.kind,
    required this.currency,
    required this.balance,
    this.icon,
    this.color,
    this.archived = false,
  });

  factory ExpenseAccount.fromJson(Map<String, dynamic> json) {
    final bal = json['balance'] ?? json['openingBalance'];
    final double parsedBal = (bal is num)
        ? bal.toDouble()
        : double.tryParse(bal?.toString() ?? '0') ?? 0.0;
    return ExpenseAccount(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      kind: json['kind']?.toString() ?? 'DEBIT',
      currency: json['currency']?.toString() ?? 'USD',
      balance: parsedBal,
      icon: json['icon']?.toString(),
      color: json['color']?.toString(),
      archived: json['archived'] == true,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'kind': kind,
    'currency': currency,
    'balance': balance,
    if (icon != null) 'icon': icon,
    if (color != null) 'color': color,
    'archived': archived,
  };
}

