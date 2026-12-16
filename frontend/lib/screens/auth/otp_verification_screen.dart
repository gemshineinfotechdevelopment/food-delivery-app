import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../core/constants/app_dimensions.dart';
import '../../core/constants/app_text_styles.dart';
import '../../models/auth_user_model.dart';
import '../../providers/cart_provider.dart';
import '../../services/auth_service.dart';
import '../../widgets/auth/auth_brand_header.dart';
import '../../widgets/auth/otp_code_input.dart';
import '../../widgets/common/custom_app_button.dart';

class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    required this.challenge,
  });

  final OtpChallenge challenge;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final TextEditingController _otpController = TextEditingController();
  final FocusNode _otpFocusNode = FocusNode();

  late OtpChallenge _challenge;
  Timer? _countdownTimer;
  Duration _remaining = AuthService.defaultOtpExpiryDuration;
  bool _isVerifying = false;
  String? _errorMessage;
  String? _infoMessage;

  @override
  void initState() {
    super.initState();
    _challenge = widget.challenge;
    _otpController.addListener(_onOtpChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _syncCountdown();
      _startCountdownTimer();
    });
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _otpController
      ..removeListener(_onOtpChanged)
      ..dispose();
    _otpFocusNode.dispose();
    super.dispose();
  }

  void _onOtpChanged() {
    setState(() {
      if (_errorMessage != null) _errorMessage = null;
    });
  }

  void _startCountdownTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      _syncCountdown();
    });
  }

  void _syncCountdown() {
    final authService = context.read<AuthService>();
    final remaining = authService.remainingValidity(_challenge);
    if (remaining != _remaining) {
      setState(() => _remaining = remaining);
    }
    if (remaining == Duration.zero) {
      _countdownTimer?.cancel();
    }
  }

  bool get _isExpired =>
      context.read<AuthService>().isOtpExpired(_challenge);

  String _formatDuration(Duration d) {
    final totalSeconds = d.inSeconds;
    final mins = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final secs = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  void _handleBack() {
    if (_isVerifying) return;
    if (context.canPop()) {
      context.pop();
    } else {
      context.go('/login');
    }
  }

  void _handleResendOtp() {
    if (_isVerifying) return;
    final authService = context.read<AuthService>();
    final nextChallenge = authService.resendDemoOtp(_challenge);

    _otpController.clear();
    setState(() {
      _challenge = nextChallenge;
      _remaining = authService.remainingValidity(nextChallenge);
      _errorMessage = null;
      _infoMessage = 'A new demo OTP (${nextChallenge.demoOtp}) has been sent.';
    });
    _startCountdownTimer();
    _otpFocusNode.requestFocus();
    showAppSnackBar(context, 'Demo OTP is ${nextChallenge.demoOtp}');
  }

  Future<void> _verifyOtp() async {
    if (_isVerifying) return;
    FocusScope.of(context).unfocus();

    final authService = context.read<AuthService>();
    final cartProvider = context.read<CartProvider>();

    setState(() {
      _isVerifying = true;
      _errorMessage = null;
      _infoMessage = null;
    });

    try {
      final user = await authService.verifyOtpAndLogin(
        challenge: _challenge,
        enteredOtp: _otpController.text,
      );

      if (!mounted) return;
      final successText = user.isNewUser
          ? 'Account created & logged in successfully.'
          : 'Logged in successfully.';
      showAppSnackBar(context, successText);
      cartProvider.loginWithPhone(
        _challenge.mobileDigits,
        verifiedUser: user,
      );
    } on AuthException catch (e) {
      if (!mounted) return;
      _syncCountdown();
      setState(() {
        _isVerifying = false;
        _errorMessage = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isVerifying = false;
        _errorMessage = 'Unable to verify OTP. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final expired = _isExpired;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        leading: IconButton(
          onPressed: _handleBack,
          tooltip: 'Back',
          icon: const Icon(
            Icons.arrow_back_rounded,
            color: AppColors.textDark,
          ),
        ),
        title: const Text(
          'OTP Verification',
          style: AppTextStyles.title,
        ),
        centerTitle: true,
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.xl,
              vertical: AppDimensions.lg,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const AuthBrandHeader(compact: true),
                  const SizedBox(height: 20),

                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(AppDimensions.xxl),
                    decoration: BoxDecoration(
                      color: AppColors.secondary,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: AppColors.border),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.05),
                          blurRadius: 20,
                          offset: const Offset(0, 10),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Enter 6-digit OTP',
                          style: AppTextStyles.h2,
                        ),
                        const SizedBox(height: 6),
                        Wrap(
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 6,
                          children: [
                            Text(
                              'Sent to ${_challenge.formattedPhone}',
                              style: AppTextStyles.bodyMuted,
                            ),
                            GestureDetector(
                              onTap: _handleBack,
                              child: const Text(
                                'Change',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),

                        // Fixed Demo OTP notice banner
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.successSoft,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: AppColors.success.withValues(alpha: 0.35),
                            ),
                          ),
                          child: const Row(
                            children: [
                              Icon(
                                Icons.info_outline_rounded,
                                size: 18,
                                color: AppColors.success,
                              ),
                              SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Demo OTP is ${AuthService.demoOtp}',
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.success,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 18),

                        SizedBox(
                          width: double.infinity,
                          child: Wrap(
                            alignment: WrapAlignment.spaceBetween,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            spacing: 8,
                            runSpacing: 6,
                            children: [
                              const Text(
                                '6-Digit Code',
                                style: AppTextStyles.title,
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: expired
                                      ? const Color(0xFFFFF1F2)
                                      : AppColors.background,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  expired
                                      ? 'OTP Expired'
                                      : 'Expires in ${_formatDuration(_remaining)}',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: expired
                                        ? AppColors.nonVegRed
                                        : AppColors.textMuted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 10),

                        OtpCodeInput(
                          controller: _otpController,
                          focusNode: _otpFocusNode,
                          hasError: _errorMessage != null,
                          enabled: !_isVerifying,
                          onSubmitted: (_) => _verifyOtp(),
                        ),

                        if (_errorMessage != null) ...[
                          const SizedBox(height: 12),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 9,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFFF1F2),
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: const Color(0xFFFECDD3),
                              ),
                            ),
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.error_outline_rounded,
                                  size: 16,
                                  color: AppColors.nonVegRed,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _errorMessage!,
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.nonVegRed,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],

                        if (_infoMessage != null) ...[
                          const SizedBox(height: 12),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 9,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.successSoft,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              _infoMessage!,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                                color: AppColors.success,
                              ),
                            ),
                          ),
                        ],

                        const SizedBox(height: 20),
                        CustomAppButton(
                          label: 'Verify OTP',
                          icon: Icons.verified_rounded,
                          isLoading: _isVerifying,
                          onPressed: _verifyOtp,
                        ),
                        const SizedBox(height: 12),

                        SizedBox(
                          width: double.infinity,
                          child: Wrap(
                            alignment: WrapAlignment.center,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            spacing: 4,
                            children: [
                              const Text(
                                "Didn't receive code?",
                                style: AppTextStyles.bodyMuted,
                              ),
                              TextButton(
                                onPressed:
                                    _isVerifying ? null : _handleResendOtp,
                                child: const Text(
                                  'Resend OTP',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Development demo only — do not use fixed OTP in production.',
                    textAlign: TextAlign.center,
                    style: AppTextStyles.caption,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
