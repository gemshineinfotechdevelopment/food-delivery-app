import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';

/// Reusable increment/decrement quantity stepper.
class QuantitySelector extends StatelessWidget {
  const QuantitySelector({
    super.key,
    required this.quantity,
    required this.onIncrement,
    required this.onDecrement,
    this.compact = false,
    this.outlined = false,
  });

  final int quantity;
  final VoidCallback onIncrement;
  final VoidCallback onDecrement;
  final bool compact;
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    final background = outlined ? AppColors.secondary : AppColors.primary;
    final foreground = outlined ? AppColors.primary : AppColors.secondary;

    return Container(
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(10),
        border: outlined
            ? Border.all(color: AppColors.primary, width: 1.2)
            : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          InkWell(
            onTap: onDecrement,
            borderRadius: const BorderRadius.horizontal(
              left: Radius.circular(10),
            ),
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 6 : 10,
                vertical: compact ? 5 : 8,
              ),
              child: Icon(
                Icons.remove_rounded,
                color: foreground,
                size: compact ? 15 : 18,
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.symmetric(horizontal: compact ? 4 : 6),
            child: Text(
              '$quantity',
              style: TextStyle(
                color: foreground,
                fontSize: compact ? 12.5 : 14,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          InkWell(
            onTap: onIncrement,
            borderRadius: const BorderRadius.horizontal(
              right: Radius.circular(10),
            ),
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 6 : 10,
                vertical: compact ? 5 : 8,
              ),
              child: Icon(
                Icons.add_rounded,
                color: foreground,
                size: compact ? 15 : 18,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Interactive "+ ADD" button that morphs into a QuantitySelector when in cart.
class AddToCartButton extends StatelessWidget {
  const AddToCartButton({
    super.key,
    required this.quantity,
    required this.onAdd,
    required this.onIncrement,
    required this.onDecrement,
    this.compact = false,
  });

  final int quantity;
  final VoidCallback onAdd;
  final VoidCallback onIncrement;
  final VoidCallback onDecrement;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    if (quantity > 0) {
      return QuantitySelector(
        quantity: quantity,
        onIncrement: onIncrement,
        onDecrement: onDecrement,
        compact: compact,
      );
    }

    return Material(
      color: AppColors.primary,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onAdd,
        borderRadius: BorderRadius.circular(10),
        child: Padding(
          padding: EdgeInsets.symmetric(
            horizontal: compact ? 10 : 14,
            vertical: compact ? 6 : 8,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.add_rounded, color: Colors.white, size: 15),
              const SizedBox(width: 2),
              Text(
                'ADD',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: compact ? 11 : 12.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.4,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
