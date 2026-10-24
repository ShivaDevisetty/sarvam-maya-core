import 'package:flutter/material.dart';

import '../data/sample.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';

/// To-Do: tap the circle (or swipe right) to complete a task, drag to reorder. Completed tasks fade and strike
/// through, then drop to the bottom.
class TodoScreen extends StatefulWidget {
  const TodoScreen({super.key});

  @override
  State<TodoScreen> createState() => _TodoScreenState();
}

class _TodoScreenState extends State<TodoScreen> {
  final _tasks = sampleTasks();

  void _toggle(Task t) {
    setState(() => t.done = !t.done);
    // Let the check animation play, then move finished tasks below the open ones.
    Future.delayed(Motion.slow, () {
      if (!mounted) return;
      setState(() {
        final open = _tasks.where((x) => !x.done).toList(),
            done = _tasks.where((x) => x.done).toList();
        _tasks
          ..clear()
          ..addAll([...open, ...done]);
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final open = _tasks.where((t) => !t.done).length;
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        PageHeader(
          title: 'To-Do',
          subtitle:
              '$open open · swipe right or tap to complete, drag to reorder',
          icon: Icons.checklist_rounded,
        ),
        const SizedBox(height: 18),
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            _SmartTile(
              label: 'Today',
              count: _tasks.where((t) => !t.done && t.due != Due.later).length,
              color: AppColors.chart[0],
              icon: Icons.today_rounded,
            ),
            _SmartTile(
              label: 'Overdue',
              count: _tasks
                  .where((t) => !t.done && t.due == Due.overdue)
                  .length,
              color: AppColors.danger,
              icon: Icons.warning_amber_rounded,
            ),
            _SmartTile(
              label: 'Important',
              count: _tasks.where((t) => !t.done && t.important).length,
              color: AppColors.warning,
              icon: Icons.star_rounded,
            ),
            _SmartTile(
              label: 'Completed',
              count: _tasks.where((t) => t.done).length,
              color: c.muted,
              icon: Icons.done_all_rounded,
            ),
          ],
        ).enter(1),
        const SizedBox(height: 18),
        SurfaceCard(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: ReorderableListView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            buildDefaultDragHandles: false,
            itemCount: _tasks.length,
            onReorderItem: (from, to) =>
                setState(() => _tasks.insert(to, _tasks.removeAt(from))),
            itemBuilder: (context, i) {
              final t = _tasks[i];
              return Dismissible(
                key: ValueKey(t.title),
                direction: t.done
                    ? DismissDirection.none
                    : DismissDirection.startToEnd,
                confirmDismiss: (_) async {
                  _toggle(t);
                  return false; // the row stays; it animates to done instead of disappearing
                },
                background: Container(
                  alignment: Alignment.centerLeft,
                  padding: const EdgeInsets.only(left: 22),
                  color: AppColors.success.withValues(alpha: .18),
                  child: const Icon(
                    Icons.check_rounded,
                    color: AppColors.success,
                  ),
                ),
                child: _TaskRow(
                  index: i,
                  task: t,
                  onToggle: () => _toggle(t),
                ).enter(i + 2),
              );
            },
          ),
        ).enter(2),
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
          const Spacer(),
          Column(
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
              Text(label, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ],
      ),
    ),
  );
}

class _TaskRow extends StatelessWidget {
  const _TaskRow({
    required this.index,
    required this.task,
    required this.onToggle,
  });
  final int index;
  final Task task;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final dueText = switch (task.due) {
      Due.overdue => '2d late',
      Due.today => 'Today',
      Due.later => 'Later',
    };
    final dueColor = switch (task.due) {
      Due.overdue => AppColors.danger,
      Due.today => AppColors.warning,
      Due.later => c.muted,
    };
    return AnimatedOpacity(
      duration: Motion.medium,
      opacity: task.done ? .5 : 1,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        child: Row(
          children: [
            _CheckCircle(done: task.done, onTap: onToggle),
            const SizedBox(width: 12),
            Expanded(
              child: AnimatedDefaultTextStyle(
                duration: Motion.medium,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: c.text,
                  decoration: task.done
                      ? TextDecoration.lineThrough
                      : TextDecoration.none,
                  decorationColor: c.muted,
                ),
                child: Text(task.title),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
              decoration: BoxDecoration(
                color: c.surface2,
                borderRadius: BorderRadius.circular(Radii.pill),
              ),
              child: Text(
                task.list,
                style: TextStyle(fontSize: 11.5, color: c.muted),
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(
              width: 56,
              child: Text(
                task.done ? 'Done' : dueText,
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: task.done ? AppColors.success : dueColor,
                ),
              ),
            ),
            ReorderableDragStartListener(
              index: index,
              child: Padding(
                padding: const EdgeInsets.only(left: 8),
                child: Icon(
                  Icons.drag_indicator_rounded,
                  color: c.muted,
                  size: 20,
                ),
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
    return GestureDetector(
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
    );
  }
}
