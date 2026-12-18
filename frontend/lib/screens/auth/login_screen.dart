import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_colors.dart';
import '../../models/auth_user_model.dart';
import '../../providers/cart_provider.dart';
import '../../services/auth_service.dart';
import '../../widgets/auth/auth_brand_header.dart';
import '../../widgets/auth/otp_code_input.dart';
import '../../widgets/common/custom_app_button.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final TextEditingController _phoneController = TextEditingController();
  final FocusNode _phoneFocusNode = FocusNode();
  final TextEditingController _otpController = TextEditingController();
  final FocusNode _otpFocusNode = FocusNode();

  bool _hasSubmittedPhone = false;
  bool _isSendingOtp = false;
  bool _isResendingOtp = false;
  bool _isVerifyingOtp = false;
  String? _errorMessage;
  String? _infoMessage;

  OtpChallenge? _activeChallenge;
  Timer? _countdownTimer;
  Duration _remaining = AuthService.defaultOtpExpiryDuration;
  int _lockRemainingSeconds = 0;
  int _resendRemainingSeconds = 0;

  @override
  void initState() {
    super.initState();
    _phoneController.addListener(_onPhoneChanged);
    _otpController.addListener(_onOtpChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _restoreServerChallengeIfNeeded();
      }
    });
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _phoneController
      ..removeListener(_onPhoneChanged)
      ..dispose();
    _phoneFocusNode.dispose();
    _otpController
      ..removeListener(_onOtpChanged)
      ..dispose();
    _otpFocusNode.dispose();
    super.dispose();
  }

  Future<void> _restoreServerChallengeIfNeeded() async {
    final authService = context.read<AuthService>();
    final restored = await authService.restorePendingOtpChallenge();
    if (!mounted || restored == null) return;

    final lockSecs = authService.remainingLockSeconds(restored);
    final resendSecs = authService.remainingResendSeconds(restored);
    final otpRemaining = authService.remainingValidity(restored);
    if (!restored.locked &&
        lockSecs <= 0 &&
        restored.attemptCount == 0 &&
        otpRemaining == Duration.zero &&
        resendSecs == 0) {
      return;
    }

    _phoneController.text = restored.mobileDigits;
    setState(() {
      _activeChallenge = restored;
      _remaining = otpRemaining;
      _lockRemainingSeconds = lockSecs;
      _resendRemainingSeconds = resendSecs;
      _errorMessage =
          lockSecs > 0
              ? AuthService.buildLockMessage(lockSecs)
              : (otpRemaining == Duration.zero
                  ? 'OTP has expired. Please resend OTP.'
                  : null);
    });
    _startCountdownTimer();
  }

  void _onPhoneChanged() {
    setState(() {
      if (_errorMessage != null) _errorMessage = null;
    });
  }

  void _onOtpChanged() {
    setState(() {
      if (_errorMessage != null && _lockRemainingSeconds <= 0) {
        _errorMessage = null;
      }
    });
  }

  void _startCountdownTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      _syncTimers();
    });
  }

  void _syncTimers() {
    final challenge = _activeChallenge;
    if (challenge == null) {
      _countdownTimer?.cancel();
      return;
    }

    final authService = context.read<AuthService>();
    final wasOtpActive = _remaining > Duration.zero;
    final nextRemaining = authService.remainingValidity(challenge);
    final nextLockSeconds = authService.remainingLockSeconds(challenge);
    final nextResendSeconds = authService.remainingResendSeconds(challenge);
    final wasLocked = _lockRemainingSeconds > 0;
    final isNowLocked = nextLockSeconds > 0;

    setState(() {
      _remaining = nextRemaining;
      _lockRemainingSeconds = nextLockSeconds;
      _resendRemainingSeconds = nextResendSeconds;
      if (isNowLocked) {
        _errorMessage = AuthService.buildLockMessage(nextLockSeconds);
        _activeChallenge = challenge.copyWith(
          locked: true,
          lockRemainingSeconds: nextLockSeconds,
        );
      } else if (wasLocked && !isNowLocked) {
        // Auto-unlock as soon as the lock period expires, then fetch fresh OTP
        _errorMessage = null;
        _infoMessage = 'Lock expired. Requesting a new OTP...';
        _activeChallenge = challenge.copyWith(
          locked: false,
          clearLockedUntil: true,
          lockRemainingSeconds: 0,
        );
      } else if (wasOtpActive && nextRemaining == Duration.zero) {
        _infoMessage = null;
        _errorMessage = 'OTP has expired. Please resend OTP.';
      }
    });

    if (wasLocked && !isNowLocked) {
      unawaited(_refreshOtpAfterUnlock(challenge.mobileDigits));
      return;
    }

    if (nextRemaining == Duration.zero &&
        !isNowLocked &&
        nextResendSeconds <= 0) {
      _countdownTimer?.cancel();
    }
  }

  Future<void> _refreshOtpAfterUnlock(String digits) async {
    if (!mounted) return;
    final authService = context.read<AuthService>();
    try {
      final fresh = await authService.sendDemoOtp(digits);
      if (!mounted) return;
      final lockSecs = authService.remainingLockSeconds(fresh);
      setState(() {
        _activeChallenge = fresh;
        _remaining = authService.remainingValidity(fresh);
        _lockRemainingSeconds = lockSecs;
        _resendRemainingSeconds = authService.remainingResendSeconds(fresh);
        if (lockSecs <= 0) {
          _errorMessage = null;
          _infoMessage = 'Lock expired. A fresh 6-digit OTP has been sent.';
        }
      });
      _startCountdownTimer();
    } catch (_) {
      // User can still manually tap Resend OTP if needed
    }
  }

  bool get _isLocked => _lockRemainingSeconds > 0;

  bool get _isOtpExpired {
    final challenge = _activeChallenge;
    if (challenge == null) return false;
    return context.read<AuthService>().isOtpExpired(challenge);
  }

  String _formatDuration(Duration d) {
    final totalSeconds = d.inSeconds;
    final mins = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final secs = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  Future<void> _sendOtp() async {
    if (_isSendingOtp) return;
    if (!_hasSubmittedPhone) {
      setState(() => _hasSubmittedPhone = true);
    }
    if (!(_formKey.currentState?.validate() ?? false)) {
      _phoneFocusNode.requestFocus();
      return;
    }

    FocusScope.of(context).unfocus();
    setState(() {
      _isSendingOtp = true;
      _errorMessage = null;
      _infoMessage = null;
    });

    try {
      final authService = context.read<AuthService>();
      final challenge = await authService.sendDemoOtp(_phoneController.text);
      if (!mounted) return;
      _otpController.clear();
      final lockSecs = authService.remainingLockSeconds(challenge);
      final resendSecs = authService.remainingResendSeconds(challenge);
      setState(() {
        _activeChallenge = challenge;
        _remaining = authService.remainingValidity(challenge);
        _lockRemainingSeconds = lockSecs;
        _resendRemainingSeconds = resendSecs;
        _errorMessage =
            lockSecs > 0 ? AuthService.buildLockMessage(lockSecs) : null;
        _isSendingOtp = false;
      });
      _startCountdownTimer();
      if (lockSecs <= 0) {
        _otpFocusNode.requestFocus();
      }
    } on AuthException catch (e) {
      if (!mounted) return;
      final updated = e.updatedChallenge;
      final resendSecs = updated != null
          ? context.read<AuthService>().remainingResendSeconds(updated)
          : 0;
      setState(() {
        _isSendingOtp = false;
        if (updated != null) {
          _activeChallenge = updated;
          _remaining = context.read<AuthService>().remainingValidity(updated);
          _resendRemainingSeconds = resendSecs;
        }
        _errorMessage = e.message;
      });
      if (updated != null) {
        _startCountdownTimer();
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isSendingOtp = false;
        _errorMessage = 'Unable to send OTP. Please try again.';
      });
    }
  }

  void _changeMobileNumber() {
    if (_isVerifyingOtp || _isResendingOtp) return;
    _countdownTimer?.cancel();
    _otpController.clear();
    setState(() {
      _activeChallenge = null;
      _lockRemainingSeconds = 0;
      _resendRemainingSeconds = 0;
      _errorMessage = null;
      _infoMessage = null;
    });
    _phoneFocusNode.requestFocus();
  }

  Future<void> _handleResendOtp() async {
    final challenge = _activeChallenge;
    if (challenge == null ||
        _isVerifyingOtp ||
        _isResendingOtp ||
        _isLocked ||
        _resendRemainingSeconds > 0) {
      return;
    }

    setState(() {
      _isResendingOtp = true;
      _errorMessage = null;
      _infoMessage = null;
    });

    final authService = context.read<AuthService>();
    try {
      final nextChallenge = await authService.resendDemoOtp(challenge);
      if (!mounted) return;
      _otpController.clear();
      final lockSecs = authService.remainingLockSeconds(nextChallenge);
      final resendSecs = authService.remainingResendSeconds(nextChallenge);
      setState(() {
        _isResendingOtp = false;
        _activeChallenge = nextChallenge;
        _remaining = authService.remainingValidity(nextChallenge);
        _lockRemainingSeconds = lockSecs;
        _resendRemainingSeconds = resendSecs;
        _errorMessage =
            lockSecs > 0 ? AuthService.buildLockMessage(lockSecs) : null;
        _infoMessage = lockSecs <= 0
            ? 'New OTP sent successfully. Previous OTP is now invalid.'
            : null;
      });
      _startCountdownTimer();
      if (lockSecs <= 0) {
        _otpFocusNode.requestFocus();
        showAppSnackBar(
          context,
          'A new OTP has been sent to ${nextChallenge.formattedPhone}.',
        );
      }
    } on AuthException catch (e) {
      if (!mounted) return;
      final updated = e.updatedChallenge;
      final lockSecs =
          updated != null ? authService.remainingLockSeconds(updated) : 0;
      final resendSecs =
          updated != null ? authService.remainingResendSeconds(updated) : 0;
      setState(() {
        _isResendingOtp = false;
        if (updated != null) {
          _activeChallenge = updated;
          _remaining = authService.remainingValidity(updated);
          _lockRemainingSeconds = lockSecs;
          _resendRemainingSeconds = resendSecs;
        }
        _errorMessage =
            lockSecs > 0 ? AuthService.buildLockMessage(lockSecs) : e.message;
      });
      if (lockSecs > 0 || resendSecs > 0) {
        _startCountdownTimer();
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isResendingOtp = false;
        _errorMessage = 'Unable to resend OTP. Please try again.';
      });
    }
  }

  Future<void> _verifyOtp() async {
    final challenge = _activeChallenge;
    if (challenge == null || _isVerifyingOtp || _isLocked) return;
    FocusScope.of(context).unfocus();

    final authService = context.read<AuthService>();
    final cartProvider = context.read<CartProvider>();

    setState(() {
      _isVerifyingOtp = true;
      _errorMessage = null;
      _infoMessage = null;
    });

    try {
      final user = await authService.verifyOtpAndLogin(
        challenge: challenge,
        enteredOtp: _otpController.text,
      );

      if (!mounted) return;
      _countdownTimer?.cancel();
      final successText = user.isNewUser
          ? 'Account created & logged in successfully.'
          : 'Logged in successfully.';
      showAppSnackBar(context, successText);
      cartProvider.loginWithPhone(
        challenge.mobileDigits,
        verifiedUser: user,
      );
    } on AuthException catch (e) {
      if (!mounted) return;
      final updated = e.updatedChallenge;
      final lockSecs =
          updated != null ? authService.remainingLockSeconds(updated) : 0;
      final resendSecs =
          updated != null ? authService.remainingResendSeconds(updated) : 0;
      if (updated != null && (updated.locked || lockSecs > 0)) {
        _otpController.clear();
      }
      setState(() {
        _isVerifyingOtp = false;
        if (updated != null) {
          _activeChallenge = updated;
          _remaining = authService.remainingValidity(updated);
          _lockRemainingSeconds = lockSecs;
          _resendRemainingSeconds = resendSecs;
        }
        _errorMessage =
            lockSecs > 0 ? AuthService.buildLockMessage(lockSecs) : e.message;
      });
      if (lockSecs > 0 || updated != null) {
        _startCountdownTimer();
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isVerifyingOtp = false;
        _errorMessage = 'Unable to verify OTP. Please try again.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    Theme.of(context);
    final authService = context.read<AuthService>();
    final challenge = _activeChallenge;
    final expired = _isOtpExpired;
    final locked = _isLocked;

    final platterImage = Image.asset(
      'assets/images/login_hero_platter.jpg',
      height: challenge == null ? 184 : 100,
      fit: BoxFit.contain,
      errorBuilder: (_, _, _) => Container(
        width: 150,
        height: 150,
        decoration: BoxDecoration(
          color: AppColors.primarySoft,
          borderRadius: BorderRadius.circular(75),
        ),
        child: Icon(
          Icons.lunch_dining_rounded,
          size: 64,
          color: AppColors.primary.withValues(alpha: 0.75),
        ),
      ),
    );

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Stack(
        children: [
          Positioned.fill(
            child: CustomPaint(
              painter: _FoodieBackdropPainter(
                primaryBlobColor: AppColors.primarySoft,
                secondaryBlobColor: AppColors.primarySoft.withValues(
                  alpha: AppColors.isDark ? 0.55 : 0.65,
                ),
              ),
            ),
          ),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(
                  horizontal: 24,
                  vertical: 16,
                ),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      AuthBrandHeader(compact: challenge != null),
                      SizedBox(height: challenge == null ? 8 : 4),

                      // Platter hero visual with playful food doodles
                      SizedBox(
                        height: challenge == null ? 190 : 104,
                        width: double.infinity,
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            Positioned(
                              left: 6,
                              top: challenge == null ? 36 : 14,
                              child: CustomPaint(
                                size: const Size(24, 24),
                                painter: _BurstDoodlePainter(
                                  color: AppColors.primary.withValues(
                                    alpha: 0.7,
                                  ),
                                ),
                              ),
                            ),
                            Positioned(
                              right: 12,
                              top: challenge == null ? 18 : 4,
                              child: const CustomPaint(
                                size: Size(22, 22),
                                painter: _HeartDoodlePainter(
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(24),
                                child: AppColors.isDark
                                    ? platterImage
                                    : ColorFiltered(
                                        colorFilter: ColorFilter.mode(
                                          AppColors.background,
                                          BlendMode.multiply,
                                        ),
                                        child: platterImage,
                                      ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      SizedBox(height: challenge == null ? 10 : 6),

                      // Display headline + subtitle
                      Text(
                        'Good food,\ndelivered to you',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: challenge == null ? 28 : 23,
                          fontWeight: FontWeight.w900,
                          color: AppColors.textDark,
                          height: 1.15,
                          letterSpacing: -0.6,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        challenge == null
                            ? 'Sign in to order your favourites'
                            : 'Verify OTP for ${challenge.formattedPhone}',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w500,
                          color: AppColors.textMuted,
                        ),
                      ),
                      SizedBox(height: challenge == null ? 20 : 12),

                      if (challenge == null)
                        _buildPhoneStep(authService)
                      else
                        _buildInlineOtpStep(challenge, expired, locked),

                      const SizedBox(height: 16),

                      // Terms & Privacy Policy
                      Text.rich(
                        TextSpan(
                          style: TextStyle(
                            fontSize: 12,
                            color: AppColors.textMuted,
                            height: 1.4,
                          ),
                          children: const [
                            TextSpan(text: 'By continuing, you agree to our '),
                            TextSpan(
                              text: 'Terms of Service',
                              style: TextStyle(
                                color: AppColors.primary,
                                decoration: TextDecoration.underline,
                                decorationColor: AppColors.primary,
                              ),
                            ),
                            TextSpan(text: ' and '),
                            TextSpan(
                              text: 'Privacy Policy.',
                              style: TextStyle(
                                color: AppColors.primary,
                                decoration: TextDecoration.underline,
                                decorationColor: AppColors.primary,
                              ),
                            ),
                          ],
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPhoneStep(AuthService authService) {
    return Form(
      key: _formKey,
      autovalidateMode: _hasSubmittedPhone
          ? AutovalidateMode.onUserInteraction
          : AutovalidateMode.disabled,
      child: Column(
        children: [
          Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.04),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: TextFormField(
              key: const Key('login_phone_field'),
              controller: _phoneController,
              focusNode: _phoneFocusNode,
              keyboardType: TextInputType.number,
              textInputAction: TextInputAction.done,
              maxLength: 10,
              autofillHints: const [AutofillHints.telephoneNumberNational],
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(10),
              ],
              onFieldSubmitted: (_) => _sendOtp(),
              style: TextStyle(
                fontSize: 15.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textDark,
                letterSpacing: 0.6,
              ),
              decoration: InputDecoration(
                counterText: '',
                filled: true,
                fillColor: AppColors.surface,
                hintText: 'Enter your mobile number',
                hintStyle: TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textMuted,
                  letterSpacing: 0,
                ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: BorderSide(color: AppColors.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(
                    color: AppColors.primary,
                    width: 1.5,
                  ),
                ),
                errorBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: AppColors.nonVegRed),
                ),
                focusedErrorBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(
                    color: AppColors.nonVegRed,
                    width: 1.5,
                  ),
                ),
                prefixIcon: Container(
                  margin: const EdgeInsets.only(right: 12),
                  padding: const EdgeInsets.only(left: 14, right: 12),
                  decoration: BoxDecoration(
                    border: Border(
                      right: BorderSide(color: AppColors.border),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const _IndianFlagBadge(),
                      const SizedBox(width: 4),
                      Icon(
                        Icons.keyboard_arrow_down_rounded,
                        size: 16,
                        color: AppColors.textMuted,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        AuthService.defaultCountryCode,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textDark,
                        ),
                      ),
                    ],
                  ),
                ),
                prefixIconConstraints: const BoxConstraints(
                  minWidth: 0,
                  minHeight: 50,
                ),
                suffixIcon: _phoneController.text.isNotEmpty
                    ? IconButton(
                        onPressed: () {
                          _phoneController.clear();
                          _phoneFocusNode.requestFocus();
                        },
                        icon: Icon(
                          Icons.close_rounded,
                          color: AppColors.textMuted,
                          size: 18,
                        ),
                        tooltip: 'Clear number',
                      )
                    : null,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 16,
                ),
              ),
              validator: authService.validateMobile,
            ),
          ),
          if (_errorMessage != null) ...[
            const SizedBox(height: 10),
            _ErrorBanner(message: _errorMessage!),
          ],
          const SizedBox(height: 16),
          _PrimaryPillButton(
            label: 'Continue',
            icon: Icons.arrow_forward_rounded,
            isLoading: _isSendingOtp,
            onPressed: _sendOtp,
          ),
        ],
      ),
    );
  }

  Widget _buildInlineOtpStep(
    OtpChallenge challenge,
    bool expired,
    bool locked,
  ) {
    final remainingAttempts =
        challenge.attemptCount < 4 ? (4 - challenge.attemptCount) : 0;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: locked
              ? AppColors.nonVegRed.withValues(alpha: 0.35)
              : AppColors.border,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Phone chip + Change action
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 6,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const _IndianFlagBadge(),
                    const SizedBox(width: 8),
                    Text(
                      challenge.formattedPhone,
                      style: TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textDark,
                      ),
                    ),
                  ],
                ),
                InkWell(
                  onTap:
                      _isVerifyingOtp || _isResendingOtp
                          ? null
                          : _changeMobileNumber,
                  borderRadius: BorderRadius.circular(8),
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                    child: Text(
                      'Change',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),

          // Status banner: hidden during active lockouts
          if (!locked && !expired) ...[
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.successSoft,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppColors.success.withValues(alpha: 0.35),
                ),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.only(top: 1),
                    child: Icon(
                      Icons.mark_email_read_outlined,
                      size: 17,
                      color: AppColors.success,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Enter the 6-digit OTP sent to your mobile',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: AppColors.success,
                          ),
                        ),
                        if ((challenge.demoOtp ?? '').trim().isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            'Demo OTP: ${challenge.demoOtp!.trim()}',
                            key: const Key('demo_otp_banner_text'),
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.1,
                              color: AppColors.success,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],

          // Label + Expiry / Lock Badge
          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 6,
              children: [
                Text(
                  'Enter 6-Digit OTP',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textDark,
                  ),
                ),
                Container(
                  key: const Key('otp_expiry_badge'),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 9,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: locked || expired
                        ? AppColors.primarySoft
                        : AppColors.divider,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    locked
                        ? 'Locked ${AuthService.formatCountdown(_lockRemainingSeconds)}'
                        : 'OTP expires in ${_formatDuration(_remaining)}',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: locked || expired
                          ? AppColors.nonVegRed
                          : AppColors.textMuted,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),

          OtpCodeInput(
            controller: _otpController,
            focusNode: _otpFocusNode,
            hasError: _errorMessage != null || locked,
            enabled: !_isVerifyingOtp && !locked,
            onSubmitted: (_) => _verifyOtp(),
          ),

          if (!locked &&
              challenge.attemptCount > 0 &&
              challenge.attemptCount < 4) ...[
            const SizedBox(height: 6),
            Text(
              'Remaining attempts before temporary lock: $remainingAttempts',
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: AppColors.primaryDark,
              ),
            ),
          ],

          if (locked) ...[
            const SizedBox(height: 10),
            _ErrorBanner(
              key: const Key('otp_lockout_banner'),
              message: AuthService.buildLockMessage(_lockRemainingSeconds),
              isLock: true,
            ),
          ] else if (_errorMessage != null) ...[
            const SizedBox(height: 10),
            _ErrorBanner(message: _errorMessage!),
          ],

          if (_infoMessage != null) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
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

          const SizedBox(height: 12),
          _PrimaryPillButton(
            label: locked ? 'Verification Locked' : 'Verify OTP',
            icon: locked ? Icons.lock_clock_rounded : Icons.verified_rounded,
            isLoading: _isVerifyingOtp,
            onPressed: locked ? null : _verifyOtp,
          ),
          const SizedBox(height: 4),

          SizedBox(
            width: double.infinity,
            child: Wrap(
              alignment: WrapAlignment.center,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 4,
              children: [
                Text(
                  "Didn't receive code?",
                  style: TextStyle(
                    fontSize: 13,
                    color: AppColors.textMuted,
                  ),
                ),
                TextButton(
                  key: const Key('resend_otp_button'),
                  onPressed: (_isVerifyingOtp ||
                          _isResendingOtp ||
                          locked ||
                          _resendRemainingSeconds > 0)
                      ? null
                      : _handleResendOtp,
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 4,
                    ),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: Text(
                    _isResendingOtp
                        ? 'Sending...'
                        : _resendRemainingSeconds > 0
                            ? 'Resend OTP in ${AuthService.formatCountdown(_resendRemainingSeconds)}'
                            : 'Resend OTP',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: (_isVerifyingOtp ||
                              _isResendingOtp ||
                              locked ||
                              _resendRemainingSeconds > 0)
                          ? AppColors.textMuted.withValues(alpha: 0.6)
                          : AppColors.primary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PrimaryPillButton extends StatelessWidget {
  const _PrimaryPillButton({
    required this.label,
    required this.icon,
    required this.isLoading,
    required this.onPressed,
  });

  final String label;
  final IconData icon;
  final bool isLoading;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final disabled = onPressed == null && !isLoading;

    return SizedBox(
      width: double.infinity,
      height: 50,
      child: ElevatedButton(
        onPressed: isLoading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: disabled ? AppColors.border : AppColors.primary,
          disabledBackgroundColor: AppColors.border,
          foregroundColor:
              disabled ? AppColors.textMuted : AppColors.onPrimary,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
        ),
        child: isLoading
            ? const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  valueColor: AlwaysStoppedAnimation<Color>(
                    AppColors.onPrimary,
                  ),
                ),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w700,
                        color: disabled
                            ? AppColors.textMuted
                            : AppColors.onPrimary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Icon(
                    icon,
                    size: 19,
                    color: disabled ? AppColors.textMuted : AppColors.onPrimary,
                  ),
                ],
              ),
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({
    super.key,
    required this.message,
    this.isLock = false,
  });

  final String message;
  final bool isLock;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: AppColors.primarySoft,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: AppColors.nonVegRed.withValues(alpha: 0.3),
        ),
      ),
      child: Row(
        children: [
          Icon(
            isLock ? Icons.lock_outline_rounded : Icons.error_outline_rounded,
            size: 16,
            color: AppColors.nonVegRed,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: AppColors.nonVegRed,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _IndianFlagBadge extends StatelessWidget {
  const _IndianFlagBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 24,
      height: 16,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(2.5),
        border: Border.all(color: AppColors.border, width: 0.6),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Expanded(child: Container(color: const Color(0xFFFF9933))),
          Expanded(
            child: Container(
              color: Colors.white,
              alignment: Alignment.center,
              child: Container(
                width: 3.5,
                height: 3.5,
                decoration: const BoxDecoration(
                  color: Color(0xFF000080),
                  shape: BoxShape.circle,
                ),
              ),
            ),
          ),
          Expanded(child: Container(color: const Color(0xFF138808))),
        ],
      ),
    );
  }
}

