import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/sample.dart';
import '../models/task.dart';
import '../services/api_client.dart';
import '../services/live_load.dart';
import '../theme/tokens.dart';
import '../widgets/category.dart';
import '../widgets/common.dart';
import '../widgets/live_state.dart';

/// What To-Do shows from the site.
typedef _TodoData = ({List<LiveTask> tasks, List<String> lists});

/// One row: a task from the site, or (signed out, Look around) a sample one.
class _Row {
  _Row.live(LiveTask this.live) : sample = null;
  _Row.sample(Task this.sample) : live = null;
  LiveTask? live;
  final Task? sample;

  String get key => live?.id ?? 'sample:${sample!.title}';
  String get title => live?.title ?? sample!.title;
  String get list => live?.list ?? sample!.list;
  bool get done => live?.completed ?? sample!.done;
  bool get important => live?.important ?? sample!.important;

  set done(bool v) => live == null ? sample!.done = v : live = live!.copyWith(completed: v);
  set important(bool v) => live == null ? sample!.important = v : live = live!.copyWith(important: v);

  /// Days to the due day: negative is late, 0 is today, null with none (the sample's "later").
  int? daysUntil(DateTime today) => live != null
      ? live!.daysUntil(today)
      : switch (sample!.due) { Due.overdue => -2, Due.today => 0, Due.later => null };
}

/// To-Do: tap the circle (or swipe right) to complete a task, the star to mark it important, the task to edit or
/// delete it, drag to reorder. Completed tasks fade and strike through, then drop to the bottom. Signed in it is
/// the admin's own list from the site (members never see it); signed out, the sample list in memory.
class TodoScreen extends StatefulWidget {
  const TodoScreen({super.key});

  @override
  State<TodoScreen> createState() => _TodoScreenState();
}

class _TodoScreenState extends State<TodoScreen> with LiveLoad<TodoScreen, _TodoData> {
  final _api = ApiClient.instance;
  List<_Row> _rows = [];
  List<String> _lists = const ['Tasks'];
  String? _filter; // a list's name, or null for every list

  @override
  String get cacheKey => 'todo';

  @override
  void applyLive(_TodoData d) {
    _rows = [for (final t in d.tasks) _Row.live(t)];
    _lists = d.lists.isEmpty ? const ['Tasks'] : d.lists;
    if (_filter != null && !_lists.contains(_filter)) _filter = null;
  }

  @override
  void initState() {
    super.initState();
    if (!isLive) {
      _rows = [for (final t in sampleTasks()) _Row.sample(t)];
      _lists = {for (final r in _rows) r.list}.toList();
    }
    startLive(_fetch);
  }

  static Future<_TodoData> _fetch() async {
    final api = ApiClient.instance;
    final r = await Future.wait<Object>([api.getTasks(), api.getTaskLists()]);
    return (tasks: r[0] as List<LiveTask>, lists: r[1] as List<String>);
  }

  Future<void> _loadData() => refreshLive(_fetch);

  // The cache follows each change, so coming back to the tab shows the list as it is now.
  void _remember() {
    if (!isLive) return;
    LiveCache.write(cacheKey, (tasks: [for (final r in _rows) r.live!], lists: _lists), loadedAt ?? DateTime.now());
  }

