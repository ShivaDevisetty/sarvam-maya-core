/// A task as the site's /api/tasks sends it (the Prisma Task row). Due dates are calendar days: the site stores
/// "YYYY-MM-DD" as that day's midnight UTC, so the day is read from the string, never moved by the phone's zone.
class LiveTask {
  const LiveTask({
    required this.id,
    required this.title,
    required this.list,
    this.notes,
    this.dueDay,
    this.reminderAt,
    this.completed = false,
    this.important = false,
  });

  final String id, title, list;
  final String? notes;

  /// "YYYY-MM-DD", or null with no due day.
  final String? dueDay;

  /// The time of day it reminds, an instant (only with a due day).
  final DateTime? reminderAt;
  final bool completed, important;

  factory LiveTask.fromJson(Map<String, dynamic> json) {
    final due = json['dueDate'];
    final at = json['reminderAt'];
    return LiveTask(
      id: json['id'] as String,
      title: json['title'] as String? ?? '',
      list: json['list'] as String? ?? 'Tasks',
      notes: json['notes'] as String?,
      dueDay: due is String && due.length >= 10 ? due.substring(0, 10) : null,
      reminderAt: at is String ? DateTime.tryParse(at) : null,
      completed: json['completed'] == true,
      important: json['important'] == true,
    );
  }

  LiveTask copyWith(
          {String? title, String? list, bool? completed, bool? important}) =>
      LiveTask(
        id: id,
        title: title ?? this.title,
        list: list ?? this.list,
        notes: notes,
        dueDay: dueDay,
        reminderAt: reminderAt,
        completed: completed ?? this.completed,
        important: important ?? this.important,
      );

  /// Days from [today] to the due day: negative is late, 0 is today, null with no due day.
  int? daysUntil(DateTime today) {
    final d = dueDay == null ? null : DateTime.tryParse(dueDay!);
    if (d == null) return null;
    // UTC days: a local day across a clock change is 23 or 25 hours long, which would miscount.
    return DateTime.utc(d.year, d.month, d.day)
        .difference(DateTime.utc(today.year, today.month, today.day))
        .inDays;
  }
}

/// "YYYY-MM-DD" for a calendar day.
String dayKey(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
