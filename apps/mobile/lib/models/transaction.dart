/// Transaction models aligning with the unified Prisma schema (ExpenseTransaction and Transaction).
library;

class ExpenseTransaction {
  final String id;
  final String type; // 'EXPENSE' | 'INCOME' | 'TRANSFER'
  final String description;
  final String? merchant;
  final String? categoryId;
  final String currency; // the ExpenseCurrency enum: USD, INR, CAD, GBP, AUD, MXN
  final double amount;
  final DateTime date;
  final String accountId;
  final String? toAccountId;
  final List<String> tags;
  final String? notes;
  final bool isRecurring;
  final String? frequency;
  final DateTime? recurringEnds;
  final String? categoryName;
  final String? categoryIcon;
  final String? categoryColor;
  final String? accountName;

  const ExpenseTransaction({
    required this.id,
    required this.type,
    required this.description,
    this.merchant,
    this.categoryId,
    required this.currency,
    required this.amount,
    required this.date,
    required this.accountId,
    this.toAccountId,
    this.tags = const [],
    this.notes,
    this.isRecurring = false,
    this.frequency,
    this.recurringEnds,
    this.categoryName,
    this.categoryIcon,
    this.categoryColor,
    this.accountName,
  });

  factory ExpenseTransaction.fromJson(Map<String, dynamic> json) {
    final amt = json['amount'];
    final double parsedAmount = (amt is num)
        ? amt.toDouble()
        : double.tryParse(amt?.toString() ?? '0') ?? 0.0;

    final dateStr = json['date']?.toString() ?? '';
    final parsedDate = DateTime.tryParse(dateStr) ?? DateTime.now();

    final endStr = json['recurringEnds']?.toString();
    final parsedEnd = (endStr != null && endStr.isNotEmpty)
        ? DateTime.tryParse(endStr)
        : null;

    final cat = json['category'] as Map<String, dynamic>?;
    final acc = json['account'] as Map<String, dynamic>?;

    final rawTags = json['tags'];
    final List<String> parsedTags = (rawTags is List)
        ? rawTags.map((e) => e.toString()).toList()
        : const [];

    return ExpenseTransaction(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString().toUpperCase() ?? 'EXPENSE',
      description: json['description']?.toString() ?? '',
      merchant: json['merchant']?.toString(),
      categoryId: json['categoryId']?.toString(),
      currency: json['currency']?.toString().toUpperCase() ?? 'USD',
      amount: parsedAmount,
      date: parsedDate,
      accountId: json['accountId']?.toString() ?? '',
      toAccountId: json['toAccountId']?.toString(),
      tags: parsedTags,
      notes: json['notes']?.toString(),
      isRecurring: json['isRecurring'] == true,
      frequency: json['frequency']?.toString(),
      recurringEnds: parsedEnd,
      categoryName: cat?['name']?.toString(),
      categoryIcon: cat?['icon']?.toString(),
      categoryColor: cat?['color']?.toString(),
      accountName: acc?['name']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'type': type,
    'description': description,
    if (merchant != null) 'merchant': merchant,
    if (categoryId != null) 'categoryId': categoryId,
    'currency': currency,
    'amount': amount,
    'date':
        '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}',
    'accountId': accountId,
    if (toAccountId != null) 'toAccountId': toAccountId,
    'tags': tags,
    if (notes != null) 'notes': notes,
    'isRecurring': isRecurring,
    if (frequency != null) 'frequency': frequency,
    if (recurringEnds != null)
      'recurringEnds':
          '${recurringEnds!.year.toString().padLeft(4, '0')}-${recurringEnds!.month.toString().padLeft(2, '0')}-${recurringEnds!.day.toString().padLeft(2, '0')}',
  };
}

class ExpenseTransactionInput {
  final String type;
  final String description;
  final String? merchant;
  final String? categoryId;
  final String currency;
  final double amount;
  final DateTime date;
  final String accountId;
  final String? toAccountId;
  final List<String> tags;
  final String? notes;
  final bool isRecurring;
  final String? frequency;
  final DateTime? recurringEnds;
  // Tracking labels only (data/regional_presets.dart); the reference is stored encrypted on the server.
  final String? paymentMethod;
  final String? paymentApp;
  final String? paymentRef;
  // Quick Expense's key for this save: sent again on a retry, the server saves it once.
  final String? clientKey;

  const ExpenseTransactionInput({
    required this.type,
    required this.description,
    this.merchant,
    this.categoryId,
    this.currency = 'USD',
    required this.amount,
    required this.date,
    required this.accountId,
    this.toAccountId,
    this.tags = const [],
    this.notes,
    this.isRecurring = false,
    this.frequency,
    this.recurringEnds,
    this.paymentMethod,
    this.paymentApp,
    this.paymentRef,
    this.clientKey,
  });

  Map<String, dynamic> toJson() => {
    'type': type,
    'description': description,
    if (merchant != null && merchant!.isNotEmpty) 'merchant': merchant,
    if (categoryId != null && categoryId!.isNotEmpty) 'categoryId': categoryId,
    'currency': currency,
    'amount': amount,
    'date':
        '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}',
    'accountId': accountId,
    if (toAccountId != null && toAccountId!.isNotEmpty)
      'toAccountId': toAccountId,
    'tags': tags,
    if (notes != null && notes!.isNotEmpty) 'notes': notes,
    'isRecurring': isRecurring,
    if (frequency != null) 'frequency': frequency,
    if (paymentMethod != null && paymentMethod!.isNotEmpty) 'paymentMethod': paymentMethod,
    if (paymentApp != null && paymentApp!.isNotEmpty) 'paymentApp': paymentApp,
    if (paymentRef != null && paymentRef!.isNotEmpty) 'paymentRef': paymentRef,
    if (clientKey != null) 'clientKey': clientKey,
    if (recurringEnds != null)
      'recurringEnds':
          '${recurringEnds!.year.toString().padLeft(4, '0')}-${recurringEnds!.month.toString().padLeft(2, '0')}-${recurringEnds!.day.toString().padLeft(2, '0')}',
  };
}

