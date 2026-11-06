import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_client.dart';
import '../theme/tokens.dart';
import 'common.dart';

/// Personal Cloud Storage: this account's own Google Drive (ADR 0011), as on the web app's Account page. Connecting
/// opens the system browser on Google's consent page; it comes back through sarvixcore://oauth/callback (main.dart),
/// and the status is read again then, or when the app returns to the foreground.
class StorageCard extends StatefulWidget {
  const StorageCard({super.key});

  @override
  State<StorageCard> createState() => _StorageCardState();
}

class _StorageCardState extends State<StorageCard> {
  final _api = ApiClient.instance;
  bool _busy = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    if (_api.storage.value == null) _api.refreshStorageStatus();
  }

  Future<void> _run(Future<void> Function() action, String failed) async {
    setState(() { _busy = true; _message = null; });
    try {
      await action();
    } catch (_) {
      if (mounted) setState(() => _message = failed);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _connect() => _run(() async {
        final url = await _api.driveConnectUrl();
        if (!await launchUrl(url, mode: LaunchMode.externalApplication)) throw const HttpException('no browser');
      }, 'Couldn\'t open Google sign-in. Check the connection and try again.');

  Future<void> _disconnect() async {
    final sure = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      builder: (context) => _ConfirmSheet(),
    );
    if (sure == true) await _run(_api.disconnectDrive, 'Couldn\'t disconnect. Try again.');
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return ValueListenableBuilder<StorageStatus?>(
      valueListenable: _api.storage,
      builder: (context, status, _) {
        final connected = status?.connected ?? false;
        return SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Personal Cloud Storage', style: Theme.of(context).textTheme.titleMedium),
              Text('Files you upload are kept in your own Google Drive. The app only sees the files it puts there.',
                  style: TextStyle(fontSize: 14, color: c.muted)),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: c.container,
                  borderRadius: BorderRadius.circular(Radii.card),
                  border: Border.all(color: c.line),
                ),
                child: Row(
                  children: [
                    Icon(Icons.add_to_drive_rounded, color: c.onContainer),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Google Drive', style: TextStyle(fontWeight: FontWeight.w700, color: c.onContainer)),
                          Text(
                            status == null ? 'Checking…' : connected ? status.email ?? 'Connected' : 'Not connected',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 13, color: c.onContainer),
                          ),
                        ],
                      ),
                    ),
                    if (connected) Icon(Icons.check_circle_rounded, color: c.onContainer, semanticLabel: 'Connected'),
                  ],
                ),
              ),
              if (status != null && !connected) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: c.tintPeach,
                    borderRadius: BorderRadius.circular(Radii.chip),
                    border: Border.all(color: c.line),
                  ),
                  child: Text('Connect your Google Drive before uploading files. It\'s free and stays yours.',
                      style: TextStyle(fontSize: 13, color: c.text)),
                ),
              ],
              if (_message != null) ...[
                const SizedBox(height: 8),
                Text(_message!, style: TextStyle(fontSize: 13, color: c.expense)),
              ],
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                alignment: WrapAlignment.end,
                children: [
                  if (connected) OutlinedButton(onPressed: _busy ? null : _disconnect, child: const Text('Disconnect')),
                  FilledButton.icon(
                    onPressed: _busy ? null : _connect,
                    icon: const Icon(Icons.open_in_new_rounded, size: 18),
                    label: Text(connected ? 'Reconnect' : 'Connect Google Drive'),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }
}

class _ConfirmSheet extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Disconnect Google Drive?', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            Text('Your files stay in your Drive, but the app can\'t open them until you connect the same Google account again.',
                style: TextStyle(color: c.muted)),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Keep connected')),
                const SizedBox(width: 8),
                FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Disconnect')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
