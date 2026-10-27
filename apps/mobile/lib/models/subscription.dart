/// Subscription model aligning with the unified Prisma schema (Subscription).
library;

class Subscription {
  final String id;
  final String name;
  final double amount;
  final String currency;
  final String billingCycle;
  final DateTime? nextRenewal;
  final bool active;
  final String? notes;

  const Subscription({
    required this.id,
    required this.name,
    required this.amount,
    this.currency = 'USD',
    this.billingCycle = 'monthly',
    this.nextRenewal,
    this.active = true,
    this.notes,
  });

  factory Subscription.fromJson(Map<String, dynamic> json) {
    final amt = json['amount'];
    final double parsedAmount = (amt is num)
        ? amt.toDouble()
        : double.tryParse(amt?.toString() ?? '0') ?? 0.0;

    final renewalStr =
        json['nextRenewal']?.toString() ??
        json['nextBillingDate']?.toString();
    DateTime? parsedRenewal;
    if (renewalStr != null && renewalStr.isNotEmpty) {
      parsedRenewal = DateTime.tryParse(renewalStr);
    }

    final act = json['active'];
    final bool parsedActive = (act is bool)
        ? act
        : act?.toString().toLowerCase() != 'false';

    return Subscription(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      amount: parsedAmount,
      currency: json['currency']?.toString() ?? 'USD',
      billingCycle: json['billingCycle']?.toString() ?? 'monthly',
      nextRenewal: parsedRenewal,
      active: parsedActive,
      notes: json['notes']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'amount': amount,
    'currency': currency,
    'billingCycle': billingCycle,
    if (nextRenewal != null)
      'nextRenewal':
          '${nextRenewal!.year.toString().padLeft(4, '0')}-${nextRenewal!.month.toString().padLeft(2, '0')}-${nextRenewal!.day.toString().padLeft(2, '0')}',
    'active': active,
    if (notes != null) 'notes': notes,
  };
}

class SubscriptionInput {
  final String name;
  final double amount;
  final String currency;
  final String billingCycle;
  final DateTime? nextRenewal;
  final bool active;
  final String? notes;

  const SubscriptionInput({
    required this.name,
    required this.amount,
    this.currency = 'USD',
    this.billingCycle = 'monthly',
    this.nextRenewal,
    this.active = true,
    this.notes,
  });

  Map<String, dynamic> toJson() => {
    'name': name,
    'amount': amount,
    'currency': currency,
    'billingCycle': billingCycle,
    if (nextRenewal != null)
      'nextRenewal':
          '${nextRenewal!.year.toString().padLeft(4, '0')}-${nextRenewal!.month.toString().padLeft(2, '0')}-${nextRenewal!.day.toString().padLeft(2, '0')}',
    'active': active,
    if (notes != null && notes!.isNotEmpty) 'notes': notes,
  };
}

