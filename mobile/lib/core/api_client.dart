import 'dart:convert';
import 'package:http/http.dart' as http;
import 'app_config.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  const ApiException(this.statusCode, this.message);

  @override
  String toString() => message;
}

class DriverApiClient {
  final http.Client _client;
  final String baseUrl;
  String? _accessToken;

  DriverApiClient({
    http.Client? client,
    String? baseUrl,
  })  : _client = client ?? http.Client(),
        baseUrl = (baseUrl ?? AppConfig.apiBaseUrl).replaceAll(RegExp(r'/$'), '');

  void setAccessToken(String? token) {
    _accessToken = token;
  }

  Map<String, String> _headers({bool includeAuth = true}) {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (includeAuth && _accessToken != null && _accessToken!.isNotEmpty) {
      headers['Authorization'] = 'Bearer $_accessToken';
    }
    return headers;
  }

  dynamic _decodeResponse(http.Response response) {
    final bodyText = utf8.decode(response.bodyBytes);
    dynamic jsonBody;
    if (bodyText.isNotEmpty) {
      try {
        jsonBody = jsonDecode(bodyText);
      } catch (_) {
        jsonBody = null;
      }
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return jsonBody;
    }

    String message = 'تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.';
    if (jsonBody is Map<String, dynamic>) {
      final raw = jsonBody['message'];
      if (raw is List && raw.isNotEmpty) {
        message = raw.first.toString();
      } else if (raw is String && raw.trim().isNotEmpty) {
        message = raw;
      }
    }
    throw ApiException(response.statusCode, message);
  }

  Future<dynamic> get(String path, {bool includeAuth = true}) async {
    final uri = Uri.parse('$baseUrl$path');
    final response = await _client.get(uri, headers: _headers(includeAuth: includeAuth));
    return _decodeResponse(response);
  }

  Future<dynamic> post(
    String path, {
    Map<String, dynamic>? body,
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    final response = await _client.post(
      uri,
      headers: _headers(includeAuth: includeAuth),
      body: body != null ? jsonEncode(body) : null,
    );
    return _decodeResponse(response);
  }

  Future<dynamic> patch(
    String path, {
    Map<String, dynamic>? body,
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    final response = await _client.patch(
      uri,
      headers: _headers(includeAuth: includeAuth),
      body: body != null ? jsonEncode(body) : null,
    );
    return _decodeResponse(response);
  }
}
