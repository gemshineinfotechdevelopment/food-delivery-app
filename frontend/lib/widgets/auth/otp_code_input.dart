import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_colors.dart';

/// Reusable 6-digit OTP input rendered as 6 responsive digit cells over a
/// single accessible 6-digit [TextFormField] (supporting paste and autofill).
class OtpCodeInput extends StatelessWidget {
  const OtpCodeInput({
    super.key,
    required this.controller,
    required this.focusNode,
    this.hasError = false,
    this.enabled = true,
    this.onSubmitted,
    this.onChanged,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final bool hasError;
  final bool enabled;
  final ValueChanged<String>? onSubmitted;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([controller, focusNode]),
      builder: (context, _) {
        final code = controller.text;
        final isFocused = focusNode.hasFocus;

        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: enabled ? () => focusNode.requestFocus() : null,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: List.generate(6, (index) {
                  final hasChar = index < code.length;
                  final char = hasChar ? code[index] : '';
                  final isCurrent =
                      isFocused &&
                      (index == code.length ||
                          (code.length == 6 && index == 5));

                  Color borderColor = AppColors.border;
                  Color fillColor = AppColors.background;
                  if (!enabled) {
                    borderColor = AppColors.border;
                    fillColor = const Color(0xFFF1F5F9);
                  } else if (hasError) {
                    borderColor = AppColors.nonVegRed;
                    fillColor = const Color(0xFFFFF5F5);
                  } else if (isCurrent) {
                    borderColor = AppColors.primary;
                    fillColor = AppColors.secondary;
                  } else if (hasChar) {
                    borderColor = AppColors.textDark.withValues(alpha: 0.45);
                    fillColor = AppColors.secondary;
                  }

                  return Expanded(
                    child: Container(
                      height: 52,
                      margin: EdgeInsets.only(right: index < 5 ? 8 : 0),
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: fillColor,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: borderColor,
                          width: (isCurrent || hasError) && enabled ? 1.8 : 1.2,
                        ),
                      ),
                      child: Text(
                        hasChar ? char : (isCurrent && enabled ? '|' : '•'),
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: !enabled
                              ? AppColors.textMuted.withValues(alpha: 0.5)
                              : hasChar
                                  ? AppColors.textDark
                                  : isCurrent
                                      ? AppColors.primary
                                      : AppColors.textMuted.withValues(alpha: 0.45),
                        ),
                      ),
                    ),
                  );
                }),
              ),
              Positioned.fill(
                child: TextFormField(
                  key: const Key('otp_code_field'),
                  controller: controller,
                  focusNode: focusNode,
                  enabled: enabled,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.done,
                  maxLength: 6,
                  showCursor: false,
                  enableInteractiveSelection: false,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(6),
                  ],
                  onChanged: onChanged,
                  onFieldSubmitted: onSubmitted,
                  style: const TextStyle(
                    color: Colors.transparent,
                    fontSize: 1,
                  ),
                  decoration: const InputDecoration(
                    counterText: '',
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    errorBorder: InputBorder.none,
                    disabledBorder: InputBorder.none,
                    fillColor: Colors.transparent,
                    filled: true,
                    contentPadding: EdgeInsets.zero,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
