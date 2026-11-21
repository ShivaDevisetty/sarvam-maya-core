import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_client.dart';
import '../services/live_load.dart';
import '../services/secure_screen.dart';
import '../theme/tokens.dart';

/// The largest file the phone opens in its own preview; bigger ones open on the web.
const previewLimit = 25 << 20;

/// What the phone can show itself: photos and plain text. Everything else (PDFs, videos, documents) opens on the
/// web, where the browser has its own sign-in; the app never puts its session in a link.
bool canPreview(String mimeType, int? size) {
  final m = mimeType.toLowerCase();
  final kind = m.startsWith('image/') &&
          const {'image/jpeg', 'image/png', 'image/gif', 'image/webp'}
              .contains(m) ||
      m == 'text/plain' ||
      m == 'text/csv';
  return kind && (size == null || size <= previewLimit);
}

/// Opens a file from the site: in the app when it can ([canPreview]), else a note with a link to [webPage] (a
/// page of the web app, e.g. "/files").
Future<void> openFile(BuildContext context,
    {required String id,
    required String name,
    required String mimeType,
    int? size,
    required String webPage}) {
  if (!canPreview(mimeType, size)) {
    return _openOnWeb(context, name, webPage,
        tooLarge: size != null && size > previewLimit);
  }
  return Navigator.of(context).push(MaterialPageRoute<void>(
    fullscreenDialog: true,
    builder: (_) => FilePreviewPage(
        id: id, name: name, mimeType: mimeType, webPage: webPage),
  ));
}

Future<void> _openOnWeb(BuildContext context, String name, String webPage,
        {bool tooLarge = false}) =>
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(name, maxLines: 2, overflow: TextOverflow.ellipsis),
        content: Text(tooLarge
            ? 'This file is too large to open on the phone. Open it in Sarvix Core on the web.'
            : 'The phone can\'t show this kind of file. Open it in Sarvix Core on the web.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Close')),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              launchUrl(Uri.parse('${ApiClient.instance.baseUrl}$webPage'),
                  mode: LaunchMode.externalApplication);
            },
            child: const Text('Open on the web'),
          ),
        ],
      ),
    );

/// A photo or text file shown full screen: downloaded into memory with progress and Cancel, never saved, kept out
/// of screenshots on Android, and gone when the page closes.
class FilePreviewPage extends StatefulWidget {
  const FilePreviewPage(
      {super.key,
      required this.id,
      required this.name,
      required this.mimeType,
      required this.webPage});
  final String id, name, mimeType, webPage;

  @override
  State<FilePreviewPage> createState() => _FilePreviewPageState();
}

class _FilePreviewPageState extends State<FilePreviewPage> {
  final _stop = Completer<void>();
  Uint8List? _bytes;
  Object? _error;
  int _received = 0;
  int? _total;

  @override
  void initState() {
    super.initState();
    SecureScreen.hold();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _error = null;
      _received = 0;
    });
    try {
      final bytes = await ApiClient.instance.fetchFile(widget.id,
          maxBytes: previewLimit,
          cancel: _stop.future, onProgress: (got, total) {
        if (!mounted) return;
        setState(() {
          _received = got;
          _total = total;
        });
      });
      if (mounted) setState(() => _bytes = bytes);
    } on DownloadCancelled {
      // Closed: nothing to show.
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  void dispose() {
    if (!_stop.isCompleted) _stop.complete();
    _bytes = null;
    SecureScreen.release();
    super.dispose();
  }

  String _why(Object e) => switch (e) {
        FileTooLarge() =>
          'This file is too large to open on the phone. Open it in Sarvix Core on the web.',
        HttpException(status: 404) =>
          'This file is no longer in Files, or its storage is missing it.',
        HttpException(code: HttpException.storageNotConfigured) =>
          'Google Drive isn\'t connected, so the file can\'t be reached. Connect it in Files on the web.',
        _ => LoadFailure.of(e).reason,
      };

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final bytes = _bytes, error = _error;
    Widget body;
    if (error != null) {
      body = Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.cloud_off_rounded, size: 36, color: c.accent),
            const SizedBox(height: 10),
            Text(_why(error), textAlign: TextAlign.center),
            const SizedBox(height: 14),
            if (error is! FileTooLarge)
              FilledButton(onPressed: _load, child: const Text('Retry')),
            TextButton(
              onPressed: () => launchUrl(
                  Uri.parse('${ApiClient.instance.baseUrl}${widget.webPage}'),
                  mode: LaunchMode.externalApplication),
              child: const Text('Open on the web'),
            ),
          ],
        ),
      );
    } else if (bytes == null) {
      final total = _total;
      body = Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Semantics(
              label: 'Downloading ${widget.name}',
              child: LinearProgressIndicator(
                  value:
                      total == null || total == 0 ? null : _received / total),
            ),
            const SizedBox(height: 12),
            Text(
                total == null
                    ? _size(_received)
                    : '${_size(_received)} of ${_size(total)}',
                style: TextStyle(color: c.muted)),
            const SizedBox(height: 8),
            TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel')),
          ],
        ),
      );
    } else if (widget.mimeType.startsWith('image/')) {
      body = InteractiveViewer(
        maxScale: 5,
        child: Image.memory(bytes,
            gaplessPlayback: true,
            semanticLabel: widget.name,
            errorBuilder: (_, __, ___) =>
                const Text('This picture couldn\'t be shown.')),
      );
    } else {
      body = SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Text(utf8.decode(bytes, allowMalformed: true)),
      );
    }
    return Scaffold(
      appBar: AppBar(
          title:
              Text(widget.name, maxLines: 1, overflow: TextOverflow.ellipsis)),
      body: Center(child: body),
    );
  }
}

/// "1.4 MB" for a byte count.
String _size(int bytes) => bytes < 1024
    ? '$bytes B'
    : bytes < 1 << 20
        ? '${(bytes / 1024).toStringAsFixed(0)} KB'
        : '${(bytes / (1 << 20)).toStringAsFixed(1)} MB';
