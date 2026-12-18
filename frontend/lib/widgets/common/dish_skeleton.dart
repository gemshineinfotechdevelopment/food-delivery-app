import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';

/// Animated shimmer box used for skeleton loading states across dish cards and images.
class ShimmerBox extends StatefulWidget {
  const ShimmerBox({
    super.key,
    this.width,
    this.height,
    this.borderRadius = const BorderRadius.all(Radius.circular(8)),
  });

  final double? width;
  final double? height;
  final BorderRadius borderRadius;

  @override
  State<ShimmerBox> createState() => _ShimmerBoxState();
}

class _ShimmerBoxState extends State<ShimmerBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final baseColor = AppColors.divider;
    final highlightColor = AppColors.isDark
        ? const Color(0xFF333745)
        : const Color(0xFFF8F9FA);

    return ClipRRect(
      borderRadius: widget.borderRadius,
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          final slide = _controller.value * 2 - 1;
          return Container(
            width: widget.width,
            height: widget.height,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment(-1.4 + slide, -0.2),
                end: Alignment(0.4 + slide, 0.2),
                colors: [baseColor, highlightColor, baseColor],
                stops: const [0.1, 0.5, 0.9],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Skeleton placeholder matching 2-column grid dish cards (Recommended & Popular).
class DishGridCardSkeleton extends StatelessWidget {
  const DishGridCardSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(color: AppColors.border),
      ),
      padding: const EdgeInsets.all(8),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const AspectRatio(
            aspectRatio: 1.32,
            child: ShimmerBox(
              width: double.infinity,
              borderRadius: BorderRadius.all(
                Radius.circular(AppDimensions.radiusMd),
              ),
            ),
          ),
          const SizedBox(height: 10),
          const ShimmerBox(
            height: 13,
            width: 112,
            borderRadius: BorderRadius.all(Radius.circular(6)),
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              ShimmerBox(
                height: 14,
                width: 52,
                borderRadius: BorderRadius.all(Radius.circular(6)),
              ),
              ShimmerBox(
                height: 28,
                width: 58,
                borderRadius: BorderRadius.all(Radius.circular(10)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Skeleton placeholder matching horizontal BestSellerCard / Category dish rows.
class DishHorizontalCardSkeleton extends StatelessWidget {
  const DishHorizontalCardSkeleton({
    super.key,
    this.width = 272,
  });

  final double? width;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        children: [
          const ShimmerBox(
            width: 92,
            height: 92,
            borderRadius: BorderRadius.all(
              Radius.circular(AppDimensions.radiusMd),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: const [
                    ShimmerBox(
                      height: 14,
                      width: 14,
                      borderRadius: BorderRadius.all(Radius.circular(4)),
                    ),
                    SizedBox(width: 8),
                    ShimmerBox(
                      height: 18,
                      width: 44,
                      borderRadius: BorderRadius.all(Radius.circular(6)),
                    ),
                    Spacer(),
                    ShimmerBox(
                      height: 12,
                      width: 40,
                      borderRadius: BorderRadius.all(Radius.circular(6)),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                const ShimmerBox(
                  height: 14,
                  width: 130,
                  borderRadius: BorderRadius.all(Radius.circular(6)),
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: const [
                    ShimmerBox(
                      height: 15,
                      width: 52,
                      borderRadius: BorderRadius.all(Radius.circular(6)),
                    ),
                    ShimmerBox(
                      height: 28,
                      width: 58,
                      borderRadius: BorderRadius.all(Radius.circular(10)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
