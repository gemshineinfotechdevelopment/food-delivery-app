import 'package:flutter/rendering.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../services/api_service.dart';

/// Displays a consistent floating SnackBar across screens.
void showAppSnackBar(
  BuildContext context,
  String message, {
  SnackBarAction? action,
}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(message),
        action: action,
      ),
    );
}

/// Opens a styled ModalBottomSheet with a consistent drag handle and padding.
Future<T?> showAppBottomSheet<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool isScrollControlled = false,
}) {
  return showModalBottomSheet<T>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: isScrollControlled,
    backgroundColor: AppColors.secondary,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (sheetContext) {
      Theme.of(sheetContext);
      return Material(
        color: AppColors.secondary,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        child: SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              12,
              20,
              isScrollControlled
                  ? MediaQuery.viewInsetsOf(sheetContext).bottom + 20
                  : 20,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    margin: const EdgeInsets.only(bottom: 14),
                    decoration: BoxDecoration(
                      color: AppColors.border,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
                builder(sheetContext),
              ],
            ),
          ),
        ),
      );
    },
  );
}

/// Reusable white surface card with rounded corners and subtle border.
class SurfaceCard extends StatelessWidget {
  const SurfaceCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.radius = AppDimensions.radiusLg,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: AppColors.border),
      ),
      child: child,
    );
  }
}

/// Sticky bottom bar container shared by Food Details, Cart, Checkout, and Tracking.
class BottomActionBar extends StatelessWidget {
  const BottomActionBar({
    super.key,
    required this.child,
  });

  final Widget child;

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
      decoration: BoxDecoration(
        color: AppColors.secondary,
        border: Border(top: BorderSide(color: AppColors.border)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 12,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: SafeArea(top: false, child: child),
    );
  }
}

/// Primary / outlined CTA button reused across screens.
class CustomAppButton extends StatelessWidget {
  const CustomAppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.isOutlined = false,
    this.isFullWidth = true,
    this.isLoading = false,
    this.height = 50,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool isOutlined;
  final bool isFullWidth;
  final bool isLoading;
  final double height;

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final effectiveOnPressed = isLoading ? null : onPressed;
    final child = Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (isLoading) ...[
          SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2.2,
              valueColor: AlwaysStoppedAnimation<Color>(
                isOutlined ? AppColors.primary : AppColors.onPrimary,
              ),
            ),
          ),
          const SizedBox(width: 10),
        ] else if (icon != null) ...[
          Icon(icon, size: 18),
          const SizedBox(width: 8),
        ],
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 14.5,
              fontWeight: FontWeight.w700,
              color: isOutlined ? AppColors.primary : AppColors.onPrimary,
            ),
          ),
        ),
      ],
    );

    final button = isOutlined
        ? OutlinedButton(
            onPressed: effectiveOnPressed,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.primary,
              side: const BorderSide(color: AppColors.primary, width: 1.5),
              minimumSize: Size(0, height),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              ),
            ),
            child: child,
          )
        : ElevatedButton(
            onPressed: effectiveOnPressed,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: AppColors.onPrimary,
              elevation: 0,
              minimumSize: Size(0, height),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              ),
            ),
            child: child,
          );

    return isFullWidth ? SizedBox(width: double.infinity, child: button) : button;
  }
}

/// Wraps a dish card in a black-and-white grayscale filter when unavailable.
class GrayscaleAvailabilityFilter extends StatelessWidget {
  const GrayscaleAvailabilityFilter({
    super.key,
    required this.isAvailable,
    required this.child,
  });

  final bool isAvailable;
  final Widget child;

  static const ColorFilter _grayscaleFilter = ColorFilter.matrix(<double>[
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0, 0, 0, 1, 0,
  ]);

  @override
  Widget build(BuildContext context) {
    if (isAvailable) return child;
    return ColorFiltered(
      colorFilter: _grayscaleFilter,
      child: child,
    );
  }
}

/// Reusable food image widget that strictly defers network loading until visible in viewport.
class FoodImageWidget extends StatefulWidget {
  const FoodImageWidget({
    super.key,
    required this.imageUrl,
    this.fallbackIcon = Icons.fastfood_rounded,
    this.fit = BoxFit.cover,
    this.cacheWidth = 480,
    this.lazyLoad = true,
  });

