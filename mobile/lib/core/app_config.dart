class AppConfig {
  AppConfig._();

  /// Passed at build/run time with:
  ///   Local Worker (Android emulator): flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8787/api/v1
  ///   Local Worker (iOS/desktop):      flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8787/api/v1
  ///   Production Worker:               flutter run --dart-define=API_BASE_URL=https://movix-api.<your-subdomain>.workers.dev/api/v1
  /// Never hard-code secrets or production tokens here.
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://movix-api.manafkemo.workers.dev/api/v1',
  );
}
