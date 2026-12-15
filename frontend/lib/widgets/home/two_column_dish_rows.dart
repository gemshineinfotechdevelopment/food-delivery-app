import 'package:material_ui/material_ui.dart';

/// Responsive non-scrolling 2-column grid rows that sit inside a CustomScrollView
/// without creating a nested vertical Scrollable.
class TwoColumnDishRows extends StatelessWidget {
  const TwoColumnDishRows({
    super.key,
    required this.itemCount,
    required this.itemBuilder,
    this.crossAxisSpacing = 12,
    this.mainAxisSpacing = 12,
  });

  final int itemCount;
  final Widget Function(int index) itemBuilder;
  final double crossAxisSpacing;
  final double mainAxisSpacing;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (int i = 0; i < itemCount; i += 2) {
      if (i > 0) {
        rows.add(SizedBox(height: mainAxisSpacing));
      }
      final left = Expanded(child: itemBuilder(i));
      final right = Expanded(
        child: i + 1 < itemCount
            ? itemBuilder(i + 1)
            : const SizedBox.shrink(),
      );
      rows.add(
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            left,
            SizedBox(width: crossAxisSpacing),
            right,
          ],
        ),
      );
    }
    return Column(children: rows);
  }
}
