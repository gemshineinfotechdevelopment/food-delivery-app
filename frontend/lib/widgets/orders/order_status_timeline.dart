import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/order_model.dart';
import '../common/custom_app_button.dart';
import '../food/veg_nonveg_indicator.dart';

/// Shared ordered line-item row reused by Order History and Order Tracking.
class OrderItemSummaryRow extends StatelessWidget {
  const OrderItemSummaryRow({
    super.key,
    required this.item,
    this.showCustomization = false,
  });

  final OrderItemSummary item;
  final bool showCustomization;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          VegNonVegIndicator(isVeg: item.isVeg, size: 13),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${item.quantity}x ${item.name}',
                  style: showCustomization
                      ? AppTextStyles.title
                      : AppTextStyles.body,
                ),
                if (showCustomization &&
                    item.customization != null &&
                    item.customization!.isNotEmpty)
                  Text(item.customization!, style: AppTextStyles.caption),
              ],
            ),
          ),
          Text('₹${item.price.toInt()}', style: AppTextStyles.title),
        ],
      ),
    );
  }
}

/// Vertical 5-step timeline showing live order preparation & delivery progress.
class OrderStatusTimeline extends StatelessWidget {
  const OrderStatusTimeline({
    super.key,
    required this.currentStatus,
  });

  final OrderStatus currentStatus;

  static const List<_TimelineStepData> _steps = [
    _TimelineStepData(
      status: OrderStatus.placed,
      subtitle: 'We have received your order request.',
      icon: Icons.receipt_long_rounded,
    ),
    _TimelineStepData(
      status: OrderStatus.confirmed,
      subtitle: 'SpiceCraft Kitchen confirmed your order.',
      icon: Icons.verified_rounded,
    ),
    _TimelineStepData(
      status: OrderStatus.preparing,
      subtitle: 'Our chefs are freshly cooking your dishes.',
      icon: Icons.soup_kitchen_rounded,
    ),
    _TimelineStepData(
      status: OrderStatus.outForDelivery,
      subtitle: 'Delivery partner is on the way to your location.',
      icon: Icons.delivery_dining_rounded,
    ),
    _TimelineStepData(
      status: OrderStatus.delivered,
      subtitle: 'Order delivered. Enjoy your meal!',
      icon: Icons.home_rounded,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final activeIndex = currentStatus.index;

    return SurfaceCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Order Progress', style: AppTextStyles.h3),
          const SizedBox(height: 16),
          ...List.generate(_steps.length, (index) {
            final step = _steps[index];
            final isCompleted = index <= activeIndex;
            final isCurrent = index == activeIndex;
            final isLast = index == _steps.length - 1;

            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(
                        color: isCurrent
                            ? AppColors.primary
                            : isCompleted
                                ? AppColors.success
                                : AppColors.background,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: isCurrent
                              ? AppColors.primary
                              : isCompleted
                                  ? AppColors.success
                                  : AppColors.border,
                        ),
                      ),
                      child: Icon(
                        step.icon,
                        size: 17,
                        color: isCompleted
                            ? Colors.white
                            : AppColors.textMuted,
                      ),
                    ),
                    if (!isLast)
                      Container(
                        width: 2.5,
                        height: 34,
                        color: index < activeIndex
                            ? AppColors.success
                            : AppColors.border,
                      ),
                  ],
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 4, bottom: 14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              step.status.label,
                              style: AppTextStyles.title.copyWith(
                                color: isCurrent
                                    ? AppColors.primary
                                    : isCompleted
                                        ? AppColors.textDark
                                        : AppColors.textMuted,
                              ),
                            ),
                            if (isCurrent) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 7,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: AppColors.primarySoft,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: const Text(
                                  'CURRENT',
                                  style: TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 3),
                        Text(
                          step.subtitle,
                          style: AppTextStyles.bodyMuted,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          }),
        ],
      ),
    );
  }
}

class _TimelineStepData {
  const _TimelineStepData({
    required this.status,
    required this.subtitle,
    required this.icon,
  });

  final OrderStatus status;
  final String subtitle;
  final IconData icon;
}
