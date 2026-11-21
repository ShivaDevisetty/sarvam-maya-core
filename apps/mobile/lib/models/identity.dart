/// A document in My IDs, as GET /api/identity sends it (the IdentityRecord row and its proofs). [idNumber] is the
/// document's own number (as typed on the web), never a database id; the screen masks it until asked.
class IdentityDoc {
  const IdentityDoc({
    required this.id,
    required this.type,
    this.idNumber,
    this.issueDay,
    this.expiryDay,
    this.expiryKind = 'date',
    this.reviewState,
    this.notes,
    this.proofs = const [],
  });

  final String id, type, expiryKind;
  final String? idNumber, issueDay, expiryDay, reviewState, notes;
  final List<ProofFile> proofs;

  static String? _day(Object? v) =>
      v is String && v.length >= 10 ? v.substring(0, 10) : null;

  factory IdentityDoc.fromJson(Map<String, dynamic> json) => IdentityDoc(
        id: json['id'] as String,
        type: json['identityType'] as String? ?? 'Document',
        idNumber: (json['idNumber'] as String?)?.trim().isEmpty ?? true
            ? null
            : (json['idNumber'] as String).trim(),
        issueDay: _day(json['issueDate']),
        expiryDay: _day(json['expiryDate']),
        expiryKind: json['expiryKind'] as String? ?? 'date',
        reviewState: json['reviewState'] as String?,
        notes: (json['notes'] as String?)?.trim().isEmpty ?? true
            ? null
            : json['notes'] as String,
        proofs: [
          for (final p in (json['proofs'] as List<dynamic>?) ?? const [])
            if (p is Map<String, dynamic> && p['hidden'] != true)
              ProofFile.fromJson(p),
        ],
      );

  /// Days to the expiry day (negative: expired), or null when it never expires or has no day.
  int? daysToExpiry(DateTime today) {
    if (expiryKind != 'date' || expiryDay == null) return null;
    final d = DateTime.parse(expiryDay!);
    return DateTime.utc(d.year, d.month, d.day)
        .difference(DateTime.utc(today.year, today.month, today.day))
        .inDays;
  }
}

/// A file attached to a document (a photo or PDF in Files), opened through /api/files/<id>.
class ProofFile {
  const ProofFile(
      {required this.id,
      required this.name,
      required this.mimeType,
      this.size});
  final String id, name, mimeType;
  final int? size;

  bool get isImage => const {
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp'
      }.contains(mimeType.toLowerCase());

  factory ProofFile.fromJson(Map<String, dynamic> json) => ProofFile(
        id: json['id'] as String,
        name: json['fileName'] as String? ?? 'File',
        mimeType: json['mimeType'] as String? ?? 'application/octet-stream',
        size: (json['sizeBytes'] as num?)?.toInt(),
      );
}

/// "•••• 4821" for a document number: the last four characters of the number itself, at most, and only when the
/// number is long enough that four characters don't give it away. Short numbers show dots only.
String maskNumber(String number) {
  final n = number.replaceAll(RegExp(r'\s'), '');
  return n.length >= 8 ? '•••• ${n.substring(n.length - 4)}' : '••••';
}

/// "25 Nov 2030" for a "YYYY-MM-DD" day.
String longDay(String day) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec'
  ];
  final d = DateTime.parse(day);
  return '${d.day} ${months[d.month - 1]} ${d.year}';
}