  final String imageUrl;
  final IconData fallbackIcon;
  final BoxFit fit;
  final int? cacheWidth;
  final bool lazyLoad;

  @override
  State<FoodImageWidget> createState() => _FoodImageWidgetState();
}

class _FoodImageWidgetState extends State<FoodImageWidget>
    with WidgetsBindingObserver {
  final List<ScrollableState> _scrollables = [];
  final List<ScrollPosition> _attachedPositions = [];
  bool _shouldLoad = false;
  bool _checkScheduled = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _shouldLoad = !widget.lazyLoad;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_shouldLoad) return;

    _collectAncestorScrollables();
    _attachScrollListeners();
    _scheduleVisibilityCheck();
  }

  @override
  void didUpdateWidget(covariant FoodImageWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.lazyLoad && !_shouldLoad) {
      _shouldLoad = true;
      _detachScrollListeners();
      return;
    }
    if (!_shouldLoad) {
      _collectAncestorScrollables();
      _attachScrollListeners();
      _scheduleVisibilityCheck();
    }
  }

  @override
  void didChangeMetrics() {
    if (!_shouldLoad) {
      _scheduleVisibilityCheck();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _detachScrollListeners();
    super.dispose();
  }

  void _collectAncestorScrollables() {
    _scrollables.clear();
    context.visitAncestorElements((element) {
      if (element is StatefulElement && element.state is ScrollableState) {
        _scrollables.add(element.state as ScrollableState);
      }
      return true;
    });
  }

  void _attachScrollListeners() {
    _detachScrollListeners();
    for (final scrollable in _scrollables) {
      final position = scrollable.position;
      position.addListener(_onScroll);
      position.isScrollingNotifier.addListener(_onScrollStateChanged);
      _attachedPositions.add(position);
    }
  }

  void _detachScrollListeners() {
    for (final position in _attachedPositions) {
      position.removeListener(_onScroll);
      position.isScrollingNotifier.removeListener(_onScrollStateChanged);
    }
    _attachedPositions.clear();
  }

  void _onScroll() {
    if (_shouldLoad) return;
    // Check immediately if transforms already updated, and always schedule a
    // post-frame check so widgets newly scrolled or laid out into view load.
    _checkVisibility();
    if (!_shouldLoad) {
      _scheduleVisibilityCheck();
    }
  }

  void _onScrollStateChanged() {
    if (!_shouldLoad) {
      _scheduleVisibilityCheck();
    }
  }

  void _scheduleVisibilityCheck() {
    if (_shouldLoad || _checkScheduled) return;
    _checkScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkScheduled = false;
      _checkVisibility();
    });
  }

  void _checkVisibility() {
    if (!mounted || _shouldLoad) return;
    if (!_isWithinScrollableViewports()) return;

    _detachScrollListeners();
    setState(() {
      _shouldLoad = true;
    });
  }

  bool _isWithinScrollableViewports() {
    final renderObject = context.findRenderObject();
    if (renderObject is! RenderBox ||
        !renderObject.attached ||
        !renderObject.hasSize ||
        renderObject.size.isEmpty) {
      return false;
    }
    if (_scrollables.isEmpty) {
      return true;
    }

    for (final scrollable in _scrollables) {
      if (!scrollable.mounted) continue;
      final viewportObject = scrollable.context.findRenderObject();
      if (viewportObject is! RenderBox ||
          !viewportObject.attached ||
          !viewportObject.hasSize) {
        return false;
      }
      final topLeft = renderObject.localToGlobal(
        Offset.zero,
        ancestor: viewportObject,
      );
      final widgetRect = topLeft & renderObject.size;
      final viewportRect = Offset.zero & viewportObject.size;
      if (!widgetRect.overlaps(viewportRect)) {
        return false;
      }
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final trimmedUrl = widget.imageUrl.trim();
    if (trimmedUrl.isEmpty) {
      return _ImagePlaceholder(icon: widget.fallbackIcon, alpha: 0.45);
    }

    if (!_shouldLoad) {
      return _ViewportPaintNotifier(
        onPaint: _scheduleVisibilityCheck,
        child: _ImagePlaceholder(icon: widget.fallbackIcon, alpha: 0.45),
      );
    }

    final resolvedUrl = ApiService.resolveMediaUrl(trimmedUrl);
    final isValidNetworkUrl =
        resolvedUrl.startsWith('http://') || resolvedUrl.startsWith('https://');
    if (!isValidNetworkUrl) {
      return _ImagePlaceholder(icon: widget.fallbackIcon, alpha: 0.75);
    }

    return Image.network(
      resolvedUrl,
      fit: widget.fit,
      cacheWidth: widget.cacheWidth,
      gaplessPlayback: true,
      frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
        if (wasSynchronouslyLoaded) return child;
        return AnimatedOpacity(
          opacity: frame == null ? 0.35 : 1,
          duration: const Duration(milliseconds: 220),
          child: child,
        );
      },
      loadingBuilder: (context, child, loadingProgress) {
        if (loadingProgress == null) return child;
        return _ImagePlaceholder(
          icon: widget.fallbackIcon,
          alpha: 0.45,
          isLoading: true,
        );
      },
      errorBuilder: (context, error, stackTrace) {
        return _ImagePlaceholder(icon: widget.fallbackIcon, alpha: 0.75);
      },
    );
  }
}

