import 'dart:ui' show lerpDouble;

import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../data/dummy_food_data.dart';

/// Reusable inline delivery location selector bar.
class LocationSelector extends StatelessWidget {
  const LocationSelector({
    super.key,
    required this.addressLabel,
    required this.addressDetail,
    required this.onTap,
  });

  final String addressLabel;
  final String addressDetail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
        decoration: BoxDecoration(
          color: AppColors.background,
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.18)),
        ),
        child: Row(
          children: [
            const Icon(
              Icons.location_on_rounded,
              color: AppColors.primary,
              size: 18,
            ),
            const SizedBox(width: 6),
            Text(
              '$addressLabel:',
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                addressDetail,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.title.copyWith(fontSize: 13),
              ),
            ),
            const SizedBox(width: 4),
            Icon(
              Icons.keyboard_arrow_down_rounded,
              color: AppColors.textDark,
              size: 18,
            ),
          ],
        ),
      ),
    );
  }
}

/// Top Home header featuring the single-restaurant logo, name, location,
/// and iPhone-style horizontally expanding search bar + filter actions.
class AppHeader extends StatefulWidget {
  const AppHeader({
    super.key,
    required this.addressLabel,
    required this.addressDetail,
    required this.onLocationTap,
    required this.onNotificationTap,
    required this.onProfileTap,
    this.onSearchTap,
    this.onFilterTap,
    this.isSearchExpanded = false,
    this.hasActiveFilter = false,
    this.searchController,
    this.searchFocusNode,
    this.onSearchChanged,
    this.onSearchSubmitted,
    this.onSearchClear,
    this.onSearchClose,
  });

  final String addressLabel;
  final String addressDetail;
  final VoidCallback onLocationTap;
  final VoidCallback onNotificationTap;
  final VoidCallback onProfileTap;
  final VoidCallback? onSearchTap;
  final VoidCallback? onFilterTap;
  final bool isSearchExpanded;
  final bool hasActiveFilter;
  final TextEditingController? searchController;
  final FocusNode? searchFocusNode;
  final ValueChanged<String>? onSearchChanged;
  final ValueChanged<String>? onSearchSubmitted;
  final VoidCallback? onSearchClear;
  final VoidCallback? onSearchClose;

  @override
  State<AppHeader> createState() => _AppHeaderState();
}

