import 'package:material_ui/material_ui.dart';

import '../data/food_data.dart';
import 'food_card.dart';

class PromoBanner extends StatefulWidget {
  const PromoBanner({
    super.key,
    required this.onOrderNow,
    this.onDessertsOfferTap,
    this.onFreeDeliveryTap,
  });

  final VoidCallback onOrderNow;
  final VoidCallback? onDessertsOfferTap;
  final VoidCallback? onFreeDeliveryTap;

  @override
  State<PromoBanner> createState() => _PromoBannerState();
}

class _PromoBannerState extends State<PromoBanner> {
  final PageController _pageController = PageController();
  int _activePage = 0;

  static const List<_BannerSlide> _slides = [
    _BannerSlide(
      badge: 'WELCOME OFFER • FIRST20',
      title: 'Delicious Food,\nDelivered Fresh!',
      subtitle: 'Get 20% OFF on your first order',
      imageUrl: FoodData.promoBannerImageUrl,
    ),
    _BannerSlide(
      badge: 'FREE DELIVERY • FREERED',
      title: 'Zero Delivery Fee\nAll Week Long!',
      subtitle: 'Freshly prepared dishes from SpiceCraft Kitchen',
      imageUrl:
          'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',
    ),
    _BannerSlide(
      badge: 'CHEF SPECIAL • FEAST150',
      title: 'Flat ₹150 OFF\nOn Family Combos',
      subtitle: 'Valid on dinner bowls & biryani above ₹599',
      imageUrl:
          'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80',
    ),
  ];

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Column(
        children: [
          // Carousel Banner Card
          Container(
            height: 188,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(22),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.12),
                  blurRadius: 18,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(22),
              child: Stack(
                children: [
                  PageView.builder(
                    controller: _pageController,
                    itemCount: _slides.length,
                    onPageChanged: (index) {
                      setState(() => _activePage = index);
                    },
                    itemBuilder: (context, index) {
                      final slide = _slides[index];
                      return Stack(
                        fit: StackFit.expand,
                        children: [
                          FoodNetworkImage(
                            imageUrl: slide.imageUrl,
                            fallbackIcon: Icons.local_dining_rounded,
                          ),
                          // Dark-left readability gradient
                          DecoratedBox(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                colors: [
                                  Colors.black.withValues(alpha: 0.84),
                                  Colors.black.withValues(alpha: 0.52),
                                  Colors.black.withValues(alpha: 0.15),
                                ],
                                stops: const [0.0, 0.56, 1.0],
                              ),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(18, 16, 28, 26),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.primary,
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: Text(
                                    slide.badge,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      slide.title,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 20,
                                        height: 1.15,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: -0.3,
                                      ),
                                    ),
                                    const SizedBox(height: 5),
                                    Text(
                                      slide.subtitle,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: Color(0xFFFFE4E6),
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ],
                                ),
                                ElevatedButton(
                                  onPressed: widget.onOrderNow,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppColors.primary,
                                    foregroundColor: Colors.white,
                                    elevation: 0,
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 18,
                                      vertical: 8,
                                    ),
                                    minimumSize: const Size(0, 36),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(24),
                                    ),
                                  ),
                                  child: const Text(
                                    'Order Now',
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                  // Bottom-center carousel dot indicators
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 10,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: List.generate(_slides.length, (index) {
                        final isActive = index == _activePage;
                        return AnimatedContainer(
                          duration: const Duration(milliseconds: 220),
                          margin: const EdgeInsets.symmetric(horizontal: 3),
                          width: isActive ? 20 : 6,
                          height: 6,
                          decoration: BoxDecoration(
                            color: isActive
                                ? AppColors.primary
                                : Colors.white.withValues(alpha: 0.7),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        );
                      }),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          // Quick Offer Pills Row (matching reference layout)
          Row(
            children: [
              Expanded(
                child: _QuickOfferCard(
                  icon: Icons.percent_rounded,
                  title: '20% Off',
                  subtitle: 'Desserts',
                  isHighlighted: true,
                  onTap: widget.onDessertsOfferTap,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _QuickOfferCard(
                  icon: Icons.local_shipping_outlined,
                  title: 'Free Delivery',
                  subtitle: 'Above ₹299',
                  isHighlighted: false,
                  onTap: widget.onFreeDeliveryTap,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _BannerSlide {
  const _BannerSlide({
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.imageUrl,
  });

  final String badge;
  final String title;
  final String subtitle;
  final String imageUrl;
}

class _QuickOfferCard extends StatelessWidget {
  const _QuickOfferCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.isHighlighted,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool isHighlighted;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: isHighlighted ? AppColors.primarySoft : AppColors.background,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: isHighlighted
                  ? AppColors.primary.withValues(alpha: 0.28)
                  : AppColors.border,
            ),
            boxShadow: isHighlighted
                ? null
                : [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.03),
                      blurRadius: 8,
                      offset: const Offset(0, 3),
                    ),
                  ],
          ),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: isHighlighted
                      ? Colors.white
                      : const Color(0xFFF6F7F9),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  icon,
                  size: 18,
                  color: AppColors.darkText,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkText,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: isHighlighted
                            ? AppColors.primary
                            : AppColors.mutedText,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
