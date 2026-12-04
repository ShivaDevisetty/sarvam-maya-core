/// The signed-in account's fields the phone shows and edits: the admin's from GET /api/settings (the web app's Settings), a
/// member's own from GET /api/account (ADR 0028), which has no phone number or alerts.
class AccountSettings {
  const AccountSettings({
    required this.name,
    required this.email,
    required this.role,
    this.nickname,
    this.phoneNumber,
    this.profilePhotoUrl,
    this.country,
    this.timezone,
    this.currency,
    this.dateFormat,
    this.timeFormat,
    this.theme,
    this.accentColor,
    this.txReminder = false,
    this.notifyIdExpiry = false,
    this.notifyTaskReminders = false,
    this.bills,
  });

  final String name;
  final String email;
  final String role;
  final String? nickname;
  final String? phoneNumber;
  final String? profilePhotoUrl;
  final String? country;
  final String? timezone;
  final String? currency;
  final String? dateFormat;
  final String? timeFormat;

  /// 'light' | 'dark' | 'system' (the web's THEME_PREFS), account-wide.
  final String? theme;

  /// '#RRGGBB' or null for the default accent, account-wide.
  final String? accentColor;
  final bool txReminder;
  final bool notifyIdExpiry;
  final bool notifyTaskReminders;

  /// The BILLS notification preference (Upcoming bills): null when never saved, which the web treats as on.
  final NotificationPref? bills;

  bool get isAdmin => role == 'ADMIN';

  factory AccountSettings.fromJson(Map<String, dynamic> json) {
    final p = (json['profile'] as Map?)?.cast<String, dynamic>() ?? const {};
    final prefs = (json['notifications'] as List?) ?? const [];
    NotificationPref? bills;
    for (final item in prefs) {
      if (item is Map && item['module'] == 'BILLS') bills = NotificationPref.fromJson(item.cast<String, dynamic>());
    }
    String? text(String key) {
      final v = p[key];
      return v is String && v.trim().isNotEmpty ? v : null;
    }

    return AccountSettings(
      name: text('name') ?? '',
      email: text('email') ?? '',
      role: text('role') ?? 'MEMBER',
      nickname: text('nickname'),
      phoneNumber: text('phoneNumber'),
      profilePhotoUrl: text('profilePhotoUrl'),
      country: text('country'),
      timezone: text('timezone'),
      currency: text('currency'),
      dateFormat: text('dateFormat'),
      timeFormat: text('timeFormat'),
      theme: text('theme'),
      accentColor: text('accentColor'),
      txReminder: p['txReminder'] == true,
      notifyIdExpiry: p['notifyIdExpiry'] == true,
      notifyTaskReminders: p['notifyTaskReminders'] == true,
      bills: bills,
    );
  }
}

class NotificationPref {
  const NotificationPref({required this.enabled, this.timingHours = 24});
  final bool enabled;
  final int timingHours;

  factory NotificationPref.fromJson(Map<String, dynamic> json) => NotificationPref(
        enabled: json['enabled'] != false,
        timingHours: (json['timingHours'] as num?)?.toInt() ?? 24,
      );
}

/// GET /api/storage/backup (the admin's): whether Drive is connected and the newest backup there.
class BackupStatus {
  const BackupStatus({required this.connected, this.lastAt, this.lastSize, this.error});
  final bool connected;
  final DateTime? lastAt;
  final int? lastSize;
  final String? error;

  factory BackupStatus.fromJson(Map<String, dynamic> json) {
    final last = (json['last'] as Map?)?.cast<String, dynamic>();
    return BackupStatus(
      connected: json['connected'] == true,
      lastAt: last == null ? null : DateTime.tryParse('${last['at']}'),
      lastSize: (last?['size'] as num?)?.toInt(),
      error: json['error'] as String?,
    );
  }
}
