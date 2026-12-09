import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_text_styles.dart';
import '../common/custom_app_button.dart';

/// Reusable bill summary card reused on Cart, Checkout, and Order Tracking.
class OrderSummary extends StatelessWidget {
  const OrderSummary({
    super.key,
    required this.subtotal,
    required this.deliveryCharge,
    required this.tax,
    required this.discount,
    required this.total,
    this.appliedCouponCode,
  });

  final double subtotal;
  final double deliveryCharge;
  final double tax;
  final double discount;
  final double total;
  final String? appliedCouponCode;

  @override
  Widget build(BuildContext context) {
    return SurfaceCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Bill Details', style: AppTextStyles.h3),
          const SizedBox(height: 12),
          _BillRow(label: 'Item Total', value: '₹${subtotal.toStringAsFixed(2)}'),
          const SizedBox(height: 8),
          _BillRow(
            label: 'Delivery Fee',
            value: deliveryCharge == 0
                ? 'FREE'
                : '₹${deliveryCharge.toStringAsFixed(2)}',
            valueColor: deliveryCharge == 0 ? AppColors.success : null,
          ),
          const SizedBox(height: 8),
          _BillRow(
            label: 'Taxes & Restaurant Charges (5%)',
            value: '₹${tax.toStringAsFixed(2)}',
          ),
          if (discount > 0) ...[
            const SizedBox(height: 8),
            _BillRow(
              label: appliedCouponCode != null
                  ? 'Coupon Discount ($appliedCouponCode)'
                  : 'Discount',
              value: '-₹${discount.toStringAsFixed(2)}',
              valueColor: AppColors.success,
            ),
          ],
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(height: 1, color: AppColors.divider),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('To Pay', style: AppTextStyles.h3),
              Text(
                '₹${total.toStringAsFixed(2)}',
                style: AppTextStyles.h2.copyWith(color: AppColors.primary),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _BillRow extends StatelessWidget {
  const _BillRow({
    required this.label,
    required this.value,
    this.valueColor,
  });

  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Text(label, style: AppTextStyles.bodyMuted),
        ),
        Text(
          value,
          style: AppTextStyles.title.copyWith(
            fontSize: 13.5,
            color: valueColor ?? AppColors.textDark,
          ),
        ),
      ],
    );
  }
}
