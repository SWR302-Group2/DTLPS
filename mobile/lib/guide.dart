import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

typedef GuideStep = ({GlobalKey target, String title, String detail});

class GuideLauncher extends StatefulWidget {
  const GuideLauncher({
    super.key,
    required this.name,
    required this.steps,
    this.finishLabel = 'Hoàn tất',
    this.onFinish,
  });

  final String name;
  final List<GuideStep> steps;
  final String finishLabel;
  final VoidCallback? onFinish;

  @override
  State<GuideLauncher> createState() => _GuideLauncherState();
}

class _GuideLauncherState extends State<GuideLauncher> {
  static final _shown = <String>{};
  bool _visible = false;
  String get _key => 'luyen-tranh.guide.${widget.name}.v1';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (_shown.contains(_key)) return;
      try {
        if ((await SharedPreferences.getInstance()).getBool(_key) == true) {
          return;
        }
      } catch (_) {
        // Hướng dẫn vẫn mở được trong phiên hiện tại.
      }
      if (mounted && ModalRoute.isCurrentOf(context) == true) {
        unawaited(_show());
      }
    });
  }

  Future<void> _show() async {
    if (_visible) return;
    _visible = true;
    final key = _key;
    final finished = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      barrierColor: Colors.transparent,
      animationStyle: AnimationStyle.noAnimation,
      builder: (_) =>
          _GuideDialog(steps: widget.steps, finishLabel: widget.finishLabel),
    );
    _visible = false;
    _shown.add(key);
    if (mounted && finished == true) widget.onFinish?.call();
    try {
      await (await SharedPreferences.getInstance()).setBool(key, true);
    } catch (_) {
      // Lần mở tiếp theo trong phiên này dùng trạng thái trong bộ nhớ.
    }
  }

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: 'Hướng dẫn',
    icon: const Icon(Icons.help_outline),
    onPressed: _show,
  );
}

class _GuideDialog extends StatefulWidget {
  const _GuideDialog({required this.steps, required this.finishLabel});

  final List<GuideStep> steps;
  final String finishLabel;

  @override
  State<_GuideDialog> createState() => _GuideDialogState();
}

class _GuideDialogState extends State<_GuideDialog>
    with WidgetsBindingObserver {
  final _canvas = GlobalKey();
  int _index = 0;
  Rect? _highlight;
  bool get _last => _index == widget.steps.length - 1;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _place();
  }

  @override
  void didChangeMetrics() => _place();

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _place() {
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      final current = _index;
      final anchor = widget.steps[current].target.currentContext;
      if (anchor != null) {
        await Scrollable.ensureVisible(anchor, alignment: 0.38);
      }
      if (!mounted || _index != current) return;
      final area = _canvas.currentContext?.findRenderObject();
      final target = anchor?.findRenderObject();
      if (area is! RenderBox ||
          target is! RenderBox ||
          !area.hasSize ||
          !target.hasSize) {
        return;
      }
      final origin = area.globalToLocal(target.localToGlobal(Offset.zero));
      final highlight = (origin & target.size)
          .inflate(4)
          .intersect(Offset.zero & area.size);
      setState(() => _highlight = highlight.isEmpty ? null : highlight);
    });
  }

  void _move(int delta) {
    setState(() {
      _index += delta;
      _highlight = null;
    });
    _place();
  }

  void _next() {
    if (_last) {
      Navigator.of(context).pop(true);
    } else {
      _move(1);
    }
  }

  @override
  Widget build(BuildContext context) {
    final step = widget.steps[_index];
    final action = _last ? widget.finishLabel : 'Tiếp theo';
    final theme = Theme.of(context);
    return Stack(
      key: _canvas,
      fit: StackFit.expand,
      children: [
        IgnorePointer(
          child: CustomPaint(painter: _Shade(highlight: _highlight)),
        ),
        if (_highlight case final Rect area)
          Positioned.fromRect(
            rect: area,
            child: Semantics(
              button: true,
              label: '${step.title}. $action',
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: _next,
              ),
            ),
          ),
        CustomSingleChildLayout(
          delegate: _TipPosition(_highlight),
          child: Material(
            color: theme.colorScheme.surface,
            borderRadius: BorderRadius.circular(16),
            elevation: 8,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (widget.steps.length > 1)
                    Text('Bước ${_index + 1}/${widget.steps.length}'),
                  Semantics(
                    header: true,
                    liveRegion: true,
                    child: Text(step.title, style: theme.textTheme.titleLarge),
                  ),
                  const SizedBox(height: 6),
                  Text(step.detail),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    alignment: WrapAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => Navigator.of(context).pop(false),
                        child: const Text('Bỏ qua'),
                      ),
                      if (_index > 0)
                        TextButton(
                          onPressed: () => _move(-1),
                          child: const Text('Quay lại'),
                        ),
                      FilledButton(onPressed: _next, child: Text(action)),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _Shade extends CustomPainter {
  const _Shade({required this.highlight});

  final Rect? highlight;

  @override
  void paint(Canvas canvas, Size size) {
    final mask = Path()..fillType = PathFillType.evenOdd;
    mask.addRect(Offset.zero & size);
    final area = highlight;
    final paint = Paint()..color = const Color(0xad0a1712);
    if (area == null) {
      canvas.drawPath(mask, paint);
      return;
    }
    final rounded = RRect.fromRectAndRadius(area, const Radius.circular(10));
    mask.addRRect(rounded);
    canvas.drawPath(mask, paint);
    canvas.drawRRect(
      rounded,
      Paint()
        ..color = const Color(0xfff5f8df)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
  }

  @override
  bool shouldRepaint(_Shade oldDelegate) => highlight != oldDelegate.highlight;
}

class _TipPosition extends SingleChildLayoutDelegate {
  const _TipPosition(this.target);

  final Rect? target;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      BoxConstraints(
        maxWidth: math.max(0.0, math.min(356.0, constraints.maxWidth - 24)),
        maxHeight: math.max(0.0, constraints.maxHeight - 24),
      );

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final area = target;
    if (area == null) {
      return size.center(Offset.zero) - childSize.center(Offset.zero);
    }
    final below = area.bottom + 14;
    final top = below + childSize.height <= size.height - 12
        ? below
        : area.top - childSize.height - 14;
    return Offset(
      area.left
          .clamp(12, math.max(12, size.width - childSize.width - 12))
          .toDouble(),
      math.max(12.0, top),
    );
  }

  @override
  bool shouldRelayout(_TipPosition oldDelegate) => target != oldDelegate.target;
}