class _FoodieBackdropPainter extends CustomPainter {
  const _FoodieBackdropPainter({
    required this.primaryBlobColor,
    required this.secondaryBlobColor,
  });

  final Color primaryBlobColor;
  final Color secondaryBlobColor;

  @override
  void paint(Canvas canvas, Size size) {
    final blobPaint = Paint()
      ..color = primaryBlobColor
      ..style = PaintingStyle.fill;

    canvas.drawCircle(
      Offset(size.width * 0.05, size.height * 0.06),
      size.width * 0.28,
      blobPaint,
    );
    canvas.drawCircle(
      Offset(size.width * 0.94, size.height * 0.14),
      size.width * 0.34,
      blobPaint,
    );
    canvas.drawCircle(
      Offset(size.width * 0.14, size.height * 0.26),
      size.width * 0.24,
      Paint()..color = secondaryBlobColor,
    );
    final bottomPath = Path()
      ..moveTo(0, size.height * 0.94)
      ..quadraticBezierTo(
        size.width * 0.28,
        size.height * 0.89,
        size.width * 0.65,
        size.height * 0.96,
      )
      ..lineTo(size.width, size.height * 0.93)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(bottomPath, blobPaint);
  }

  @override
  bool shouldRepaint(covariant _FoodieBackdropPainter oldDelegate) =>
      primaryBlobColor != oldDelegate.primaryBlobColor ||
      secondaryBlobColor != oldDelegate.secondaryBlobColor;
}