  /// Sends a change the screen already shows. If the site refuses it, the change is undone and the reason shown;
  /// a task that's gone (deleted on another device) reloads the list.
  Future<void> _send(Future<void> Function() call, {required VoidCallback undo, required String failed}) async {
    try {
      await call().timeout(liveTimeout);
      if (mounted) setState(_remember);
    } catch (e) {
      if (!mounted) return;
      setState(undo);
      var text = failed;
      final why = LoadFailure.of(e);
      if (why == LoadFailure.offline) text = "$failed You're offline.";
      if (why == LoadFailure.timeout) text = '$failed The site took too long to answer.';
      if (e is HttpException && e.status == 400) text = e.message; // the site's own words: "A task needs a title"
      if (e is HttpException && e.status == 404) {
        text = 'That task was changed or deleted on another device.';
        _loadData();
      }
      if (e is HttpException && e.status == 401) {
        // Over (the app returns to sign-in) or only not this account's: the site decides, never a guess.
        try {
          if (await _api.stillSignedIn()) text = LoadFailure.forbidden.reason;
        } catch (_) {}
        if (!mounted) return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    }
  }

  void _settleDone() {
    // Let the check animation play, then move finished tasks below the open ones (as the site orders them).
    Future.delayed(Motion.slow, () {
      if (!mounted) return;
      setState(() => _rows = [..._rows.where((r) => !r.done), ..._rows.where((r) => r.done)]);
    });
  }

  void _toggle(_Row r) {
    final was = r.done;
    setState(() => r.done = !was);
    _settleDone();
    final live = r.live;
    if (live == null) return;
    _send(() async => r.live = await _api.updateTask(live.id, {'completed': !was}),
        undo: () => r.done = was, failed: "Couldn't save that.");
  }

  void _star(_Row r) {
    final was = r.important;
    setState(() => r.important = !was);
    final live = r.live;
    if (live == null) return;
    _send(() async => r.live = await _api.updateTask(live.id, {'important': !was}),
        undo: () => r.important = was, failed: "Couldn't save that.");
  }

  void _reorder(int from, int to) {
    final before = [..._rows];
    setState(() => _rows.insert(to, _rows.removeAt(from)));
    if (!isLive) return;
    _send(() => _api.reorderTasks([for (final r in _rows) r.live!.id]),
        undo: () => _rows = before, failed: "Couldn't save the order.");
  }

  // The add button: a new task at the top (the site puts it first in a hand-made order too).
  Future<void> _newTask() async {
    final draft = await showModalBottomSheet<_Draft>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: context.colors.bg,
      builder: (_) => _TaskSheet(lists: _lists, initialList: _filter ?? _lists.first),
    );
    if (draft == null || !mounted) return;
    if (!isLive) {
      setState(() => _rows.insert(0, _Row.sample(Task(draft.title, draft.list, Due.later, important: draft.important))));
      return;
    }
    _Row? added;
    await _send(() async {
      final t = await _api.createTask(
          title: draft.title, list: draft.list, important: draft.important, dueDay: draft.dueDay, notes: draft.notes);
      setState(() => _rows.insert(0, added = _Row.live(t)));
    }, undo: () => _rows.remove(added), failed: "Couldn't add the task.");
  }

