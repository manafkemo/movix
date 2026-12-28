import 'package:flutter/foundation.dart';
import '../core/api_client.dart';
import '../core/token_storage.dart';
import '../models/driver_models.dart';

class DriverAuthController extends ChangeNotifier {
  final DriverApiClient apiClient;
  final TokenStorage tokenStorage;

  DriverProfile? _driver;
  bool _isBootstrapping = true;
  bool get isBootstrapping => _isBootstrapping;
  DriverProfile? get driver => _driver;
  bool get isAuthenticated => _driver != null;

  DriverAuthController({
    required this.apiClient,
    required this.tokenStorage,
  });

  Future<void> bootstrap() async {
    try {
      final token = await tokenStorage.readToken();
      if (token == null || token.isEmpty) {
        _driver = null;
        return;
      }
      apiClient.setAccessToken(token);
      final data = await apiClient.get('/driver-app/me');
      _driver = DriverProfile.fromJson(data as Map<String, dynamic>);
    } catch (_) {
      await tokenStorage.clearToken();
      apiClient.setAccessToken(null);
      _driver = null;
    } finally {
      _isBootstrapping = false;
      notifyListeners();
    }
  }

  Future<void> login(String phone, String password) async {
    final data = await apiClient.post(
      '/driver-app/auth/login',
      includeAuth: false,
      body: {
        'phone': phone.trim(),
        'password': password,
      },
    ) as Map<String, dynamic>;

    final token = data['accessToken'] as String;
    await tokenStorage.writeToken(token);
    apiClient.setAccessToken(token);
    _driver = DriverProfile.fromJson(data['driver'] as Map<String, dynamic>);
    notifyListeners();
  }

  Future<void> logout() async {
    await tokenStorage.clearToken();
    apiClient.setAccessToken(null);
    _driver = null;
    notifyListeners();
  }
}
