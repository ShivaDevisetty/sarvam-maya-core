/// A file in Files, as GET /api/files sends it. Only what the phone shows is read: never the storage path, the
/// Drive id or the checksum the row also carries.
class FileItem {
  const FileItem({
    required this.id,
    required this.name,
    required this.mimeType,
    required this.shelf,
    this.size,
    this.folder,
    this.added,
  });

  final String id, name, mimeType;

  /// PHOTO, VIDEO, DOCUMENT or ZIP (the web's shelves).
  final String shelf;
  final int? size;
  final String? folder;
  final DateTime? added;

  /// Null for a hidden file (Files › View › Hidden items on the web): the phone leaves those out.
  static FileItem? fromJson(Map<String, dynamic> json) {
    if (json['hidden'] == true || json['deletedAt'] != null) return null;
    return FileItem(
      id: json['id'] as String,
      name: json['fileName'] as String? ?? 'File',
      mimeType: json['mimeType'] as String? ?? 'application/octet-stream',
      shelf: json['category'] as String? ?? 'DOCUMENT',
      size: (json['sizeBytes'] as num?)?.toInt(),
      folder: json['folder'] as String?,
      added: json['createdAt'] is String
          ? DateTime.tryParse(json['createdAt'] as String)
          : null,
    );
  }
}

/// The shelves in the web's order, with the phone's names for them.
const fileShelves = [
  ('PHOTO', 'Photos'),
  ('VIDEO', 'Videos'),
  ('DOCUMENT', 'Documents'),
  ('ZIP', 'Archives')
];

/// "1.4 MB" for a byte count.
String fileSize(int bytes) => bytes < 1024
    ? '$bytes B'
    : bytes < 1 << 20
        ? '${(bytes / 1024).toStringAsFixed(0)} KB'
        : bytes < 1 << 30
            ? '${(bytes / (1 << 20)).toStringAsFixed(1)} MB'
            : '${(bytes / (1 << 30)).toStringAsFixed(1)} GB';
