import 'package:flutter/material.dart';

import '../models/file_item.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import '../widgets/file_preview.dart';
import '../widgets/live_state.dart';

/// Files on the phone, read only (V1): the admin's files from GET /api/files, searchable and filtered by shelf,
/// with their size, folder and date. Photos and plain text open in the app from memory (with progress and Cancel,
/// never saved); everything else, and anything past 25 MB, opens on the web. Uploading, saving to the phone and
/// sharing are on the web for now.
class FilesScreen extends StatefulWidget {
  const FilesScreen({super.key});

  @override
  State<FilesScreen> createState() => _FilesScreenState();
}

class _FilesScreenState extends State<FilesScreen>
    with LiveLoad<FilesScreen, List<FileItem>> {
  static const _maxRows = 200;
  List<FileItem> _files = const [];
  String _query = '';
  String? _shelf; // null for every shelf
  final _search = TextEditingController();

  @override
  String get cacheKey => 'files';

  @override
  void applyLive(List<FileItem> data) => _files = data;

  @override
  void initState() {
    super.initState();
    startLive(ApiClient.instance.getFiles);
    ApiClient.instance.refreshStorageStatus();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    await Future.wait([
      refreshLive(ApiClient.instance.getFiles),
      ApiClient.instance.refreshStorageStatus()
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final q = _query.trim().toLowerCase();
    final shown = [
      for (final f in _files)
        if ((_shelf == null || f.shelf == _shelf) &&
            (q.isEmpty ||
                f.name.toLowerCase().contains(q) ||
                (f.folder?.toLowerCase().contains(q) ?? false)))
          f,
    ];
    return PageFrame(
      title: 'Files',
      subtitle: awaitingFirst
          ? 'Loading your files…'
          : '${_files.length} files · read only on the phone',
      onRefresh: _load,
      children: [
        LiveStatus(
            loadedAt: loadedAt,
            failure: failure,
            loading: loading,
            onRetry: _load),
        // Google Drive holds the files: without it nothing opens (the site answers STORAGE_NOT_CONFIGURED).
        ValueListenableBuilder<StorageStatus?>(
          valueListenable: ApiClient.instance.storage,
          builder: (context, status, _) => status == null || status.connected
              ? const SizedBox.shrink()
              : const Padding(
                  padding: EdgeInsets.only(bottom: 14),
                  child: EmptyNote(
                    icon: Icons.cloud_off_rounded,
                    title: 'Google Drive isn\'t connected',
                    body:
                        'Files are kept in your own Google Drive. Connect it in Appearance › Personal Cloud Storage or on the web '
                        'to open them.',
                  ),
                ),
        ),
        if (awaitingFirst)
          const SkeletonCard(rows: 5, label: 'Loading your files')
        else if (failedFirst)
          LoadFailedCard(failure: failure!, onRetry: _load, what: 'your files')
        else if (_files.isEmpty)
          const EmptyNote(
            icon: Icons.folder_open_rounded,
            title: 'No files yet',
            body:
                'Upload photos and documents in Files on the web, and they show here.',
          ).enter(1)
        else ...[
          TextField(
            controller: _search,
            onChanged: (v) => setState(() => _query = v),
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              hintText: 'Search files',
              prefixIcon: const Icon(Icons.search_rounded),
              suffixIcon: _query.isEmpty
                  ? null
                  : IconButton(
                      tooltip: 'Clear search',
                      onPressed: () => setState(() {
                        _search.clear();
                        _query = '';
                      }),
                      icon: const Icon(Icons.close_rounded),
                    ),
            ),
          ).enter(1),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Segmented<String>(
              options: [
                ('', 'All'),
                for (final (k, label) in fileShelves) (k, label)
              ],
              value: _shelf ?? '',
              onChanged: (k) => setState(() => _shelf = k.isEmpty ? null : k),
            ),
          ),
          const SizedBox(height: 14),
          if (shown.isEmpty)
            Text(
                q.isEmpty
                    ? 'Nothing on this shelf yet.'
                    : 'No file matches "${_query.trim()}".',
                style: TextStyle(color: c.muted))
          else ...[
            SurfaceCard(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Column(
                // A long list builds a row each: the first few hundred, then search or a shelf narrows it.
                children: [
                  for (final f in shown.take(_maxRows)) _FileRow(file: f)
                ],
              ),
            ).enter(2),
            if (shown.length > _maxRows) ...[
              const SizedBox(height: 10),
              Text(
                  'Showing $_maxRows of ${shown.length}. Search or pick a shelf to find the rest.',
                  style: TextStyle(color: c.muted, fontSize: 13)),
            ],
          ],
        ],
      ],
    );
  }
}

class _FileRow extends StatelessWidget {
  const _FileRow({required this.file});
  final FileItem file;

  static const _months = [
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

  IconData get _icon => switch (file.shelf) {
        'PHOTO' => Icons.image_rounded,
        'VIDEO' => Icons.movie_rounded,
        'ZIP' => Icons.folder_zip_rounded,
        _ => Icons.description_rounded,
      };

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final added = file.added?.toLocal();
    final meta = [
      if (file.size != null) fileSize(file.size!),
      if (file.folder != null) file.folder!,
      if (added != null)
        '${added.day} ${_months[added.month - 1]} ${added.year}',
    ].join(' · ');
    final here = canPreview(file.mimeType, file.size);
    return ListTile(
      leading: Icon(_icon, color: c.accent),
      title: Text(file.name, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(meta,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(color: c.muted)),
      trailing: Icon(
          here ? Icons.chevron_right_rounded : Icons.open_in_new_rounded,
          color: c.muted),
      onTap: () => openFile(context,
          id: file.id,
          name: file.name,
          mimeType: file.mimeType,
          size: file.size,
          webPage: '/files'),
    );
  }
}