class _AppHeaderState extends State<AppHeader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _searchAnimController;
  late final Animation<double> _searchCurve;
  bool _hasFocusedOnExpand = false;

  @override
  void initState() {
    super.initState();
    _searchAnimController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 360),
      reverseDuration: const Duration(milliseconds: 280),
      value: widget.isSearchExpanded ? 1.0 : 0.0,
    );
    _searchCurve = CurvedAnimation(
      parent: _searchAnimController,
      curve: const Cubic(0.22, 1.04, 0.36, 1.0),
      reverseCurve: Curves.easeInOutCubic,
    );
    _searchAnimController.addStatusListener(_handleAnimationStatus);
  }

  void _handleAnimationStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed && widget.isSearchExpanded) {
      if (!_hasFocusedOnExpand) {
        _hasFocusedOnExpand = true;
        widget.searchFocusNode?.requestFocus();
      }
    } else if (status == AnimationStatus.dismissed) {
      _hasFocusedOnExpand = false;
    }
  }

  @override
  void didUpdateWidget(covariant AppHeader oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isSearchExpanded != oldWidget.isSearchExpanded) {
      if (widget.isSearchExpanded) {
        _hasFocusedOnExpand = false;
        _searchAnimController.forward();
      } else {
        _hasFocusedOnExpand = false;
        _searchAnimController.reverse();
      }
    }
  }

  @override
  void dispose() {
    _searchAnimController
      ..removeStatusListener(_handleAnimationStatus)
      ..dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      color: AppColors.secondary,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [AppColors.primary, AppColors.primaryDark],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.primary.withValues(alpha: 0.25),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.restaurant_menu_rounded,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            RestaurantProfile.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTextStyles.h2,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.success,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                RestaurantProfile.rating,
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              SizedBox(width: 2),
                              Icon(
                                Icons.star_rounded,
                                color: Colors.white,
                                size: 11,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      RestaurantProfile.tagline,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTextStyles.bodyMuted,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              _HeaderCircleAction(
                icon: Icons.notifications_none_rounded,
                showBadge: true,
                tooltip: 'Notifications',
                onTap: widget.onNotificationTap,
              ),
              const SizedBox(width: 8),
              _HeaderCircleAction(
                icon: Icons.person_outline_rounded,
                tooltip: 'Profile',
                onTap: widget.onProfileTap,
              ),
            ],
          ),
          const SizedBox(height: 12),
          _buildLocationAndSearchRow(),
        ],
      ),
    );
  }

  Widget _buildLocationAndSearchRow() {
    const double actionSize = 42;
    const double actionGap = 8;
    const double rowHeight = 44;

    if (widget.onSearchTap == null) {
      return Row(
        children: [
          Expanded(
            child: LocationSelector(
              addressLabel: widget.addressLabel,
              addressDetail: widget.addressDetail,
              onTap: widget.onLocationTap,
            ),
          ),
          if (widget.onFilterTap != null) ...[
            const SizedBox(width: actionGap),
            _HeaderLocationAction(
              key: const Key('home_filter_icon_button'),
              icon: Icons.tune_rounded,
              tooltip: 'Filter & Sort',
              isActive: widget.hasActiveFilter,
              showActiveDot: widget.hasActiveFilter,
              onTap: widget.onFilterTap!,
            ),
          ],
        ],
      );
    }

    final collapsedRightOffset =
        widget.onFilterTap != null ? (actionSize + actionGap) : 0.0;

    return SizedBox(
      height: rowHeight,
      width: double.infinity,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final maxWidth = constraints.maxWidth;

          return AnimatedBuilder(
            animation: _searchCurve,
            builder: (context, _) {
              final rawT = _searchCurve.value;
              final t = rawT.clamp(0.0, 1.0);
              final fadeInputT = ((t - 0.28) / 0.72).clamp(0.0, 1.0);
              final backgroundOpacity = (1.0 - t * 2.2).clamp(0.0, 1.0);
              final currentWidth = lerpDouble(actionSize, maxWidth, t)!;
              final currentRight = lerpDouble(collapsedRightOffset, 0.0, t)!;
              final hasText =
                  (widget.searchController?.text ?? '').isNotEmpty;

              return Stack(
                alignment: Alignment.centerRight,
                clipBehavior: Clip.none,
                children: [
                  // Base header row stays fixed in place while fading out on expand
                  IgnorePointer(
                    ignoring: t > 0.05,
                    child: Opacity(
                      opacity: backgroundOpacity,
                      child: Row(
                        children: [
                          Expanded(
                            child: SizedBox(
                              height: rowHeight,
                              child: LocationSelector(
                                addressLabel: widget.addressLabel,
                                addressDetail: widget.addressDetail,
                                onTap: widget.onLocationTap,
                              ),
                            ),
                          ),
                          const SizedBox(width: actionGap),
                          const SizedBox(width: actionSize, height: actionSize),
                          if (widget.onFilterTap != null) ...[
                            const SizedBox(width: actionGap),
                            _HeaderLocationAction(
                              key: const Key('home_filter_icon_button'),
                              icon: Icons.tune_rounded,
                              tooltip: 'Filter & Sort',
                              isActive: widget.hasActiveFilter,
                              showActiveDot: widget.hasActiveFilter,
                              onTap: widget.onFilterTap!,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),

                  // Morphing search pill expanding symmetrically from the search icon
                  Positioned(
                    top: (rowHeight - lerpDouble(actionSize, rowHeight, t)!) / 2,
                    bottom:
                        (rowHeight - lerpDouble(actionSize, rowHeight, t)!) / 2,
                    right: currentRight,
                    width: currentWidth,
                    child: t == 0.0
                        ? _HeaderLocationAction(
                            key: const Key('home_search_icon_button'),
                            icon: Icons.search_rounded,
                            tooltip: 'Search dishes',
                            onTap: widget.onSearchTap!,
                          )
                        : Container(
                            decoration: BoxDecoration(
                              color: Color.lerp(
                                AppColors.background,
                                AppColors.secondary,
                                t,
                              ),
                              borderRadius: BorderRadius.circular(
                                lerpDouble(AppDimensions.radiusMd, 16, t)!,
                              ),
                              border: Border.all(
                                color: Color.lerp(
                                  AppColors.primary.withValues(alpha: 0.18),
                                  AppColors.border,
                                  t,
                                )!,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(
                                    alpha: 0.06 * t,
                                  ),
                                  blurRadius: 14 * t,
                                  offset: Offset(0, 4 * t),
                                ),
                              ],
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Padding(
                                  padding: EdgeInsets.only(
                                    left: lerpDouble(11, 13, t)!,
                                    right: currentWidth > 140 ? 8 : 0,
                                  ),
                                  child: const Icon(
                                    Icons.search_rounded,
                                    color: AppColors.primary,
                                    size: 20,
                                  ),
                                ),
                                if (currentWidth >= 150)
                                  Expanded(
                                    child: Opacity(
                                      opacity: fadeInputT,
                                      child: TextField(
                                        key: const Key(
                                          'home_expanded_search_bar',
                                        ),
                                        controller: widget.searchController,
                                        focusNode: widget.searchFocusNode,
                                        autofocus: true,
                                        onChanged: widget.onSearchChanged,
                                        onSubmitted: widget.onSearchSubmitted,
                                        textInputAction: TextInputAction.search,
                                        style: TextStyle(
                                          fontSize: 14,
                                          color: AppColors.textDark,
                                          fontWeight: FontWeight.w500,
                                        ),
                                        decoration: InputDecoration(
                                          hintText: 'Search for dishes...',
                                          hintStyle: TextStyle(
                                            fontSize: 14,
                                            color: AppColors.textMuted,
                                            fontWeight: FontWeight.w400,
                                          ),
                                          border: InputBorder.none,
                                          enabledBorder: InputBorder.none,
                                          focusedBorder: InputBorder.none,
                                          filled: false,
                                          isDense: true,
                                          contentPadding:
                                              const EdgeInsets.symmetric(
                                            vertical: 10,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                if (currentWidth >= 190 &&
                                    hasText &&
                                    widget.onSearchClear != null)
                                  Opacity(
                                    opacity: fadeInputT,
                                    child: IconButton(
                                      onPressed: widget.onSearchClear,
                                      tooltip: 'Clear search',
                                      padding: EdgeInsets.zero,
                                      constraints: const BoxConstraints(
                                        minWidth: 32,
                                        minHeight: 32,
                                      ),
                                      icon: Icon(
                                        Icons.cancel_rounded,
                                        size: 18,
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ),
                                if (currentWidth >= 165 &&
                                    widget.onSearchClose != null)
                                  Opacity(
                                    opacity: fadeInputT,
                                    child: Padding(
                                      padding: const EdgeInsets.only(right: 4),
                                      child: IconButton(
                                        key: const Key(
                                          'home_close_search_button',
                                        ),
                                        onPressed: widget.onSearchClose,
                                        tooltip: 'Close search',
                                        padding: EdgeInsets.zero,
                                        constraints: const BoxConstraints(
                                          minWidth: 34,
                                          minHeight: 34,
                                        ),
                                        icon: Icon(
                                          Icons.close_rounded,
                                          size: 19,
                                          color: AppColors.textMuted,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                  ),
                ],
              );
            },
          );
        },
      ),
    );
  }
}

class _HeaderLocationAction extends StatelessWidget {
  const _HeaderLocationAction({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.isActive = false,
    this.showActiveDot = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final bool isActive;
  final bool showActiveDot;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: isActive ? AppColors.primary : AppColors.background,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          child: Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              border: Border.all(
                color: isActive
                    ? AppColors.primary
                    : AppColors.primary.withValues(alpha: 0.18),
              ),
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                Icon(
                  icon,
                  color: isActive ? Colors.white : AppColors.primary,
                  size: 20,
                ),
                if (showActiveDot)
                  Positioned(
                    top: 7,
                    right: 7,
                    child: Container(
                      width: 7,
                      height: 7,
                      decoration: const BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _HeaderCircleAction extends StatelessWidget {
  const _HeaderCircleAction({
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.showBadge = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final bool showBadge;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: AppColors.background,
        shape: CircleBorder(side: BorderSide(color: AppColors.border)),
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: 40,
            height: 40,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Icon(icon, color: AppColors.textDark, size: 21),
                if (showBadge)
                  Positioned(
                    top: 9,
                    right: 9,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1.5),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
