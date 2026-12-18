import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/order_model.dart';
import '../../providers/cart_provider.dart';
import '../../widgets/common/custom_app_button.dart';
import '../../widgets/common/custom_empty_state.dart';
import '../../widgets/orders/order_status_timeline.dart';

class OrderHistoryScreen extends StatefulWidget {
  const OrderHistoryScreen({super.key, this.showBackButton = false});

  final bool showBackButton;

  @override
  State<OrderHistoryScreen> createState() => _OrderHistoryScreenState();
}

class _OrderHistoryScreenState extends State<OrderHistoryScreen> {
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
    final orders = context.select<CartProvider, List<OrderModel>>(
      (cart) => cart.orders,
    );
    final canPop = widget.showBackButton || context.canPop();

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        leading: canPop
            ? IconButton(
                onPressed: () => context.pop(),
                icon: const Icon(Icons.arrow_back_rounded),
                tooltip: 'Back',
              )
            : null,
        title: const Text('Order History'),
      ),
      body: orders.isEmpty
          ? CustomEmptyState(
              icon: Icons.receipt_long_outlined,
              title: 'No orders yet',
              subtitle:
                  'Place your first order from SpiceCraft Kitchen to track it here.',
              actionLabel: 'Explore Menu',
              onAction: () => context.go('/'),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(AppDimensions.lg),
              itemCount: orders.length,
              separatorBuilder: (_, _) => const SizedBox(height: 14),
              itemBuilder: (context, index) {
                final order = orders[index];
                final isDelivered = order.status == OrderStatus.delivered;

                return InkWell(
                  onTap: () => context.push('/orders/${order.id}'),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                  child: SurfaceCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                'Order #${order.id}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTextStyles.h3,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: isDelivered
                                    ? AppColors.successSoft
                                    : AppColors.primarySoft,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                order.status.label,
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w800,
                                  color: isDelivered
                                      ? AppColors.success
                                      : AppColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(order.orderDate, style: AppTextStyles.caption),
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          child: Divider(height: 1, color: AppColors.divider),
                        ),
                        ...order.items.map(
                          (item) => OrderItemSummaryRow(item: item),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 6),
                          child: Divider(height: 1, color: AppColors.divider),
                        ),
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                'Total: ₹${order.totalAmount.toStringAsFixed(2)}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTextStyles.price,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              isDelivered ? 'View Summary' : 'Track Order →',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: AppColors.primary,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }
}