  // Tap a task: edit it, or delete it (after asking).
  Future<void> _edit(_Row r) async {
    final live = r.live;
    if (live == null) return;
    final draft = await showModalBottomSheet<_Draft>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: context.colors.bg,
      builder: (_) => _TaskSheet(lists: {..._lists, live.list}.toList(), initialList: live.list, task: live),
    );
    if (draft == null || !mounted) return;
    if (draft.delete) return _delete(r);
    final changes = <String, Object?>{
      if (draft.title != live.title) 'title': draft.title,
      if ((draft.notes ?? '') != (live.notes ?? '')) 'notes': draft.notes ?? '',
      if (draft.list != live.list) 'list': draft.list,
      if (draft.important != live.important) 'important': draft.important,
      if (draft.dueDay != live.dueDay) 'dueDate': draft.dueDay ?? '',
      // A new day without a time drops the old time (the site's rule), so the time moves to the new day.
      if (draft.dueDay != live.dueDay && draft.dueDay != null && live.reminderAt != null)
        'reminderAt': _sameTimeOn(draft.dueDay!, live.reminderAt!),
    };
    if (changes.isEmpty) return;
    final before = r.live;
    await _send(() async {
      final t = await _api.updateTask(live.id, changes);
      setState(() => r.live = t);
    }, undo: () => r.live = before, failed: "Couldn't save the task.");
  }

  static String _sameTimeOn(String day, DateTime at) {
    final d = DateTime.parse(day), t = at.toLocal();
    return DateTime(d.year, d.month, d.day, t.hour, t.minute).toUtc().toIso8601String();
  }

  Future<void> _delete(_Row r) async {
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete this task?'),
        content: Text('"${r.title}" will be gone from every device. This can\'t be undone.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Keep it')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: AppColors.danger),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (sure != true || !mounted) return;
    final at = _rows.indexOf(r);
    setState(() => _rows.remove(r));
    await _send(() => _api.deleteTask(r.live!.id),
        undo: () => _rows.insert(at.clamp(0, _rows.length), r), failed: "Couldn't delete the task.");
  }

  // A list's picture and colour: tap its name on any task.
  Future<void> _editLook(String list) async {
    if (await editCategory(context, listLook(list), title: 'List picture', nameEditable: false) == true) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final today = DateTime.now();
    final shown = _filter == null ? _rows : _rows.where((r) => r.list == _filter).toList();
    final open = _rows.where((t) => !t.done).length;
    // A hand-made order is saved for the whole list, so it can be set only while every list shows.
    final canReorder = _filter == null;
    return PageFrame(
      title: 'To-Do',
      subtitle: awaitingFirst
          ? 'Loading your tasks…'
          : isLive
              ? (loading ? 'Refreshing from server…' : '$open open · tap a task to edit, swipe right to complete')
              : '$open open · swipe right or tap to complete, drag to reorder',
      fab: failedFirst || awaitingFirst ? null : Fab(label: 'New task', onPressed: _newTask),
      onRefresh: isLive ? _loadData : null,
      children: [
        if (isLive) LiveStatus(loadedAt: loadedAt, failure: failure, loading: loading, onRetry: _loadData),
        if (awaitingFirst)
          const SkeletonCard(rows: 4, label: 'Loading your tasks')
        else if (failedFirst)
          LoadFailedCard(failure: failure!, onRetry: _loadData, what: 'your tasks')
        else ...[
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              _SmartTile(
                label: 'Today',
                count: _rows.where((t) => !t.done && (t.daysUntil(today) ?? 1) <= 0).length,
                color: AppColors.chart[0],
                icon: Icons.today_rounded,
              ),
              _SmartTile(
                label: 'Overdue',
                count: _rows.where((t) => !t.done && (t.daysUntil(today) ?? 0) < 0).length,
                color: AppColors.danger,
                icon: Icons.warning_amber_rounded,
              ),
              _SmartTile(
                label: 'Important',
                count: _rows.where((t) => !t.done && t.important).length,
                color: AppColors.warning,
                icon: Icons.star_rounded,
              ),
              _SmartTile(
                label: 'Completed',
                count: _rows.where((t) => t.done).length,
                color: c.muted,
                icon: Icons.done_all_rounded,
              ),
            ],
          ).enter(1),
          if (_lists.length > 1) ...[
            const SizedBox(height: 14),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Segmented<String>(
                options: [('', 'All lists'), for (final l in _lists) (l, l)],
                value: _filter ?? '',
                onChanged: (l) => setState(() => _filter = l.isEmpty ? null : l),
              ),
            ),
          ],
          const SizedBox(height: 18),
          if (shown.isEmpty)
            EmptyNote(
              icon: Icons.task_alt_rounded,
              title: _filter == null ? 'Nothing to do' : 'Nothing in $_filter',
              body: 'Add a task with the button below.',
            ).enter(2)
          else
            SurfaceCard(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: ReorderableListView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                buildDefaultDragHandles: false,
                itemCount: shown.length,
                onReorderItem: canReorder ? _reorder : (_, __) {},
                itemBuilder: (context, i) {
                  final t = shown[i];
                  return Dismissible(
                    key: ValueKey(t.key),
                    direction: t.done ? DismissDirection.none : DismissDirection.startToEnd,
                    confirmDismiss: (_) async {
                      _toggle(t);
                      return false; // the row stays; it animates to done instead of disappearing
                    },
                    background: Container(
                      alignment: Alignment.centerLeft,
                      padding: const EdgeInsets.only(left: 22),
                      color: AppColors.success.withValues(alpha: .18),
                      child: const Icon(Icons.check_rounded, color: AppColors.success),
                    ),
                    child: _TaskRow(
                      index: i,
                      row: t,
                      today: today,
                      canReorder: canReorder,
                      onToggle: () => _toggle(t),
                      onStar: () => _star(t),
                      onEdit: t.live == null ? null : () => _edit(t),
                      onList: () => _editLook(t.list),
                    ).enter(i + 2),
                  );
                },
              ),
            ).enter(2),
        ],
      ],
    );
  }
}

