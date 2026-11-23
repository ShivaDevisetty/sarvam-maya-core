class Remittance {
  final String id;
  final String recipientAlias;
  final String sourceCurrency;
  final String destinationCurrency;
  final double sourceAmount;
  final double destinationAmount;
  final double feeAmount;
  final double? effectiveRate;
  final String status;
  final DateTime? sentOn;
  final DateTime? estimatedOn;
  final DateTime? settledOn;

  const Remittance(
      {required this.id,
      required this.recipientAlias,
      required this.sourceCurrency,
      required this.destinationCurrency,
      required this.sourceAmount,
      required this.destinationAmount,
      required this.feeAmount,
      this.effectiveRate,
      required this.status,
      this.sentOn,
      this.estimatedOn,
      this.settledOn});

  factory Remittance.fromJson(Map<String, dynamic> json) => Remittance(
        id: json['id']?.toString() ?? '',
        recipientAlias: json['recipientAlias']?.toString() ?? '',
        sourceCurrency: json['sourceCurrency']?.toString() ?? 'USD',
        destinationCurrency: json['destinationCurrency']?.toString() ?? 'INR',
        sourceAmount: _number(json['sourceAmount']),
        destinationAmount: _number(json['destinationAmount']),
        feeAmount: _number(json['feeAmount']),
        effectiveRate: json['effectiveRate'] == null
            ? null
            : _number(json['effectiveRate']),
        status: json['status']?.toString() ?? 'PLANNED',
        sentOn: _date(json['sentOn']),
        estimatedOn: _date(json['estimatedOn']),
        settledOn: _date(json['settledOn']),
      );
}

DateTime? _date(Object? value) =>
    value == null ? null : DateTime.tryParse(value.toString());

double _number(Object? value) => value is num
    ? value.toDouble()
    : double.tryParse(value?.toString() ?? '') ?? 0;
