import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/order_model.dart';
import '../../providers/cart_provider.dart';
import '../../widgets/cart/order_summary.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/orders/order_status_timeline.dart';

class OrderTrackingScreen extends StatefulWidget {
  const OrderTrackingScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<OrderTrackingScreen> createState() => _OrderTrackingScreenState();
}

class _OrderTrackingScreenState extends State<OrderTrackingScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<CartProvider>().syncOrdersFromBackend();
    });
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final orderId = widget.orderId;
    final order = context.select<CartProvider, OrderModel?>(
      (cart) => cart.findOrderById(orderId),
    );

    if (order == null) {
      return Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(title: const Text('Order Tracking')),
        body: CustomEmptyState(
          icon: Icons.receipt_long_outlined,
          title: 'Order not found',
          subtitle: 'We could not find details for order #$orderId.',
          actionLabel: 'Back to Home',
          onAction: () => context.go('/'),
        ),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: Text('Order #${order.id}')),
      bottomNavigationBar: BottomActionBar(
        child: CustomAppButton(
          label: 'Back to Home',
          icon: Icons.home_rounded,
          onPressed: () => context.go('/'),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(AppDimensions.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [AppColors.primary, AppColors.primaryDark],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              ),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(
                      Icons.delivery_dining_rounded,
                      color: Colors.white,
                      size: 28,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          order.status.label,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          'Estimated arrival: ${order.estimatedDeliveryTime}',
                          style: TextStyle(
                            color: Colors.white.withValues(alpha: 0.92),
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            OrderStatusTimeline(currentStatus: order.status),
            const SizedBox(height: 16),
            SurfaceCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Ordered Items', style: AppTextStyles.h3),
                  const SizedBox(height: 12),
                  ...order.items.map(
                    (item) => OrderItemSummaryRow(
                      item: item,
                      showCustomization: true,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SurfaceCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Delivery Details', style: AppTextStyles.h3),
                  const SizedBox(height: 10),
                  _InfoRow(
                    icon: Icons.person_outline_rounded,
                    text: '${order.customerName} (${order.customerPhone})',
                  ),
                  const SizedBox(height: 8),
                  _InfoRow(
                    icon: Icons.location_on_outlined,
                    text: order.deliveryAddress,
                  ),
                  const SizedBox(height: 8),
                  _InfoRow(
                    icon: Icons.payments_outlined,
                    text: 'Payment: ${order.paymentMethod}',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            OrderSummary(
              subtotal: order.subtotal,
              deliveryCharge: order.deliveryCharge,
              tax: order.tax,
              discount: order.discount,
              total: order.totalAmount,
            ),
            const SizedBox(height: 20),
          ],
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18, color: AppColors.primary),
        const SizedBox(width: 8),
        Expanded(child: Text(text, style: AppTextStyles.body)),
      ],
    );
  }
}