class _SmartTile extends StatelessWidget {
  const _SmartTile({
    required this.label,
    required this.count,
    required this.color,
    required this.icon,
  });
  final String label;
  final int count;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 150,
    child: SurfaceCard(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          CircleAvatar(
            radius: 16,
            backgroundColor: color,
            child: Icon(icon, size: 17, color: Colors.white),
          ),
          const SizedBox(width: 8),
          // The label side shrinks (and truncates) so a longer word or a wider font can't overflow the tile.
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                AnimatedSwitcher(
                  duration: Motion.medium,
                  transitionBuilder: (child, a) => ScaleTransition(
                    scale: a,
                    child: FadeTransition(opacity: a, child: child),
                  ),
                  child: Text(
                    '$count',
                    key: ValueKey(count),
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
                Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

/// A task: the circle, its title with the due day and list under it, the star, and the drag handle.
class _TaskRow extends StatelessWidget {
  const _TaskRow({
    required this.index,
    required this.row,
    required this.today,
    required this.canReorder,
    required this.onToggle,
    required this.onStar,
    required this.onEdit,
    required this.onList,
  });
  final int index;
  final _Row row;
  final DateTime today;
  final bool canReorder;
  final VoidCallback onToggle, onStar, onList;
  final VoidCallback? onEdit;

  static const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  String _due(int? days) {
    if (row.done) return 'Done';
    if (days == null) return row.live == null ? 'Later' : '';
    if (days < 0) return '${-days}d late';
    if (days == 0) return 'Today';
    if (days == 1) return 'Tomorrow';
    final day = row.live?.dueDay;
    if (day == null) return 'Later';
    return '${_months[int.parse(day.substring(5, 7)) - 1]} ${int.parse(day.substring(8, 10))}';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final days = row.daysUntil(today);
    final due = _due(days);
    final dueColor = row.done
        ? AppColors.success
        : days == null || days > 0
            ? c.muted
            : days < 0
                ? AppColors.danger
                : AppColors.warning;
    return AnimatedOpacity(
      duration: Motion.medium,
      opacity: row.done ? .5 : 1,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 4, 4, 4),
        child: Row(
          children: [
            _CheckCircle(done: row.done, onTap: onToggle),
            const SizedBox(width: 12),
            Expanded(
              child: Semantics(
                button: onEdit != null,
                hint: onEdit == null ? null : 'Edit or delete',
                child: InkWell(
                  onTap: onEdit,
                  borderRadius: BorderRadius.circular(Radii.field),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        AnimatedDefaultTextStyle(
                          duration: Motion.medium,
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: c.text,
                            decoration: row.done ? TextDecoration.lineThrough : TextDecoration.none,
                            decorationColor: c.muted,
                          ),
                          child: Text(row.title),
                        ),
                        const SizedBox(height: 2),
                        Wrap(
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            if (due.isNotEmpty) ...[
                              Text(due, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: dueColor)),
                              Text('  ·  ', style: TextStyle(fontSize: 12.5, color: c.muted)),
                            ],
                            // The list with its picture; tap to change the picture and colour.
                            Semantics(
                                button: true,
                                label: 'Change the picture for ${row.list}',
                                child: GestureDetector(
                                  onTap: onList,
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      CategoryTile(
                                          icon: listLook(row.list).icon,
                                          colour: Color(listLook(row.list).colour),
                                          size: 18),
                                      const SizedBox(width: 5),
                                      Flexible(
                                        child: Text(row.list,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(fontSize: 12.5, color: c.muted)),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            IconButton(
              tooltip: row.important ? 'Not important' : 'Mark important',
              onPressed: onStar,
              icon: Icon(row.important ? Icons.star_rounded : Icons.star_outline_rounded,
                  color: row.important ? AppColors.warning : c.muted),
            ),
            if (canReorder)
              ReorderableDragStartListener(
                index: index,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(2, 12, 10, 12),
                  child: Icon(Icons.drag_indicator_rounded, color: c.muted, size: 20),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// The completion circle: fills with the success colour and draws a tick.
class _CheckCircle extends StatelessWidget {
  const _CheckCircle({required this.done, required this.onTap});
  final bool done;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Semantics(
      button: true,
      checked: done,
      label: done ? 'Completed' : 'Mark complete',
      child: GestureDetector(
        onTap: onTap,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          child: AnimatedContainer(
            duration: Motion.medium,
            curve: Motion.ease,
            width: 26,
            height: 26,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: done ? AppColors.success : Colors.transparent,
              border: Border.all(
                color: done ? AppColors.success : c.muted,
                width: 2,
              ),
            ),
            child: AnimatedScale(
              duration: Motion.medium,
              curve: Motion.ease,
              scale: done ? 1 : 0,
              child: const Icon(
                Icons.check_rounded,
                size: 17,
                color: Colors.white,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// What the task sheet hands back: a task's fields, or a request to delete it.
class _Draft {
  const _Draft({
    required this.title,
    required this.list,
    this.important = false,
    this.dueDay,
    this.notes,
    this.delete = false,
  });
  final String title, list;
  final bool important, delete;
  final String? dueDay, notes;
}

/// The add button's sheet, and a task's editor (then with notes and Delete): a name, one of the lists, Important
/// and a due day, then a full-width button.
class _TaskSheet extends StatefulWidget {
  const _TaskSheet({required this.lists, required this.initialList, this.task});
  final List<String> lists;
  final String initialList;
  final LiveTask? task;

  @override
  State<_TaskSheet> createState() => _TaskSheetState();
}

class _TaskSheetState extends State<_TaskSheet> {
  late final _title = TextEditingController(text: widget.task?.title);
  late final _notes = TextEditingController(text: widget.task?.notes);
  late String _list = widget.lists.contains(widget.initialList) ? widget.initialList : widget.lists.first;
  late bool _important = widget.task?.important ?? false;
  late String? _dueDay = widget.task?.dueDay;
  String? _problem;

  bool get _editing => widget.task != null;

  @override
  void dispose() {
    _title.dispose();
    _notes.dispose();
    super.dispose();
  }

  void _save() {
    final title = _title.text.trim();
    if (title.isEmpty) {
      setState(() => _problem = 'A task needs a title.');
      return;
    }
    final notes = _notes.text.trim();
    Navigator.pop(
        context,
        _Draft(
            title: title, list: _list, important: _important, dueDay: _dueDay, notes: notes.isEmpty ? null : notes));
  }

  Future<void> _pickDay() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _dueDay == null ? now : DateTime.parse(_dueDay!),
      firstDate: DateTime(now.year - 5),
      lastDate: DateTime(now.year + 10),
    );
    if (picked != null) setState(() => _dueDay = dayKey(picked));
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_editing ? 'Edit task' : 'New task', style: t.titleLarge),
            const SizedBox(height: 16),
            TextField(
              controller: _title,
              autofocus: !_editing,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
              decoration: InputDecoration(hintText: 'What needs doing?', errorText: _problem),
              onSubmitted: (_) => _save(),
            ),
            if (_editing) ...[
              const SizedBox(height: 10),
              TextField(
                controller: _notes,
                minLines: 2,
                maxLines: 5,
                decoration: const InputDecoration(hintText: 'Notes'),
              ),
            ],
            const SizedBox(height: 14),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Segmented<String>(
                options: [for (final l in widget.lists) (l, l)],
                value: _list,
                onChanged: (l) => setState(() => _list = l),
              ),
            ),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Important'),
              value: _important,
              onChanged: (v) {
                HapticFeedback.selectionClick();
                setState(() => _important = v);
              },
            ),
            Row(
              children: [
                Expanded(child: Text(_dueDay == null ? 'No due day' : 'Due $_dueDay', style: t.bodyMedium)),
                TextButton(onPressed: _pickDay, child: Text(_dueDay == null ? 'Set a day' : 'Change')),
                if (_dueDay != null) TextButton(onPressed: () => setState(() => _dueDay = null), child: const Text('Clear')),
              ],
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: FilledButton(onPressed: _save, child: Text(_editing ? 'Save' : 'Add task')),
            ),
            if (_editing) ...[
              const SizedBox(height: 6),
              Center(
                child: TextButton.icon(
                  onPressed: () =>
                      Navigator.pop(context, _Draft(title: widget.task!.title, list: widget.task!.list, delete: true)),
                  style: TextButton.styleFrom(foregroundColor: AppColors.danger, minimumSize: const Size(48, 48)),
                  icon: const Icon(Icons.delete_outline_rounded),
                  label: const Text('Delete task'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