class _BurstDoodlePainter extends CustomPainter {
  const _BurstDoodlePainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(size.width * 0.25, size.height * 0.10),
      Offset(size.width * 0.72, size.height * 0.35),
      paint,
    );
    canvas.drawLine(
      Offset(size.width * 0.08, size.height * 0.52),
      Offset(size.width * 0.68, size.height * 0.58),
      paint,
    );
    canvas.drawLine(
      Offset(size.width * 0.24, size.height * 0.92),
      Offset(size.width * 0.75, size.height * 0.76),
      paint,
    );
  }

  @override
  bool shouldRepaint(covariant _BurstDoodlePainter oldDelegate) =>
      color != oldDelegate.color;
}

class _HeartDoodlePainter extends CustomPainter {
  const _HeartDoodlePainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2.2
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path()
      ..moveTo(size.width * 0.5, size.height * 0.85)
      ..cubicTo(
        size.width * 0.1,
        size.height * 0.60,
        size.width * 0.05,
        size.height * 0.22,
        size.width * 0.32,
        size.height * 0.18,
      )
      ..cubicTo(
        size.width * 0.44,
        size.height * 0.16,
        size.width * 0.50,
        size.height * 0.30,
        size.width * 0.50,
        size.height * 0.34,
      )
      ..cubicTo(
        size.width * 0.50,
        size.height * 0.30,
        size.width * 0.56,
        size.height * 0.16,
        size.width * 0.68,
        size.height * 0.18,
      )
      ..cubicTo(
        size.width * 0.95,
        size.height * 0.22,
        size.width * 0.90,
        size.height * 0.60,
        size.width * 0.5,
        size.height * 0.85,
      );
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
