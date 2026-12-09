import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/env.dart';

/// Lightweight HTTP client for communicating with the Next.js backend.
class ApiService {
  ApiService({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        _baseUrl = baseUrl ?? Env.apiBaseUrl;

  final http.Client _client;
  final String _baseUrl;

  /// Calls `GET /api/health` on the backend and returns the decoded JSON payload.
  Future<Map<String, dynamic>> checkHealth() async {
    final uri = Uri.parse('$_baseUrl/api/health');
    final response = await _client.get(uri).timeout(const Duration(seconds: 5));

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Backend returned HTTP ${response.statusCode}');
    }

    final decoded = jsonDecode(response.body);
    if (decoded is Map<String, dynamic>) {
      return decoded;
    }
    throw const FormatException('Unexpected response format from /api/health');
  }
}