class _ViewportPaintNotifier extends SingleChildRenderObjectWidget {
  const _ViewportPaintNotifier({
    required this.onPaint,
    required super.child,
  });

  final VoidCallback onPaint;

  @override
  RenderObject createRenderObject(BuildContext context) {
    return _RenderViewportPaintNotifier(onPaint: onPaint);
  }

  @override
  void updateRenderObject(
    BuildContext context,
    covariant _RenderViewportPaintNotifier renderObject,
  ) {
    renderObject.onPaint = onPaint;
  }
}

class _RenderViewportPaintNotifier extends RenderProxyBox {
  _RenderViewportPaintNotifier({required this.onPaint});

  VoidCallback onPaint;

  @override
  void paint(PaintingContext context, Offset offset) {
    super.paint(context, offset);
    onPaint();
  }
}

class _ImagePlaceholder extends StatelessWidget {
  const _ImagePlaceholder({
    required this.icon,
    required this.alpha,
    this.isLoading = false,
  });

  final IconData icon;
  final double alpha;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppColors.divider,
      child: Center(
        child: isLoading
            ? SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: AppColors.primary.withValues(alpha: 0.55),
                ),
              )
            : Icon(
                icon,
                color: AppColors.primary.withValues(alpha: alpha),
                size: 28,
              ),
      ),
    );
  }
}

/// Reusable price display with optional strikethrough MRP.
class PriceWidget extends StatelessWidget {
  const PriceWidget({
    super.key,
    required this.price,
    this.originalPrice,
    this.fontSize = 15.5,
  });

  final double price;
  final double? originalPrice;
  final double fontSize;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: [
          Text(
            '₹${price.toInt()}',
            style: AppTextStyles.price.copyWith(fontSize: fontSize),
          ),
          if (originalPrice != null && originalPrice! > price) ...[
            const SizedBox(width: 5),
            Text(
              '₹${originalPrice!.toInt()}',
              style: TextStyle(
                fontSize: fontSize - 3.5,
                color: AppColors.textMuted,
                decoration: TextDecoration.lineThrough,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Reusable rating pill badge.
class RatingWidget extends StatelessWidget {
  const RatingWidget({
    super.key,
    required this.rating,
    this.ratingCount,
    this.compact = true,
  });

  final double rating;
  final int? ratingCount;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 7 : 9,
        vertical: compact ? 3 : 4,
      ),
      decoration: BoxDecoration(
        color: AppColors.successSoft,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.star_rounded,
            color: AppColors.success,
            size: 14,
          ),
          const SizedBox(width: 2),
          Text(
            rating.toStringAsFixed(1),
            style: TextStyle(
              fontSize: compact ? 11.5 : 12.5,
              fontWeight: FontWeight.w800,
              color: AppColors.success,
            ),
          ),
          if (!compact && ratingCount != null) ...[
            const SizedBox(width: 4),
            Text(
              '($ratingCount)',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: AppColors.textMuted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
